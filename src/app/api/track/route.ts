import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const { path, sessionId, referrer } = await req.json();
    if (!path || typeof path !== "string") return NextResponse.json({ ok: false });
    await sql`
      INSERT INTO page_views (path, session_id, referrer)
      VALUES (${path.slice(0, 500)}, ${sessionId ?? null}, ${referrer?.slice(0, 500) ?? null})
    `;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
