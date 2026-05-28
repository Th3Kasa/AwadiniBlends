"use client";

import { useEffect, useState } from "react";

type OrderMetrics = {
  count: number;
  revenue: number;
  aov: number;
};

type Order = {
  id: number;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  postcode: string;
  items: { name: string; quantity: number; price_cents: number }[];
  subtotal_cents: number;
  shipping_cents: number;
  fee_cents: number;
  total_cents: number;
  payment_id: string;
  payment_method: string;
  status: "pending" | "fulfilled" | "cancelled";
  tracking_number: string | null;
  created_at: string;
  free_gift_name?: string;
  shipping_source: string;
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

type AbandonedCart = {
  id: string;
  items: { slug: string; name: string; quantity: number; price: number }[];
  item_count: number;
  total_cents: number;
  created_at: string;
  updated_at: string;
};

type Period = "live" | "day" | "week" | "month" | "year" | "allTime";
type FulfillStep = "idle" | "choosing" | "auspost" | "pickup" | "sending" | "done";

const PERIOD_LABELS: Record<Period, string> = {
  live: "Live",
  day: "Today",
  week: "This Week",
  month: "This Month",
  year: "This Year",
  allTime: "All Time",
};

const ADMIN_SECRET = process.env.NEXT_PUBLIC_ADMIN_SECRET ?? "";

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

function StatusBadge({ status }: { status: Order["status"] }) {
  if (status === "fulfilled") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
        ✓ Fulfilled
      </span>
    );
  }
  if (status === "cancelled") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-red-100 text-red-800">
        ✕ Cancelled
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
      ⏳ Pending
    </span>
  );
}

function OrderCard({
  order,
  expanded,
  onToggle,
  adminKey,
  onUpdate,
}: {
  order: Order;
  expanded: boolean;
  onToggle: () => void;
  adminKey: string;
  onUpdate: (id: number, patch: Partial<Order>) => void;
}) {
  const items: Order["items"] =
    typeof order.items === "string" ? JSON.parse(order.items) : order.items;

  const [trackingInput, setTrackingInput] = useState(order.tracking_number ?? "");
  const [fulfillStep, setFulfillStep] = useState<FulfillStep>("idle");
  const [fulfillError, setFulfillError] = useState<string | null>(null);
  const [resendStatus, setResendStatus] = useState<{ customer?: string; david?: string }>({});
  const [cancelLoading, setCancelLoading] = useState(false);

  const totalItems = items.reduce((acc, i) => acc + i.quantity, 0);
  const dateStr = new Date(order.created_at).toLocaleString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  async function handleFulfillConfirm(type: "auspost" | "pickup") {
    setFulfillStep("sending");
    setFulfillError(null);
    try {
      const body: Record<string, unknown> = {
        status: "fulfilled",
        fulfillment_type: type,
      };
      if (type === "auspost") {
        body.tracking_number = trackingInput;
      }
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-secret": adminKey,
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      onUpdate(order.id, {
        status: "fulfilled",
        tracking_number: type === "auspost" ? trackingInput : order.tracking_number,
      });
      setFulfillStep("done");
      setTimeout(() => setFulfillStep("idle"), 3000);
    } catch (err) {
      setFulfillError(err instanceof Error ? err.message : "An error occurred");
      setFulfillStep(type);
    }
  }

  async function handleCancel() {
    setCancelLoading(true);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-secret": adminKey,
        },
        body: JSON.stringify({ status: "cancelled" }),
      });
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      onUpdate(order.id, { status: "cancelled" });
    } catch (err) {
      console.error("[Admin] Cancel error:", err);
    } finally {
      setCancelLoading(false);
    }
  }

  async function handleResend(target: "customer" | "david") {
    setResendStatus((prev) => ({ ...prev, [target]: "sending" }));
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/resend`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-secret": adminKey,
        },
        body: JSON.stringify({ target }),
      });
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      setResendStatus((prev) => ({ ...prev, [target]: "done" }));
      setTimeout(() => setResendStatus((prev) => ({ ...prev, [target]: undefined })), 2000);
    } catch (err) {
      console.error("[Admin] Resend error:", err);
      setResendStatus((prev) => ({ ...prev, [target]: undefined }));
    }
  }

  return (
    <div style={{ backgroundColor: expanded ? "rgba(251,246,240,0.5)" : "white" }}>
      {/* Collapsed header row */}
      <button
        onClick={onToggle}
        className="w-full text-left px-6 py-4 flex items-center gap-3 hover:bg-amber-50/40 transition-colors"
      >
        <StatusBadge status={order.status} />
        <span className="font-semibold text-sm flex-1 min-w-0 truncate" style={{ color: "#3d2314" }}>
          {order.customer_name}
        </span>
        <span className="text-xs shrink-0" style={{ color: "#3d2314", opacity: 0.5 }}>
          {totalItems} item{totalItems !== 1 ? "s" : ""} · A${(order.total_cents / 100).toFixed(2)} · {order.payment_method}
        </span>
        <span className="text-xs shrink-0 hidden sm:inline" style={{ color: "#3d2314", opacity: 0.4 }}>
          {dateStr}
        </span>
        <span
          className="text-base shrink-0 transition-transform duration-200 ml-1"
          style={{
            color: "#3d2314",
            opacity: 0.4,
            display: "inline-block",
            transform: expanded ? "rotate(90deg)" : "rotate(0deg)",
          }}
        >
          ›
        </span>
      </button>

      {/* Expanded body */}
      {expanded && (
        <div className="px-6 pb-6 flex flex-col gap-5 border-t border-stone-100">
          {/* Customer + Address grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#3d2314", opacity: 0.4 }}>
                Customer
              </p>
              <p className="text-sm font-medium" style={{ color: "#3d2314" }}>{order.customer_name}</p>
              <a
                href={`mailto:${order.customer_email}`}
                className="text-sm text-blue-600 hover:underline block mt-0.5"
              >
                {order.customer_email}
              </a>
              {order.customer_phone && (
                <a
                  href={`tel:${order.customer_phone}`}
                  className="text-sm text-blue-600 hover:underline block mt-0.5"
                >
                  {order.customer_phone}
                </a>
              )}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#3d2314", opacity: 0.4 }}>
                Ship To
              </p>
              <p className="text-sm" style={{ color: "#3d2314" }}>{order.address_line1}</p>
              {order.address_line2 && (
                <p className="text-sm" style={{ color: "#3d2314" }}>{order.address_line2}</p>
              )}
              <p className="text-sm" style={{ color: "#3d2314" }}>
                {order.city} {order.state} {order.postcode}
              </p>
              <p className="text-sm" style={{ color: "#3d2314", opacity: 0.6 }}>Australia</p>
            </div>
          </div>

          {/* Items to prepare */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#3d2314", opacity: 0.4 }}>
              Items to Prepare
            </p>
            <div className="flex flex-wrap gap-2">
              {items.map((item, i) => (
                <span
                  key={i}
                  className="text-sm px-3 py-1.5 rounded-full"
                  style={{ backgroundColor: "rgba(201,168,108,0.2)", color: "#3d2314" }}
                >
                  {item.quantity}× {item.name}
                </span>
              ))}
              {order.free_gift_name && (
                <span
                  className="text-sm px-3 py-1.5 rounded-full"
                  style={{ backgroundColor: "rgba(251,191,36,0.12)", color: "#92400e" }}
                >
                  🎁 {order.free_gift_name} (free gift)
                </span>
              )}
            </div>
          </div>

          {/* Financial summary */}
          <div
            className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 rounded-lg text-sm"
            style={{ backgroundColor: "rgba(61,35,20,0.04)" }}
          >
            <span style={{ color: "#3d2314", opacity: 0.7 }}>
              Subtotal: <strong>A${(order.subtotal_cents / 100).toFixed(2)}</strong>
            </span>
            <span style={{ color: "#3d2314", opacity: 0.7 }}>
              Shipping:{" "}
              <strong>
                {order.shipping_cents === 0 ? "Free" : `A${(order.shipping_cents / 100).toFixed(2)}`}
              </strong>
            </span>
            <span style={{ color: "#3d2314", opacity: 0.7 }}>
              Fee: <strong>A${(order.fee_cents / 100).toFixed(2)}</strong>
            </span>
            <span className="text-base font-bold" style={{ color: "#c9a86c" }}>
              Total: A${(order.total_cents / 100).toFixed(2)}
            </span>
          </div>

          {/* Tracking number */}
          {order.tracking_number && (
            <div className="text-sm" style={{ color: "#3d2314" }}>
              <span className="opacity-60">Tracking: </span>
              <a
                href={`https://auspost.com.au/mypost/track/#/search?tracking=${order.tracking_number}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline font-medium"
              >
                {order.tracking_number}
              </a>
            </div>
          )}

          {/* Action buttons — fulfillment flow */}
          {order.status === "pending" && (
            <div className="flex flex-col gap-3">
              {fulfillStep === "idle" && (
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setFulfillStep("choosing")}
                    className="text-sm font-medium px-4 py-2 rounded-lg transition"
                    style={{ backgroundColor: "#3d2314", color: "white" }}
                  >
                    ✓ Mark Fulfilled
                  </button>
                  <button
                    onClick={handleCancel}
                    disabled={cancelLoading}
                    className="text-sm font-medium px-4 py-2 rounded-lg border border-red-200 bg-red-50 text-red-800 transition disabled:opacity-50"
                  >
                    {cancelLoading ? "Cancelling…" : "✕ Cancel Order"}
                  </button>
                </div>
              )}

              {fulfillStep === "choosing" && (
                <div className="flex flex-wrap gap-2 items-center">
                  <span className="text-sm" style={{ color: "#3d2314", opacity: 0.6 }}>Fulfillment type:</span>
                  <button
                    onClick={() => setFulfillStep("auspost")}
                    className="text-sm font-medium px-4 py-2 rounded-lg border transition"
                    style={{ borderColor: "rgba(61,35,20,0.2)", color: "#3d2314", backgroundColor: "white" }}
                  >
                    🚚 Shipped via AusPost
                  </button>
                  <button
                    onClick={() => setFulfillStep("pickup")}
                    className="text-sm font-medium px-4 py-2 rounded-lg border transition"
                    style={{ borderColor: "rgba(61,35,20,0.2)", color: "#3d2314", backgroundColor: "white" }}
                  >
                    🤝 Local Pickup
                  </button>
                  <button
                    onClick={() => setFulfillStep("idle")}
                    className="text-sm px-3 py-2 rounded-lg transition"
                    style={{ color: "#3d2314", opacity: 0.5 }}
                  >
                    Cancel
                  </button>
                </div>
              )}

              {fulfillStep === "auspost" && (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Enter tracking number…"
                      value={trackingInput}
                      onChange={(e) => setTrackingInput(e.target.value)}
                      className="text-sm px-3 py-2 rounded-lg border outline-none transition"
                      style={{
                        borderColor: "rgba(61,35,20,0.2)",
                        backgroundColor: "#faf8f5",
                        color: "#3d2314",
                        minWidth: "200px",
                      }}
                    />
                    <button
                      onClick={() => handleFulfillConfirm("auspost")}
                      disabled={!trackingInput.trim()}
                      className="text-sm font-medium px-4 py-2 rounded-lg transition disabled:opacity-40"
                      style={{ backgroundColor: "#3d2314", color: "white" }}
                    >
                      Confirm &amp; Send
                    </button>
                    <button
                      onClick={() => setFulfillStep("choosing")}
                      className="text-sm px-3 py-2 rounded-lg transition"
                      style={{ color: "#3d2314", opacity: 0.5 }}
                    >
                      Back
                    </button>
                  </div>
                  {fulfillError && (
                    <p className="text-xs text-red-600">{fulfillError}</p>
                  )}
                </div>
              )}

              {fulfillStep === "pickup" && (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap gap-2 items-center">
                    <span className="text-sm" style={{ color: "#3d2314", opacity: 0.7 }}>Ready for local pickup</span>
                    <button
                      onClick={() => handleFulfillConfirm("pickup")}
                      className="text-sm font-medium px-4 py-2 rounded-lg transition"
                      style={{ backgroundColor: "#3d2314", color: "white" }}
                    >
                      Confirm &amp; Send
                    </button>
                    <button
                      onClick={() => setFulfillStep("choosing")}
                      className="text-sm px-3 py-2 rounded-lg transition"
                      style={{ color: "#3d2314", opacity: 0.5 }}
                    >
                      Back
                    </button>
                  </div>
                  {fulfillError && (
                    <p className="text-xs text-red-600">{fulfillError}</p>
                  )}
                </div>
              )}

              {fulfillStep === "sending" && (
                <div className="flex items-center gap-2 text-sm" style={{ color: "#3d2314", opacity: 0.7 }}>
                  <span className="inline-block w-4 h-4 border-2 border-stone-400 border-t-transparent rounded-full animate-spin" />
                  Sending…
                </div>
              )}

              {fulfillStep === "done" && (
                <div className="text-sm font-medium" style={{ color: "#059669" }}>
                  {order.tracking_number || trackingInput
                    ? "📦 Shipped email sent ✓"
                    : "✅ Pickup email sent ✓"}
                </div>
              )}
            </div>
          )}

          {/* Divider */}
          <hr style={{ borderColor: "rgba(61,35,20,0.08)" }} />

          {/* Resend buttons */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleResend("customer")}
              disabled={resendStatus.customer === "sending"}
              className="text-xs font-medium px-3 py-2 rounded-lg border border-stone-200 bg-white text-stone-700 transition disabled:opacity-50"
            >
              {resendStatus.customer === "done"
                ? "Sent ✓"
                : resendStatus.customer === "sending"
                ? "Sending…"
                : "↩ Resend to Customer"}
            </button>
            <button
              onClick={() => handleResend("david")}
              disabled={resendStatus.david === "sending"}
              className="text-xs font-medium px-3 py-2 rounded-lg border border-stone-200 bg-white text-stone-700 transition disabled:opacity-50"
            >
              {resendStatus.david === "done"
                ? "Sent ✓"
                : resendStatus.david === "sending"
                ? "Sending…"
                : "↩ Resend to David"}
            </button>
          </div>

          {/* Payment ref + timestamp */}
          <p className="text-xs" style={{ color: "#3d2314", opacity: 0.35 }}>
            Ref: {order.payment_id} · {dateStr}
          </p>
        </div>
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
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
  const [abandonedCarts, setAbandonedCarts] = useState<AbandonedCart[]>([]);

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

      const ordersRes = await fetch("/api/admin/orders", {
        headers: { "x-admin-secret": k },
      });
      if (ordersRes.ok) {
        const ordersData = await ordersRes.json();
        setOrders(ordersData.orders ?? []);
      }

      const cartsRes = await fetch("/api/admin/abandoned-carts", {
        headers: { "x-admin-secret": k },
      });
      if (cartsRes.ok) {
        const cartsData = await cartsRes.json();
        setAbandonedCarts(cartsData.carts ?? []);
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

  function handleOrderUpdate(id: number, patch: Partial<Order>) {
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, ...patch } : o))
    );
  }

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
    if (period === "live") return stats.orders.day;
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
          <div
            className="bg-white rounded-xl shadow-sm overflow-hidden divide-y divide-stone-100"
            style={{ border: "1px solid rgba(61,35,20,0.1)" }}
          >
            {orders.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm" style={{ color: "#3d2314", opacity: 0.4 }}>
                No orders yet.
              </div>
            ) : (
              orders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  expanded={expandedOrderId === order.id}
                  onToggle={() =>
                    setExpandedOrderId((prev) => (prev === order.id ? null : order.id))
                  }
                  adminKey={ADMIN_SECRET || key}
                  onUpdate={handleOrderUpdate}
                />
              ))
            )}
          </div>
        </section>

        {/* Abandoned Carts */}
        <section>
          <div className="flex items-center gap-3 mb-4">
            <h2 className="text-xs font-semibold uppercase tracking-widest" style={{ color: "#3d2314", opacity: 0.4 }}>
              Abandoned Carts
            </h2>
            {abandonedCarts.length > 0 && (
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-full"
                style={{ backgroundColor: "rgba(220,38,38,0.1)", color: "#dc2626" }}
              >
                {abandonedCarts.length}
              </span>
            )}
            <span className="text-xs ml-1" style={{ color: "#3d2314", opacity: 0.35 }}>
              (no activity for 30+ min, not purchased)
            </span>
          </div>
          <div
            className="bg-white rounded-xl shadow-sm overflow-hidden"
            style={{ border: "1px solid rgba(61,35,20,0.1)" }}
          >
            {abandonedCarts.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm" style={{ color: "#3d2314", opacity: 0.4 }}>
                No abandoned carts — great job! 🎉
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: "1px solid rgba(61,35,20,0.08)" }}>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "#3d2314", opacity: 0.4 }}>
                      Items
                    </th>
                    <th className="text-right px-6 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "#3d2314", opacity: 0.4 }}>
                      Cart Value
                    </th>
                    <th className="text-right px-6 py-3 text-xs font-semibold uppercase tracking-widest hidden sm:table-cell" style={{ color: "#3d2314", opacity: 0.4 }}>
                      Last Seen
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {abandonedCarts.map((cart, i) => {
                    const cartItems = Array.isArray(cart.items) ? cart.items : [];
                    const lastSeen = new Date(cart.updated_at).toLocaleString("en-AU", {
                      day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
                    });
                    const minutesAgo = Math.round((Date.now() - new Date(cart.updated_at).getTime()) / 60000);
                    const timeAgo = minutesAgo < 60
                      ? `${minutesAgo}m ago`
                      : minutesAgo < 1440
                      ? `${Math.round(minutesAgo / 60)}h ago`
                      : `${Math.round(minutesAgo / 1440)}d ago`;

                    return (
                      <tr
                        key={cart.id}
                        style={{
                          borderBottom: i < abandonedCarts.length - 1 ? "1px solid rgba(61,35,20,0.06)" : "none",
                          backgroundColor: i % 2 === 0 ? "white" : "rgba(250,248,245,0.6)",
                        }}
                      >
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-1.5">
                            {cartItems.map((item, j) => (
                              <span
                                key={j}
                                className="text-xs px-2.5 py-1 rounded-full"
                                style={{ backgroundColor: "rgba(201,168,108,0.15)", color: "#3d2314" }}
                              >
                                {item.quantity}× {item.name}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right font-semibold" style={{ color: "#c9a86c" }}>
                          {fmt(cart.total_cents / 100)}
                        </td>
                        <td className="px-6 py-4 text-right hidden sm:table-cell">
                          <div className="flex flex-col items-end gap-0.5">
                            <span className="text-xs font-medium" style={{ color: "#dc2626" }}>{timeAgo}</span>
                            <span className="text-xs" style={{ color: "#3d2314", opacity: 0.4 }}>{lastSeen}</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr style={{ borderTop: "1px solid rgba(61,35,20,0.08)", backgroundColor: "rgba(250,248,245,0.6)" }}>
                    <td className="px-6 py-3 text-xs font-semibold" style={{ color: "#3d2314", opacity: 0.5 }}>
                      {abandonedCarts.reduce((sum, c) => sum + c.item_count, 0)} items across {abandonedCarts.length} cart{abandonedCarts.length !== 1 ? "s" : ""}
                    </td>
                    <td className="px-6 py-3 text-right text-xs font-bold" style={{ color: "#dc2626" }}>
                      {fmt(abandonedCarts.reduce((sum, c) => sum + c.total_cents, 0) / 100)} lost
                    </td>
                    <td className="hidden sm:table-cell" />
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        </section>

        <p className="text-xs text-center pb-4" style={{ color: "#3d2314", opacity: 0.35 }}>
          Awadini Admin · {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
