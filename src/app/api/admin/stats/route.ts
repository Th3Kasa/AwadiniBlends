import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function GET(req: NextRequest) {
  if (req.headers.get("x-admin-secret") !== process.env.ADMIN_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const dayAgo   = new Date(now.getTime() - 86400000).toISOString();
  const weekAgo  = new Date(now.getTime() - 7  * 86400000).toISOString();
  const monthAgo = new Date(now.getTime() - 30 * 86400000).toISOString();
  const yearAgo  = new Date(now.getTime() - 365* 86400000).toISOString();

  // Auto-create tables if they don't exist yet (idempotent)
  await sql`
    CREATE TABLE IF NOT EXISTS page_views (
      id         BIGSERIAL PRIMARY KEY,
      path       TEXT NOT NULL,
      session_id TEXT NOT NULL,
      referrer   TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS orders (
      id              BIGSERIAL PRIMARY KEY,
      payment_id      TEXT UNIQUE NOT NULL,
      payment_method  TEXT NOT NULL,
      customer_name   TEXT,
      customer_email  TEXT,
      customer_phone  TEXT,
      address_line1   TEXT,
      address_line2   TEXT,
      city            TEXT,
      state           TEXT,
      postcode        TEXT,
      items           JSONB,
      subtotal_cents  INT,
      shipping_cents  INT,
      fee_cents       INT,
      total_cents     INT,
      created_at      TIMESTAMPTZ DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending'`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_number TEXT`;
  await sql`
    CREATE TABLE IF NOT EXISTS cart_sessions (
      id           TEXT PRIMARY KEY,
      items        JSONB NOT NULL DEFAULT '[]',
      item_count   INT NOT NULL DEFAULT 0,
      total_cents  INT NOT NULL DEFAULT 0,
      converted    BOOLEAN NOT NULL DEFAULT FALSE,
      created_at   TIMESTAMPTZ DEFAULT NOW(),
      updated_at   TIMESTAMPTZ DEFAULT NOW()
    )
  `;

  const [
    trafficAll, trafficDay, trafficWeek, trafficMonth, trafficYear,
    trafficLive,
    ordersAll, ordersDay, ordersWeek, ordersMonth, ordersYear,
    repeatCustomers,
    topProducts,
  ] = await Promise.all([
    sql`SELECT COUNT(DISTINCT session_id) AS count FROM page_views`,
    sql`SELECT COUNT(DISTINCT session_id) AS count FROM page_views WHERE created_at > ${dayAgo}`,
    sql`SELECT COUNT(DISTINCT session_id) AS count FROM page_views WHERE created_at > ${weekAgo}`,
    sql`SELECT COUNT(DISTINCT session_id) AS count FROM page_views WHERE created_at > ${monthAgo}`,
    sql`SELECT COUNT(DISTINCT session_id) AS count FROM page_views WHERE created_at > ${yearAgo}`,

    sql`SELECT COUNT(DISTINCT session_id) AS count FROM page_views WHERE created_at > NOW() - INTERVAL '5 minutes'`,

    sql`SELECT COUNT(*) AS count, COALESCE(SUM(total_cents),0) AS revenue, COALESCE(AVG(total_cents),0) AS aov FROM orders`,
    sql`SELECT COUNT(*) AS count, COALESCE(SUM(total_cents),0) AS revenue, COALESCE(AVG(total_cents),0) AS aov FROM orders WHERE created_at > ${dayAgo}`,
    sql`SELECT COUNT(*) AS count, COALESCE(SUM(total_cents),0) AS revenue, COALESCE(AVG(total_cents),0) AS aov FROM orders WHERE created_at > ${weekAgo}`,
    sql`SELECT COUNT(*) AS count, COALESCE(SUM(total_cents),0) AS revenue, COALESCE(AVG(total_cents),0) AS aov FROM orders WHERE created_at > ${monthAgo}`,
    sql`SELECT COUNT(*) AS count, COALESCE(SUM(total_cents),0) AS revenue, COALESCE(AVG(total_cents),0) AS aov FROM orders WHERE created_at > ${yearAgo}`,

    sql`
      SELECT
        COUNT(*) FILTER (WHERE order_count > 1) AS repeat_customers,
        COUNT(*) AS total_customers
      FROM (
        SELECT customer_email, COUNT(*) AS order_count FROM orders GROUP BY customer_email
      ) t
    `,

    sql`
      SELECT
        item->>'name' AS name,
        SUM((item->>'quantity')::int) AS qty,
        SUM((item->>'quantity')::int * (item->>'unitPrice')::numeric) AS revenue
      FROM orders, jsonb_array_elements(items) AS item
      GROUP BY item->>'name'
      ORDER BY qty DESC
      LIMIT 7
    `,
  ]);

  const visitors = {
    live:    Number(trafficLive[0]?.count  ?? 0),
    day:     Number(trafficDay[0]?.count   ?? 0),
    week:    Number(trafficWeek[0]?.count  ?? 0),
    month:   Number(trafficMonth[0]?.count ?? 0),
    year:    Number(trafficYear[0]?.count  ?? 0),
    allTime: Number(trafficAll[0]?.count   ?? 0),
  };

  function orderMetrics(rows: any[]) {
    return {
      count:   Number(rows[0]?.count   ?? 0),
      revenue: Number(rows[0]?.revenue ?? 0) / 100,
      aov:     Number(rows[0]?.aov     ?? 0) / 100,
    };
  }

  const orders = {
    allTime: orderMetrics(ordersAll),
    day:     orderMetrics(ordersDay),
    week:    orderMetrics(ordersWeek),
    month:   orderMetrics(ordersMonth),
    year:    orderMetrics(ordersYear),
  };

  function convRate(orders: number, visitors: number) {
    return visitors > 0 ? ((orders / visitors) * 100).toFixed(2) : "0.00";
  }

  const repeatRate = repeatCustomers[0]
    ? Number(repeatCustomers[0].total_customers) > 0
      ? ((Number(repeatCustomers[0].repeat_customers) / Number(repeatCustomers[0].total_customers)) * 100).toFixed(1)
      : "0.0"
    : "0.0";

  const clv = orders.allTime.count > 0
    ? (orders.allTime.revenue / Number(repeatCustomers[0]?.total_customers ?? 1)).toFixed(2)
    : "0.00";

  return NextResponse.json({
    visitors,
    orders,
    conversion: {
      day:   convRate(orders.day.count,   visitors.day),
      week:  convRate(orders.week.count,  visitors.week),
      month: convRate(orders.month.count, visitors.month),
      year:  convRate(orders.year.count,  visitors.year),
    },
    repeatRate,
    clv,
    topProducts: topProducts.map((r: any) => ({
      name:    r.name,
      qty:     Number(r.qty),
      revenue: Number(r.revenue),
    })),
  });
}
