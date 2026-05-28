import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import {
  buildCustomerEmail,
  buildShippedEmail,
  buildPickupReadyEmail,
  buildDavidEmail,
  sendBrevoEmail,
  ShippingSource,
} from "@/lib/email";

interface OrderRow {
  id: string;
  payment_id: string;
  payment_method: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  postcode: string;
  items: { name: string; quantity: number; unitPrice?: number; price_cents?: number }[];
  subtotal_cents: number;
  shipping_cents: number;
  fee_cents: number;
  total_cents: number;
  status: string;
  tracking_number: string | null;
}

const DAVID_EMAIL = "contact.awadini@gmail.com";
const DAVID_NAME = "David";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (req.headers.get("x-admin-secret") !== process.env.ADMIN_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const body = (await req.json()) as {
    target: "customer" | "david" | "both";
  };

  const { target } = body;
  if (target !== "customer" && target !== "david" && target !== "both") {
    return NextResponse.json(
      { error: "target must be 'customer', 'david', or 'both'" },
      { status: 422 }
    );
  }

  const rows = (await sql`
    SELECT
      id, payment_id, payment_method,
      customer_name, customer_email, customer_phone,
      address_line1, address_line2, city, state, postcode,
      items, subtotal_cents, shipping_cents, fee_cents, total_cents,
      status, tracking_number
    FROM orders
    WHERE id = ${id}
  `) as OrderRow[];

  if (!rows || rows.length === 0) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const order = rows[0];

  const customer = {
    customer_name: order.customer_name,
    customer_email: order.customer_email,
    customer_phone: order.customer_phone,
    address_line1: order.address_line1,
    address_line2: order.address_line2,
    city: order.city,
    state: order.state,
    postcode: order.postcode,
  };

  const rawItems = Array.isArray(order.items) ? order.items : [];
  const lineItems = rawItems.map((i) => ({
    name: i.name,
    quantity: Number(i.quantity),
    // items stored as unitPrice (dollars) by checkout route
    unitPrice: i.unitPrice != null ? Number(i.unitPrice) : Number(i.price_cents) / 100,
  }));

  const shippingCents = Number(order.shipping_cents);
  const subtotalCents = Number(order.subtotal_cents);
  const totalCents = Number(order.total_cents);
  const feeCents = Number(order.fee_cents);

  const shippingSource: ShippingSource =
    shippingCents === 0 ? "bundle_free" : "calculated";
  const shippingCostDollars = shippingCents / 100;
  const subtotalDollars = subtotalCents / 100;
  const grandTotalDollars = totalCents / 100;

  const sent: string[] = [];

  if (target === "customer" || target === "both") {
    try {
      let html: string;
      let subject: string;

      if (order.status === "fulfilled" && order.tracking_number) {
        // Fulfilled via AusPost — send tracking email
        html = buildShippedEmail({ customer, lineItems, trackingNumber: order.tracking_number });
        subject = "Your Awadini order is on its way 🚚";
      } else if (order.status === "fulfilled" && !order.tracking_number) {
        // Fulfilled via local pickup
        html = buildPickupReadyEmail({ customer, lineItems });
        subject = "Your Awadini order is ready for pickup 📦";
      } else {
        // Pending — send order confirmation
        html = buildCustomerEmail({
          customer,
          lineItems,
          shippingCost: shippingCostDollars,
          shippingSource,
          shippingCents,
          serviceFeeCents: feeCents,
          grandTotalCents: totalCents,
          paymentId: order.payment_id,
        });
        subject = "Your Awadini order is confirmed ✓";
      }

      const result = await sendBrevoEmail({
        to: [{ email: order.customer_email, name: order.customer_name }],
        subject,
        html,
      });

      if (result.ok) {
        sent.push("customer");
      } else {
        console.error("[resend] customer email failed:", JSON.stringify(result.error));
      }
    } catch (err) {
      console.error("[resend] customer email error:", err instanceof Error ? err.message : String(err));
    }
  }

  if (target === "david" || target === "both") {
    try {
      const html = buildDavidEmail({
        customer,
        lineItems,
        subtotal: subtotalDollars,
        shippingCost: shippingCostDollars,
        grandTotal: grandTotalDollars,
        paymentId: order.payment_id,
        shippingSource,
      });

      const result = await sendBrevoEmail({
        to: [{ email: DAVID_EMAIL, name: DAVID_NAME }],
        subject: `New Order #${order.id} — ${order.customer_name} — A$${grandTotalDollars.toFixed(2)}`,
        html,
      });

      if (result.ok) {
        sent.push("david");
      } else {
        console.error("[resend] david email failed:", JSON.stringify(result.error));
      }
    } catch (err) {
      console.error("[resend] david email error:", err instanceof Error ? err.message : String(err));
    }
  }

  return NextResponse.json({ sent });
}
