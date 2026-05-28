import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";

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
  items: unknown;
  subtotal_cents: number;
  shipping_cents: number;
  fee_cents: number;
  total_cents: number;
  status: string;
  tracking_number: string | null;
  created_at: string;
}

export async function GET(req: NextRequest) {
  if (req.headers.get("x-admin-secret") !== process.env.ADMIN_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = (await sql`
    SELECT
      id, payment_id, payment_method,
      customer_name, customer_email, customer_phone,
      address_line1, address_line2, city, state, postcode,
      items, subtotal_cents, shipping_cents, fee_cents, total_cents,
      status, tracking_number,
      created_at
    FROM orders
    ORDER BY created_at DESC
    LIMIT 50
  `) as OrderRow[];

  return NextResponse.json({ orders: rows });
}
