import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";

interface CartItem {
  slug: string;
  name: string;
  quantity: number;
  price: number;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as {
      sessionId: string;
      items: CartItem[];
      converted?: boolean;
    };

    const { sessionId, items, converted = false } = body;
    if (!sessionId || !Array.isArray(items)) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const totalCents = Math.round(
      items.reduce((sum, i) => sum + i.price * i.quantity * 100, 0)
    );

    await sql`
      INSERT INTO cart_sessions (id, items, item_count, total_cents, converted, updated_at)
      VALUES (
        ${sessionId},
        ${JSON.stringify(items)}::jsonb,
        ${itemCount},
        ${totalCents},
        ${converted},
        NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        items       = EXCLUDED.items,
        item_count  = EXCLUDED.item_count,
        total_cents = EXCLUDED.total_cents,
        converted   = CASE WHEN cart_sessions.converted THEN TRUE ELSE EXCLUDED.converted END,
        updated_at  = NOW()
    `;

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
