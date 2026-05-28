import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { CheckoutSchema } from "@/lib/schemas";
import { getSquareClient, squareLocationId } from "@/lib/square";
import { getShippingCost } from "@/lib/shipping";
import { getBundleUnitPrice, calculateServiceFee } from "@/lib/utils";
import { rateLimit } from "@/lib/rate-limit";
import { sendBrevoEmail, buildCustomerEmail, buildDavidEmail } from "@/lib/email";
import scents from "@/data/scents.json";
import type { Scent } from "@/types";

const allScents = scents as Scent[];

// 5 payment attempts per 10 minutes per IP — prevents card-testing attacks
const limiter = rateLimit({ limit: 5, windowMs: 10 * 60 * 1000 });

export async function POST(request: NextRequest) {
  const { success } = limiter(request);
  if (!success) {
    return NextResponse.json({ error: "Too many requests. Please wait a moment and try again." }, { status: 429 });
  }
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // 1. Zod validation
  const parsed = CheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request data", details: parsed.error.flatten() },
      { status: 422 }
    );
  }

  const { sourceId, customer, items, shippingMethod } = parsed.data;

  // Detect PayPal vs Square payment
  const isPayPal = sourceId?.startsWith("paypal:");
  const paypalOrderId = isPayPal ? sourceId.replace("paypal:", "") : null;

  // 2. Server-side price recalculation — mirrors getBundleUnitPrice() in utils.ts
  //   1 item   → $12  |  2 items → $11  |  3–4 → $10  |  5+ → $9
  const totalQty  = items.reduce((sum, i) => sum + i.quantity, 0);
  const unitPrice = getBundleUnitPrice(totalQty);
  let totalCents = 0;
  const lineItems: { name: string; quantity: number; unitPrice: number }[] = [];

  // Authoritative server-side shipping:
  //   3+ items → FREE (bundle price is set to cover postage costs)
  //   1–2 items → live AusPost rate, silent flat-rate fallback if API unavailable
  let shippingCost    = 0;
  let shippingSource: "auspost" | "bundle_free" | "calculated" = "bundle_free";
  let shippingService: string | undefined = undefined;

  if (shippingMethod === "pickup") {
    shippingCost   = 0;
    shippingSource = "pickup" as typeof shippingSource;
    shippingService = "Local Pickup";
  } else if (totalQty >= 3) {
    shippingCost   = 0;
    shippingSource = "bundle_free";
  } else {
    const quote    = await getShippingCost(customer.postcode);
    shippingCost   = quote.cost;
    shippingSource = quote.source;
    shippingService = quote.service;
  }
  const shippingCents = Math.round(shippingCost * 100);

  for (const item of items) {
    const scent = allScents.find((s) => s.slug === item.slug);
    if (!scent) {
      return NextResponse.json(
        { error: `Unknown product: ${item.slug}` },
        { status: 422 }
      );
    }
    if (!scent.inStock) {
      return NextResponse.json(
        { error: `${scent.name} is currently out of stock` },
        { status: 422 }
      );
    }
    const unitCents = Math.round(unitPrice * 100);
    totalCents += unitCents * item.quantity;
    lineItems.push({
      name: scent.name,
      quantity: item.quantity,
      unitPrice,
    });
  }

  // 4a. Free surprise gift — included with every bundle (Duo+), not charged
  //     Randomly assign one of the hidden/retiring scents; David packs it manually
  const GIFT_SLUGS = ["green-apple", "musk"];
  const freeGift = totalQty >= 2
    ? allScents.find((s) => s.slug === GIFT_SLUGS[Math.floor(Math.random() * GIFT_SLUGS.length)])
    : null;

  // 4. Process payment (Square or PayPal)
  const serviceFeeCents = Math.round(calculateServiceFee((totalCents + shippingCents) / 100) * 100);
  const grandTotalCents = totalCents + shippingCents + serviceFeeCents;

  let payment: any;

  if (isPayPal) {
    // Verify the PayPal order is genuinely COMPLETED using the server-side secret key
    const paypalClientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
    const paypalSecret   = process.env.PAYPAL_SECRET_KEY;

    if (paypalClientId && paypalSecret && paypalOrderId) {
      try {
        // Get PayPal access token
        const tokenRes = await fetch("https://api-m.paypal.com/v1/oauth2/token", {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Authorization: `Basic ${Buffer.from(`${paypalClientId}:${paypalSecret}`).toString("base64")}`,
          },
          body: "grant_type=client_credentials",
        });
        if (!tokenRes.ok) throw new Error("PayPal auth failed");
        const { access_token } = await tokenRes.json();

        // Fetch the order to verify status
        const orderRes = await fetch(`https://api-m.paypal.com/v2/checkout/orders/${paypalOrderId}`, {
          headers: { Authorization: `Bearer ${access_token}` },
        });
        if (!orderRes.ok) throw new Error("PayPal order fetch failed");
        const order = await orderRes.json();

        if (order.status !== "COMPLETED") {
          return NextResponse.json({ error: "PayPal payment was not completed" }, { status: 402 });
        }

        payment = {
          id: order.id,
          status: "COMPLETED",
          receiptNumber: order.id,
          receiptUrl: `https://www.paypal.com/checkoutnow?token=${order.id}`,
        };
        console.log("[PayPal] Order verified COMPLETED:", order.id);
      } catch (ppErr) {
        console.error("[PayPal] Verification error:", ppErr);
        return NextResponse.json({ error: "PayPal payment verification failed." }, { status: 402 });
      }
    } else {
      // No secret configured — accept on trust (dev/sandbox only)
      payment = {
        id: paypalOrderId,
        status: "COMPLETED",
        receiptNumber: paypalOrderId,
        receiptUrl: `https://www.paypal.com/checkoutnow?token=${paypalOrderId}`,
      };
      console.warn("[PayPal] No secret key — skipping server verification (sandbox mode)");
    }
  } else {
    // Square payment processing
    const squareClient = getSquareClient();
    try {
      const { result } = await squareClient.paymentsApi.createPayment({
        sourceId,
        idempotencyKey: crypto.randomUUID(),
        amountMoney: {
          amount: BigInt(grandTotalCents),
          currency: "AUD",
        },
        locationId: squareLocationId,
        buyerEmailAddress: customer.email,
        shippingAddress: {
          addressLine1: customer.addressLine1,
          addressLine2: customer.addressLine2 || undefined,
          locality: customer.city,
          administrativeDistrictLevel1: customer.state,
          postalCode: customer.postcode,
          country: "AU",
        },
        note: `Awadini order for ${customer.name}`,
      });

      payment = result.payment;
      if (!payment || payment.status !== "COMPLETED") {
        return NextResponse.json(
          { error: "Payment was not completed" },
          { status: 402 }
        );
      }
    } catch (squareErr) {
      console.error("Square payment error:", squareErr);
      return NextResponse.json(
        { error: "Payment processing failed. Please try again." },
        { status: 402 }
      );
    }
  }

  if (!payment) {
    return NextResponse.json(
      { error: "Payment processing failed" },
      { status: 402 }
    );
  }

  // Save order to database for analytics
  try {
    await sql`
      INSERT INTO orders (
        payment_id, payment_method, customer_name, customer_email,
        customer_phone, address_line1, address_line2, city, state, postcode,
        items, subtotal_cents, shipping_cents, fee_cents, total_cents
      ) VALUES (
        ${payment.id},
        ${isPayPal ? "paypal" : "square"},
        ${customer.name}, ${customer.email}, ${customer.phone ?? null},
        ${customer.addressLine1}, ${customer.addressLine2 ?? null},
        ${customer.city}, ${customer.state}, ${customer.postcode},
        ${JSON.stringify(lineItems)},
        ${totalCents}, ${shippingCents}, ${serviceFeeCents}, ${grandTotalCents}
      )
      ON CONFLICT (payment_id) DO NOTHING
    `;
  } catch (dbErr) {
    console.error("Failed to save order to DB (non-critical):", dbErr);
  }

  // 5. Add customer to Brevo email list (non-blocking)
    try {
      const brevoKey = process.env.BREVO_API_KEY;
      if (brevoKey) {
        const [firstName, ...rest] = customer.name.trim().split(" ");
        await fetch("https://api.brevo.com/v3/contacts", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "api-key": brevoKey,
          },
          body: JSON.stringify({
            email: customer.email,
            attributes: {
              FIRSTNAME: firstName,
              LASTNAME: rest.join(" ") || "",
              SMS: customer.phone,
            },
            listIds: [2], // Brevo default "All contacts" list — change if needed
            updateEnabled: true, // update if they already exist
          }),
        });
      }
    } catch (brevoErr) {
      console.error("Brevo subscriber failed (non-critical):", brevoErr);
    }

    // 6. Send order confirmation email to customer via Brevo transactional
    try {
      const customerForEmail = {
        customer_name: customer.name,
        customer_email: customer.email,
        customer_phone: customer.phone ?? "",
        address_line1: customer.addressLine1,
        address_line2: customer.addressLine2 ?? null,
        city: customer.city,
        state: customer.state,
        postcode: customer.postcode,
      };
      const customerHtml = buildCustomerEmail({
        customer: customerForEmail,
        lineItems,
        shippingCost,
        shippingSource,
        shippingCents,
        serviceFeeCents,
        grandTotalCents,
        paymentId: payment.id!,
      });
      const customerResult = await sendBrevoEmail({
        to: [{ email: customer.email, name: customer.name }],
        subject: `Your Awadini Order is Confirmed — A$${(grandTotalCents / 100).toFixed(2)}`,
        html: customerHtml,
      });
      if (!customerResult.ok) {
        console.error("Brevo customer receipt FAILED:", customerResult.error);
      } else {
        console.log("Brevo customer receipt sent. messageId:", customerResult.messageId);
      }
    } catch (confirmErr) {
      console.error("Customer confirmation email failed (non-critical):", confirmErr);
    }

    // 8. Notify David via Brevo — BCC to personal Gmail as fallback for self-send filtering
    try {
      const davidForEmail = {
        customer_name: customer.name,
        customer_email: customer.email,
        customer_phone: customer.phone ?? "",
        address_line1: customer.addressLine1,
        address_line2: customer.addressLine2 ?? null,
        city: customer.city,
        state: customer.state,
        postcode: customer.postcode,
      };
      const davidHtml = buildDavidEmail({
        customer: davidForEmail,
        lineItems,
        subtotal: totalCents / 100,
        shippingCost,
        grandTotal: grandTotalCents / 100,
        paymentId: payment.id!,
        shippingSource,
        shippingService,
        freeGiftName: freeGift?.name,
      });
      const davidResult = await sendBrevoEmail({
        sender: { name: "Awadini Orders", email: "contact.awadini@gmail.com" },
        to: [{ email: "contact.awadini@gmail.com", name: "Awadini Orders" }],
        bcc: [{ email: "awaddavid65@gmail.com", name: "David" }],
        replyTo: { email: customer.email, name: customer.name },
        subject: `🧴 New Order — ${customer.name} — A$${(grandTotalCents / 100).toFixed(2)}`,
        html: davidHtml,
      });
      if (!davidResult.ok) {
        console.error("Brevo David notification FAILED:", davidResult.error);
      } else {
        console.log("Brevo David notification sent. messageId:", davidResult.messageId);
      }
    } catch (emailErr) {
      console.error("Order notification email failed:", emailErr);
    }

    return NextResponse.json({
      success: true,
      paymentId: payment.id,
    });
}

