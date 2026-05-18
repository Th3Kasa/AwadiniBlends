import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function POST(req: NextRequest) {
  const secret = req.headers.get("x-admin-secret");
  if (secret !== process.env.ADMIN_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await sql`
    CREATE TABLE IF NOT EXISTS orders (
      id              SERIAL PRIMARY KEY,
      payment_id      TEXT UNIQUE NOT NULL,
      payment_method  TEXT NOT NULL DEFAULT 'square',
      customer_name   TEXT NOT NULL,
      customer_email  TEXT NOT NULL,
      customer_phone  TEXT,
      address_line1   TEXT,
      address_line2   TEXT,
      city            TEXT,
      state           TEXT,
      postcode        TEXT,
      items           JSONB NOT NULL,
      subtotal_cents  INTEGER NOT NULL,
      shipping_cents  INTEGER NOT NULL,
      fee_cents       INTEGER NOT NULL,
      total_cents     INTEGER NOT NULL,
      created_at      TIMESTAMPTZ DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS page_views (
      id          SERIAL PRIMARY KEY,
      path        TEXT NOT NULL,
      session_id  TEXT,
      referrer    TEXT,
      created_at  TIMESTAMPTZ DEFAULT NOW()
    )
  `;

  return NextResponse.json({ ok: true, message: "Tables created" });
}
