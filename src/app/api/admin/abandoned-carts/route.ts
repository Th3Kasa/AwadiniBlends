import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";

interface AbandonedCartRow {
  id: string;
  items: { slug: string; name: string; quantity: number; price: number }[];
  item_count: number;
  total_cents: number;
  created_at: string;
  updated_at: string;
}

export async function GET(req: NextRequest) {
  if (req.headers.get("x-admin-secret") !== process.env.ADMIN_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = (await sql`
    SELECT id, items, item_count, total_cents, created_at, updated_at
    FROM cart_sessions
    WHERE
      converted = FALSE
      AND item_count > 0
      AND updated_at < NOW() - INTERVAL '30 minutes'
    ORDER BY updated_at DESC
    LIMIT 100
  `) as AbandonedCartRow[];

  return NextResponse.json({ carts: rows ?? [] });
}
