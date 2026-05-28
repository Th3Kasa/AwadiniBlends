import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function GET(req: NextRequest) {
  if (req.headers.get("x-admin-secret") !== process.env.ADMIN_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await sql`
    SELECT
      id, payment_id, payment_method,
      customer_name, customer_email, customer_phone,
      address_line1, address_line2, city, state, postcode,
      items, subtotal_cents, shipping_cents, fee_cents, total_cents,
      created_at
    FROM orders
    ORDER BY created_at DESC
    LIMIT 50
  `;

  return NextResponse.json({ orders: rows });
}
