"use client";

import { useEffect, useState } from "react";

type OrderMetrics = {
  count: number;
  revenue: number;
  aov: number;
};

type Order = {
  id: number;
  payment_id: string;
  payment_method: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  postcode: string;
  items: { name: string; quantity: number; unitPrice: number }[];
  subtotal_cents: number;
  shipping_cents: number;
  fee_cents: number;
  total_cents: number;
  created_at: string;
};

type Stats = {
  visitors: {
    live: number;
    day: number;
    week: number;
    month: number;
    year: number;
    allTime: number;
  };
  orders: {
    allTime: OrderMetrics;
    day: OrderMetrics;
    week: OrderMetrics;
    month: OrderMetrics;
    year: OrderMetrics;
  };
  conversion: {
    day: string;
    week: string;
    month: string;
    year: string;
  };
  repeatRate: string;
  clv: string;
  topProducts: { name: string; qty: number; revenue: number }[];
};

type Period = "live" | "day" | "week" | "month" | "year" | "allTime";

const PERIOD_LABELS: Record<Period, string> = {
  live: "Live",
  day: "Today",
  week: "This Week",
  month: "This Month",
  year: "This Year",
  allTime: "All Time",
};

function fmt(n: number) {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
  }).format(n);
}

function fmtNum(n: number) {
  return new Intl.NumberFormat("en-AU").format(n);
}

function MetricCard({
  label,
  value,
  sub,
  accent = false,
  live = false,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
  live?: boolean;
}) {
  return (
    <div className="bg-white border rounded-xl p-5 shadow-sm flex flex-col gap-1" style={{ borderColor: "rgba(61,35,20,0.1)" }}>
      <div className="flex items-center gap-2">
        {live && (
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
          </span>
        )}
        <span className="text-xs font-medium uppercase tracking-widest" style={{ color: "#3d2314", opacity: 0.5 }}>
          {label}
        </span>
      </div>
      <span
        className="text-3xl font-bold mt-1"
        style={{ color: accent ? "#c9a86c" : "#3d2314" }}
      >
        {value}
      </span>
      {sub && (
        <span className="text-xs mt-0.5" style={{ color: "#3d2314", opacity: 0.45 }}>
          {sub}
        </span>
      )}
    </div>
  );
}

export default function AdminPage() {
  const [key, setKey] = useState("");
  const [authed, setAuthed] = useState(false);
  const [wrongPw, setWrongPw] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [period, setPeriod] = useState<Period>("month");
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  useEffect(() => {
    const saved = sessionStorage.getItem("aw_admin_key");
    if (saved) {
      setKey(saved);
      fetchStats(saved);
    }
  }, []);

  async function fetchStats(k: string) {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/stats", {
        headers: { "x-admin-secret": k },
      });
      if (res.status === 401) {
        setWrongPw(true);
        sessionStorage.removeItem("aw_admin_key");
        return;
      }
      const data = await res.json();
      setStats(data);

      // Fetch recent orders
      const ordersRes = await fetch("/api/admin/orders", {
        headers: { "x-admin-secret": k },
      });
      if (ordersRes.ok) {
        const ordersData = await ordersRes.json();
        setOrders(ordersData.orders ?? []);
      }

      setAuthed(true);
      setLastUpdated(new Date());
      sessionStorage.setItem("aw_admin_key", k);
    } catch (err) {
      console.error("[Admin] fetchStats error:", err);
      setWrongPw(true);
      sessionStorage.removeItem("aw_admin_key");
    } finally {
      setLoading(false);
    }
  }

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setWrongPw(false);
    fetchStats(key);
  }

  function handleRefresh() {
    const saved = sessionStorage.getItem("aw_admin_key");
    if (saved) fetchStats(saved);
  }

  // Derived values for selected period
  function getVisitors(): number {
    if (!stats) return 0;
    if (period === "live") return stats.visitors.live;
    if (period === "day") return stats.visitors.day;
    if (period === "week") return stats.visitors.week;
    if (period === "month") return stats.visitors.month;
    if (period === "year") return stats.visitors.year;
    return stats.visitors.allTime;
  }

  function getOrders(): OrderMetrics {
    if (!stats) return { count: 0, revenue: 0, aov: 0 };
    if (period === "live") return stats.orders.day; // live doesn't track orders, fallback
    if (period === "day") return stats.orders.day;
    if (period === "week") return stats.orders.week;
    if (period === "month") return stats.orders.month;
    if (period === "year") return stats.orders.year;
    return stats.orders.allTime;
  }

  function getConversion(): string {
    if (!stats) return "0.00";
    if (period === "live" || period === "allTime") return "—";
    return stats.conversion[period as "day" | "week" | "month" | "year"];
  }

  const maxProductRevenue = stats?.topProducts.length
    ? Math.max(...stats.topProducts.map((p) => p.revenue))
    : 1;

  if (!authed) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ backgroundColor: "#faf8f5" }}
      >
        <div
          className="bg-white rounded-2xl shadow-lg p-10 w-full max-w-sm flex flex-col items-center gap-6"
          style={{ border: "1px solid rgba(61,35,20,0.1)" }}
        >
          {/* Logo / wordmark */}
          <div className="flex flex-col items-center gap-1">
            <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
              <circle cx="18" cy="18" r="17" stroke="#c9a86c" strokeWidth="1.5" />
              <path d="M18 8 C12 14 10 20 18 28 C26 20 24 14 18 8Z" fill="#c9a86c" opacity="0.25" />
              <path d="M18 8 C12 14 10 20 18 28" stroke="#c9a86c" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M18 8 C24 14 26 20 18 28" stroke="#3d2314" strokeWidth="1" strokeLinecap="round" opacity="0.5" />
            </svg>
            <h1 className="text-xl font-semibold tracking-wide mt-1" style={{ color: "#3d2314" }}>
              Awadini Admin
            </h1>
            <p className="text-xs" style={{ color: "#3d2314", opacity: 0.4 }}>
              Analytics &amp; Operations
            </p>
          </div>

          <form onSubmit={handleLogin} className="w-full flex flex-col gap-3">
            <input
              type="password"
              placeholder="Enter admin password"
              value={key}
              onChange={(e) => { setKey(e.target.value); setWrongPw(false); }}
              className="w-full rounded-lg px-4 py-3 text-sm outline-none transition"
              style={{
                border: wrongPw ? "1px solid #ef4444" : "1px solid rgba(61,35,20,0.2)",
                backgroundColor: "#faf8f5",
                color: "#3d2314",
              }}
              autoFocus
            />
            {wrongPw && (
              <p className="text-xs text-red-500 -mt-1">Incorrect password. Try again.</p>
            )}
            <button
              type="submit"
              disabled={loading || !key}
              className="w-full py-3 rounded-lg text-sm font-semibold tracking-wide transition disabled:opacity-50"
              style={{ backgroundColor: "#3d2314", color: "#faf8f5" }}
            >
              {loading ? "Verifying…" : "Enter Dashboard"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const periodOrders = getOrders();
  const visitors = getVisitors();
  const conversion = getConversion();

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#faf8f5" }}>
      {/* Header */}
      <div
        className="sticky top-0 z-10 bg-white border-b px-6 py-4 flex items-center justify-between"
        style={{ borderColor: "rgba(61,35,20,0.1)" }}
      >
        <div>
          <h1 className="text-lg font-semibold" style={{ color: "#3d2314" }}>
            Analytics Dashboard
          </h1>
          {lastUpdated && (
            <p className="text-xs mt-0.5" style={{ color: "#3d2314", opacity: 0.4 }}>
              Last updated: {lastUpdated.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </p>
          )}
        </div>
        <button
          onClick={handleRefresh}
          disabled={loading}
          className="flex items-center gap-2 text-xs font-medium px-4 py-2 rounded-lg transition disabled:opacity-50"
          style={{
            border: "1px solid rgba(61,35,20,0.15)",
            color: "#3d2314",
            backgroundColor: loading ? "rgba(61,35,20,0.04)" : "white",
          }}
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 13 13"
            fill="none"
            className={loading ? "animate-spin" : ""}
          >
            <path
              d="M11.5 6.5A5 5 0 1 1 6.5 1.5"
              stroke="#3d2314"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path d="M6.5 1.5 L9 4 L6.5 1.5 L4 4" stroke="#3d2314" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col gap-8">
        {/* Period tabs */}
        <div className="flex items-center gap-1 bg-white rounded-xl p-1 shadow-sm w-fit" style={{ border: "1px solid rgba(61,35,20,0.1)" }}>
          {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className="px-4 py-2 rounded-lg text-xs font-medium transition"
              style={{
                backgroundColor: period === p ? "#3d2314" : "transparent",
                color: period === p ? "#faf8f5" : "#3d2314",
                opacity: period === p ? 1 : 0.55,
              }}
            >
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>

        {/* Row 1 — Traffic */}
        <section>
          <h2 className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "#3d2314", opacity: 0.4 }}>
            Traffic &amp; Acquisition
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <MetricCard
              label="Total Visitors"
              value={fmtNum(visitors)}
              sub={period === "live" ? "Active in last 5 min" : `Unique sessions — ${PERIOD_LABELS[period].toLowerCase()}`}
              live={period === "live"}
              accent
            />
            <MetricCard
              label="All-Time Visitors"
              value={fmtNum(stats?.visitors.allTime ?? 0)}
              sub="Unique sessions since launch"
            />
            <MetricCard
              label="Live Right Now"
              value={fmtNum(stats?.visitors.live ?? 0)}
              sub="Sessions in last 5 minutes"
              live
            />
          </div>
        </section>

        {/* Row 2 — Conversion & Sales */}
        <section>
          <h2 className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "#3d2314", opacity: 0.4 }}>
            Conversion &amp; Sales
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <MetricCard
              label="Conversion Rate"
              value={conversion === "—" ? "—" : `${conversion}%`}
              sub={
                period === "live"
                  ? "Not tracked for live view"
                  : period === "allTime"
                  ? "Not available for all-time"
                  : `Orders ÷ visitors — ${PERIOD_LABELS[period].toLowerCase()}`
              }
              accent
            />
            <MetricCard
              label="Avg Order Value"
              value={fmt(periodOrders.aov)}
              sub={`${PERIOD_LABELS[period]} • AUD`}
              accent
            />
            <MetricCard
              label="Total Orders"
              value={fmtNum(periodOrders.count)}
              sub={`${PERIOD_LABELS[period]}`}
            />
          </div>
        </section>

        {/* Row 3 — Revenue */}
        <section>
          <h2 className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "#3d2314", opacity: 0.4 }}>
            Revenue
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <MetricCard
              label="Total Revenue"
              value={fmt(periodOrders.revenue)}
              sub={`${PERIOD_LABELS[period]} • AUD`}
              accent
            />
            <MetricCard
              label="Customer Lifetime Value"
              value={fmt(Number(stats?.clv ?? 0))}
              sub="Revenue ÷ total customers (all time)"
              accent
            />
            <MetricCard
              label="Repeat Customer Rate"
              value={`${stats?.repeatRate ?? "0.0"}%`}
              sub="Customers with 2+ orders"
            />
          </div>
        </section>

        {/* Top Products */}
        <section>
          <h2 className="text-xs font-semibold uppercase tracking-widest mb-4" style={{ color: "#3d2314", opacity: 0.4 }}>
            Top Products
          </h2>
          <div
            className="bg-white rounded-xl shadow-sm overflow-hidden"
            style={{ border: "1px solid rgba(61,35,20,0.1)" }}
          >
            {stats?.topProducts.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm" style={{ color: "#3d2314", opacity: 0.4 }}>
                No order data yet.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: "1px solid rgba(61,35,20,0.08)" }}>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "#3d2314", opacity: 0.4 }}>
                      Product
                    </th>
                    <th className="text-right px-6 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "#3d2314", opacity: 0.4 }}>
                      Qty Sold
                    </th>
                    <th className="text-right px-6 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "#3d2314", opacity: 0.4 }}>
                      Revenue
                    </th>
                    <th className="px-6 py-3 w-40 hidden md:table-cell" />
                  </tr>
                </thead>
                <tbody>
                  {stats?.topProducts.map((product, i) => (
                    <tr
                      key={product.name}
                      style={{
                        borderBottom: i < (stats.topProducts.length - 1) ? "1px solid rgba(61,35,20,0.06)" : "none",
                        backgroundColor: i % 2 === 0 ? "white" : "rgba(250,248,245,0.6)",
                      }}
                    >
                      <td className="px-6 py-4 font-medium" style={{ color: "#3d2314" }}>
                        {product.name}
                      </td>
                      <td className="px-6 py-4 text-right" style={{ color: "#3d2314", opacity: 0.7 }}>
                        {fmtNum(product.qty)}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold" style={{ color: "#c9a86c" }}>
                        {fmt(product.revenue)}
                      </td>
                      <td className="px-6 py-4 hidden md:table-cell">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full" style={{ backgroundColor: "rgba(61,35,20,0.08)" }}>
                            <div
                              className="h-1.5 rounded-full transition-all duration-500"
                              style={{
                                width: `${(product.revenue / maxProductRevenue) * 100}%`,
                                backgroundColor: "#c9a86c",
                              }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Recent Orders */}
        <section>
          <h2 className="text-xs font-semibold uppercase tracking-widest mb-4" style={{ color: "#3d2314", opacity: 0.4 }}>
            Recent Orders
          </h2>
          <div className="bg-white rounded-xl shadow-sm overflow-hidden" style={{ border: "1px solid rgba(61,35,20,0.1)" }}>
            {orders.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm" style={{ color: "#3d2314", opacity: 0.4 }}>
                No orders yet.
              </div>
            ) : (
              <div className="divide-y" style={{ divideColor: "rgba(61,35,20,0.06)" }}>
                {orders.map((order) => (
                  <div key={order.id} className="px-6 py-5 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-semibold text-sm" style={{ color: "#3d2314" }}>{order.customer_name}</p>
                        <p className="text-xs mt-0.5" style={{ color: "#3d2314", opacity: 0.55 }}>
                          <a href={`mailto:${order.customer_email}`} className="underline">{order.customer_email}</a>
                          {order.customer_phone && <> · {order.customer_phone}</>}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-bold text-sm" style={{ color: "#c9a86c" }}>
                          A${(order.total_cents / 100).toFixed(2)}
                        </p>
                        <p className="text-xs mt-0.5 capitalize" style={{ color: "#3d2314", opacity: 0.45 }}>
                          {order.payment_method}
                        </p>
                      </div>
                    </div>
                    <div className="text-xs" style={{ color: "#3d2314", opacity: 0.55 }}>
                      {order.address_line1}{order.address_line2 ? `, ${order.address_line2}` : ""}, {order.city} {order.state} {order.postcode}
                    </div>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {order.items?.map((item, i) => (
                        <span key={i} className="text-xs px-2 py-1 rounded-full" style={{ backgroundColor: "rgba(201,168,108,0.12)", color: "#3d2314" }}>
                          {item.quantity}× {item.name}
                        </span>
                      ))}
                      {order.shipping_cents === 0 && (
                        <span className="text-xs px-2 py-1 rounded-full" style={{ backgroundColor: "rgba(61,35,20,0.06)", color: "#3d2314", opacity: 0.6 }}>
                          Free shipping
                        </span>
                      )}
                    </div>
                    <p className="text-xs mt-1" style={{ color: "#3d2314", opacity: 0.35 }}>
                      {new Date(order.created_at).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })}
                      {" · "}Ref: {order.payment_id}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Footer note */}
        <p className="text-xs text-center pb-4" style={{ color: "#3d2314", opacity: 0.35 }}>
          Cart abandonment tracking coming soon — requires session event integration
        </p>
      </div>
    </div>
  );
}
