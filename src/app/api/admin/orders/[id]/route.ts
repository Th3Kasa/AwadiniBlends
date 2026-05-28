import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import {
  buildShippedEmail,
  buildPickupReadyEmail,
  sendBrevoEmail,
} from "@/lib/email";

interface OrderRow {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  postcode: string;
  items: { name: string; quantity: number; unitPrice?: number; price_cents?: number }[];
  status: string;
  tracking_number: string | null;
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (req.headers.get("x-admin-secret") !== process.env.ADMIN_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const body = await req.json() as {
    status: "pending" | "fulfilled" | "cancelled";
    tracking_number?: string;
    fulfillment_type?: "auspost" | "pickup";
  };

  const { status, tracking_number: trackingNumber, fulfillment_type: fulfillmentType } = body;

  // Validate fulfillment fields
  if (status === "fulfilled") {
    if (fulfillmentType !== "auspost" && fulfillmentType !== "pickup") {
      return NextResponse.json(
        { error: "fulfillment_type must be 'auspost' or 'pickup' when status is fulfilled" },
        { status: 422 }
      );
    }
    if (fulfillmentType === "auspost" && (!trackingNumber || trackingNumber.trim() === "")) {
      return NextResponse.json(
        { error: "tracking_number is required for auspost fulfillment" },
        { status: 422 }
      );
    }
  }

  // Update DB
  let rows: OrderRow[];

  if (status === "fulfilled" && fulfillmentType === "auspost") {
    rows = (await sql`
      UPDATE orders
      SET status = 'fulfilled', tracking_number = ${trackingNumber!}
      WHERE id = ${id}
      RETURNING
        id, customer_name, customer_email, customer_phone,
        address_line1, address_line2, city, state, postcode,
        items, status, tracking_number
    `) as OrderRow[];
  } else if (status === "fulfilled" && fulfillmentType === "pickup") {
    rows = (await sql`
      UPDATE orders
      SET status = 'fulfilled', tracking_number = NULL
      WHERE id = ${id}
      RETURNING
        id, customer_name, customer_email, customer_phone,
        address_line1, address_line2, city, state, postcode,
        items, status, tracking_number
    `) as OrderRow[];
  } else {
    rows = (await sql`
      UPDATE orders
      SET status = ${status}
      WHERE id = ${id}
      RETURNING
        id, customer_name, customer_email, customer_phone,
        address_line1, address_line2, city, state, postcode,
        items, status, tracking_number
    `) as OrderRow[];
  }

  if (!rows || rows.length === 0) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const order = rows[0];

  // Send fulfillment email
  if (status === "fulfilled") {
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
      unitPrice: i.unitPrice != null ? Number(i.unitPrice) : Number(i.price_cents) / 100,
    }));

    if (fulfillmentType === "auspost") {
      const html = buildShippedEmail({
        customer,
        lineItems,
        trackingNumber: order.tracking_number!,
      });
      await sendBrevoEmail({
        to: [{ email: order.customer_email, name: order.customer_name }],
        subject: "Your Awadini order is on its way",
        html,
      });
    } else if (fulfillmentType === "pickup") {
      const html = buildPickupReadyEmail({ customer, lineItems });
      await sendBrevoEmail({
        to: [{ email: order.customer_email, name: order.customer_name }],
        subject: "Your Awadini order is ready for collection",
        html,
      });
    }
  }

  return NextResponse.json({ success: true });
}
