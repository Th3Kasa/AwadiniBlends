# Order Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Shopify-style order fulfillment to the admin dashboard — expandable order cards with Pending/Fulfilled/Cancelled status, mandatory tracking number on fulfillment, automatic "Your order has shipped!" email to customer, and manual email resend buttons.

**Architecture:** DB columns for `status` and `tracking_number` are added via auto-migration in the existing stats route. Email logic is extracted from checkout into `lib/email.ts` so it can be shared with new admin resend/fulfillment endpoints. The admin page UI is rebuilt from flat cards to expandable accordion cards with a two-step fulfillment flow.

**Tech Stack:** Next.js 14 App Router, TypeScript, Neon Postgres (via `@neondatabase/serverless`), Brevo transactional email API, Tailwind CSS

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/lib/email.ts` | **Create** | All email HTML builders + Brevo send wrapper |
| `src/app/api/checkout/route.ts` | **Modify** | Import email helpers from `lib/email.ts`; remove inline builders |
| `src/app/api/admin/stats/route.ts` | **Modify** | Add two `ALTER TABLE` auto-migrations |
| `src/app/api/admin/orders/route.ts` | **Modify** | Add `status`, `tracking_number` to SELECT |
| `src/app/api/admin/orders/[id]/route.ts` | **Create** | PATCH: update status + tracking, auto-send shipped email |
| `src/app/api/admin/orders/[id]/resend/route.ts` | **Create** | POST: resend customer or David email |
| `src/app/admin/page.tsx` | **Modify** | Expandable order cards with fulfillment flow |

> **Already done:** `src/app/checkout/page.tsx` already has the local pickup notice — no changes needed.

---

## Task 1: Extract Email Helpers into `src/lib/email.ts`

**Files:**
- Create: `src/lib/email.ts`

This task extracts the two inline email builders from `checkout/route.ts` and adds a new `buildShippedEmail` function. The checkout route will be updated in Task 2.

- [ ] **Step 1: Create `src/lib/email.ts` with all three builders and the Brevo send helper**

```typescript
// src/lib/email.ts

export type ShippingSource = "auspost" | "bundle_free" | "calculated";

export interface OrderForEmail {
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  address_line1: string;
  address_line2?: string | null;
  city: string;
  state: string;
  postcode: string;
}

// ── Brevo send wrapper ─────────────────────────────────────────────────────────

export async function sendBrevoEmail({
  to,
  subject,
  html,
  bcc,
  replyTo,
  sender = { name: "Awadini Fragrance Blends", email: "contact.awadini@gmail.com" },
}: {
  to: { email: string; name: string }[];
  subject: string;
  html: string;
  bcc?: { email: string; name: string }[];
  replyTo?: { email: string; name: string };
  sender?: { name: string; email: string };
}): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  const brevoKey = process.env.BREVO_API_KEY;
  if (!brevoKey) return { ok: false, error: "BREVO_API_KEY not set" };

  const body: Record<string, unknown> = { sender, to, subject, htmlContent: html };
  if (bcc) body.bcc = bcc;
  if (replyTo) body.replyTo = replyTo;

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "api-key": brevoKey,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, error: errText };
  }

  const { messageId } = await res.json().catch(() => ({}));
  return { ok: true, messageId };
}

// ── Customer order confirmation ────────────────────────────────────────────────

export function buildCustomerEmail({
  customer,
  lineItems,
  shippingCost,
  shippingSource,
  shippingCents,
  serviceFeeCents,
  grandTotalCents,
  paymentId,
}: {
  customer: OrderForEmail;
  lineItems: { name: string; quantity: number; unitPrice: number }[];
  shippingCost: number;
  shippingSource: ShippingSource;
  shippingCents: number;
  serviceFeeCents: number;
  grandTotalCents: number;
  paymentId: string;
}): string {
  const itemRows = lineItems
    .map(
      (i) =>
        `<tr>
          <td style="padding:8px 12px;border-bottom:1px solid #2a2a2a;color:#f5f0e8;">${i.name}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #2a2a2a;color:#f5f0e8;text-align:center;">${i.quantity}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #2a2a2a;color:#c9a86c;text-align:right;">A$${(i.unitPrice * i.quantity).toFixed(2)}</td>
        </tr>`
    )
    .join("");

  const shippingLabel =
    shippingSource === "bundle_free"
      ? "Free — Bundle Discount 🎁"
      : shippingSource === "auspost"
      ? `A$${shippingCost.toFixed(2)} via Australia Post`
      : `A$${shippingCost.toFixed(2)}`;

  const serviceFee = serviceFeeCents / 100;
  const firstName = customer.customer_name.split(" ")[0];

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0d0d0d;font-family:ui-sans-serif,system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0d0d0d;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#141414;border-radius:12px;overflow:hidden;border:1px solid #2a2a2a;">
        <tr><td style="background:#1a1a1a;padding:32px;text-align:center;border-bottom:1px solid #2a2a2a;">
          <h1 style="margin:0;font-size:24px;letter-spacing:0.15em;color:#c9a86c;font-weight:300;">AWADINI</h1>
          <p style="margin:8px 0 0;color:#f5f0e8;opacity:0.5;font-size:12px;letter-spacing:0.1em;">FRAGRANCE BLENDS</p>
        </td></tr>
        <tr><td style="padding:32px;text-align:center;border-bottom:1px solid #2a2a2a;">
          <h2 style="margin:0 0 12px;font-size:20px;color:#f5f0e8;font-weight:400;">Order Confirmed ✓</h2>
          <p style="margin:0;color:#f5f0e8;opacity:0.6;font-size:14px;line-height:1.6;">
            Thank you, ${firstName}! Your order has been received and payment confirmed.<br>
            We'll dispatch your fragrances from Liverpool NSW shortly.
          </p>
        </td></tr>
        <tr><td style="padding:24px 32px;">
          <p style="margin:0 0 16px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#c9a86c;">Your Order</p>
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr style="background:#1a1a1a;">
              <th style="padding:8px 12px;text-align:left;font-size:11px;color:#f5f0e8;opacity:0.4;font-weight:400;letter-spacing:0.08em;">FRAGRANCE</th>
              <th style="padding:8px 12px;text-align:center;font-size:11px;color:#f5f0e8;opacity:0.4;font-weight:400;letter-spacing:0.08em;">QTY</th>
              <th style="padding:8px 12px;text-align:right;font-size:11px;color:#f5f0e8;opacity:0.4;font-weight:400;letter-spacing:0.08em;">PRICE</th>
            </tr>
            ${itemRows}
            <tr>
              <td colspan="2" style="padding:8px 12px;color:#f5f0e8;opacity:0.5;font-size:13px;">Shipping</td>
              <td style="padding:8px 12px;text-align:right;color:#f5f0e8;opacity:0.7;font-size:13px;">${shippingLabel}</td>
            </tr>
            <tr>
              <td colspan="2" style="padding:8px 12px;color:#f5f0e8;opacity:0.5;font-size:13px;">Service fee</td>
              <td style="padding:8px 12px;text-align:right;color:#f5f0e8;opacity:0.7;font-size:13px;">A$${serviceFee.toFixed(2)}</td>
            </tr>
            <tr style="background:#1a1a1a;">
              <td colspan="2" style="padding:12px;font-size:14px;color:#f5f0e8;font-weight:600;">Total</td>
              <td style="padding:12px;text-align:right;font-size:16px;color:#c9a86c;font-weight:600;">A$${(grandTotalCents / 100).toFixed(2)}</td>
            </tr>
          </table>
        </td></tr>
        <tr><td style="padding:0 32px 24px;">
          <p style="margin:0 0 10px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#c9a86c;">Delivering To</p>
          <p style="margin:0;font-size:14px;color:#f5f0e8;opacity:0.7;line-height:1.7;">
            ${customer.address_line1}${customer.address_line2 ? ", " + customer.address_line2 : ""}<br>
            ${customer.city} ${customer.state} ${customer.postcode}
          </p>
        </td></tr>
        <tr><td style="padding:0 32px 32px;">
          <p style="margin:0;font-size:11px;color:#f5f0e8;opacity:0.3;">Payment ref: ${paymentId}</p>
        </td></tr>
        <tr><td style="background:#1a1a1a;padding:24px 32px;text-align:center;border-top:1px solid #2a2a2a;">
          <p style="margin:0;font-size:12px;color:#f5f0e8;opacity:0.35;line-height:1.6;">
            Questions? Reply to this email and we'll get back to you.<br>
            © Awadini Fragrance Blends · Liverpool NSW 2170 · Australia
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ── Shipped email (AusPost) ────────────────────────────────────────────────────

export function buildShippedEmail({
  customer,
  lineItems,
  trackingNumber,
}: {
  customer: OrderForEmail;
  lineItems: { name: string; quantity: number; unitPrice: number }[];
  trackingNumber: string;
}): string {
  const firstName = customer.customer_name.split(" ")[0];
  const trackingUrl = `https://auspost.com.au/mypost/track/#/search?tracking=${encodeURIComponent(trackingNumber)}`;

  const itemPills = lineItems
    .map(
      (i) =>
        `<span style="display:inline-block;margin:3px;padding:5px 12px;background:#1f1f1f;border:1px solid #2a2a2a;border-radius:20px;color:#c9a86c;font-size:13px;">${i.quantity}× ${i.name}</span>`
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0d0d0d;font-family:ui-sans-serif,system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0d0d0d;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#141414;border-radius:12px;overflow:hidden;border:1px solid #2a2a2a;">
        <tr><td style="background:#1a1a1a;padding:32px;text-align:center;border-bottom:1px solid #2a2a2a;">
          <h1 style="margin:0;font-size:24px;letter-spacing:0.15em;color:#c9a86c;font-weight:300;">AWADINI</h1>
          <p style="margin:8px 0 0;color:#f5f0e8;opacity:0.5;font-size:12px;letter-spacing:0.1em;">FRAGRANCE BLENDS</p>
        </td></tr>
        <tr><td style="padding:32px;text-align:center;border-bottom:1px solid #2a2a2a;">
          <div style="font-size:40px;margin-bottom:12px;">🚚</div>
          <h2 style="margin:0 0 12px;font-size:20px;color:#f5f0e8;font-weight:400;">Your order is on its way!</h2>
          <p style="margin:0;color:#f5f0e8;opacity:0.6;font-size:14px;line-height:1.6;">
            Great news, ${firstName}! Your fragrances have been packed and are heading your way from Liverpool NSW.
          </p>
        </td></tr>
        <tr><td style="padding:32px;text-align:center;border-bottom:1px solid #2a2a2a;">
          <p style="margin:0 0 12px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#c9a86c;">Tracking Number</p>
          <div style="background:#1a1a1a;border:1px solid #2a2a2a;border-radius:8px;padding:16px 24px;display:inline-block;margin-bottom:20px;">
            <span style="font-size:20px;font-weight:700;color:#f5f0e8;letter-spacing:0.1em;">${trackingNumber}</span>
          </div>
          <br>
          <a href="${trackingUrl}"
             style="display:inline-block;background:#c9a86c;color:#0d0d0d;font-size:14px;font-weight:700;
                    padding:14px 32px;border-radius:8px;text-decoration:none;letter-spacing:0.05em;">
            Track Your Order →
          </a>
          <p style="margin:16px 0 0;font-size:12px;color:#f5f0e8;opacity:0.35;">
            Tracking may take up to 24 hours to activate after dispatch.
          </p>
        </td></tr>
        <tr><td style="padding:24px 32px;border-bottom:1px solid #2a2a2a;">
          <p style="margin:0 0 12px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#c9a86c;">Your Fragrances</p>
          <div>${itemPills}</div>
        </td></tr>
        <tr><td style="background:#1a1a1a;padding:24px 32px;text-align:center;border-top:1px solid #2a2a2a;">
          <p style="margin:0;font-size:12px;color:#f5f0e8;opacity:0.35;line-height:1.6;">
            Questions? Reply to this email and we'll get back to you.<br>
            © Awadini Fragrance Blends · Liverpool NSW 2170 · Australia
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ── Pickup ready email (Local Pickup) ─────────────────────────────────────────

export function buildPickupReadyEmail({
  customer,
  lineItems,
}: {
  customer: OrderForEmail;
  lineItems: { name: string; quantity: number; unitPrice: number }[];
}): string {
  const firstName = customer.customer_name.split(" ")[0];

  const itemPills = lineItems
    .map(
      (i) =>
        `<span style="display:inline-block;margin:3px;padding:5px 12px;background:#1f1f1f;border:1px solid #2a2a2a;border-radius:20px;color:#c9a86c;font-size:13px;">${i.quantity}× ${i.name}</span>`
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0d0d0d;font-family:ui-sans-serif,system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0d0d0d;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#141414;border-radius:12px;overflow:hidden;border:1px solid #2a2a2a;">
        <tr><td style="background:#1a1a1a;padding:32px;text-align:center;border-bottom:1px solid #2a2a2a;">
          <h1 style="margin:0;font-size:24px;letter-spacing:0.15em;color:#c9a86c;font-weight:300;">AWADINI</h1>
          <p style="margin:8px 0 0;color:#f5f0e8;opacity:0.5;font-size:12px;letter-spacing:0.1em;">FRAGRANCE BLENDS</p>
        </td></tr>
        <tr><td style="padding:32px;text-align:center;border-bottom:1px solid #2a2a2a;">
          <div style="font-size:40px;margin-bottom:12px;">📦</div>
          <h2 style="margin:0 0 12px;font-size:20px;color:#f5f0e8;font-weight:400;">Your order is ready for pickup!</h2>
          <p style="margin:0;color:#f5f0e8;opacity:0.6;font-size:14px;line-height:1.6;">
            Great news, ${firstName}! Your fragrances are packed and ready for collection.<br>
            DM us on Instagram or TikTok to arrange a pickup time in Liverpool NSW — it's free!
          </p>
        </td></tr>
        <tr><td style="padding:32px;text-align:center;border-bottom:1px solid #2a2a2a;">
          <a href="https://www.instagram.com/awadini.au" target="_blank"
             style="display:inline-block;background:#c9a86c;color:#0d0d0d;font-size:14px;font-weight:700;
                    padding:14px 28px;border-radius:8px;text-decoration:none;letter-spacing:0.05em;margin:0 6px;">
            Instagram →
          </a>
          <a href="https://www.tiktok.com/@awadini.au" target="_blank"
             style="display:inline-block;background:#1a1a1a;color:#c9a86c;border:1px solid #2a2a2a;font-size:14px;font-weight:700;
                    padding:14px 28px;border-radius:8px;text-decoration:none;letter-spacing:0.05em;margin:0 6px;">
            TikTok →
          </a>
        </td></tr>
        <tr><td style="padding:24px 32px;border-bottom:1px solid #2a2a2a;">
          <p style="margin:0 0 12px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#c9a86c;">Your Fragrances</p>
          <div>${itemPills}</div>
        </td></tr>
        <tr><td style="background:#1a1a1a;padding:24px 32px;text-align:center;border-top:1px solid #2a2a2a;">
          <p style="margin:0;font-size:12px;color:#f5f0e8;opacity:0.35;line-height:1.6;">
            Questions? Reply to this email and we'll get back to you.<br>
            © Awadini Fragrance Blends · Liverpool NSW 2170 · Australia
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ── David order notification ───────────────────────────────────────────────────

export function buildDavidEmail({
  customer,
  lineItems,
  subtotal,
  shippingCost,
  grandTotal,
  paymentId,
  shippingSource,
  shippingService,
  freeGiftName,
}: {
  customer: OrderForEmail;
  lineItems: { name: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  shippingCost: number;
  grandTotal: number;
  paymentId: string;
  shippingSource: ShippingSource;
  shippingService?: string;
  freeGiftName?: string;
}): string {
  const itemRows = lineItems
    .map(
      (i) => `
      <tr>
        <td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-size:15px;color:#111827;">${i.name}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-size:15px;color:#111827;text-align:center;">${i.quantity}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-size:15px;color:#111827;text-align:right;font-weight:600;">A$${(i.unitPrice * i.quantity).toFixed(2)}</td>
      </tr>`
    )
    .join("");

  const shippingLabel =
    shippingSource === "bundle_free"
      ? "FREE — Bundle Discount 🎁"
      : shippingSource === "auspost"
      ? `A$${shippingCost.toFixed(2)} via AusPost${shippingService ? ` (${shippingService})` : ""}`
      : `A$${shippingCost.toFixed(2)}`;

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:ui-sans-serif,system-ui,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 16px;">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:10px;overflow:hidden;border:1px solid #e5e7eb;">
      <tr><td style="background:#111827;padding:24px 32px;">
        <h1 style="margin:0;font-size:20px;color:#f9fafb;font-weight:600;">🧴 New Order Received</h1>
        <p style="margin:6px 0 0;font-size:13px;color:#9ca3af;">Awadini Fragrance Blends — Liverpool NSW 2170</p>
      </td></tr>
      <tr><td style="padding:24px 32px;border-bottom:1px solid #e5e7eb;">
        <p style="margin:0 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#6b7280;">Customer</p>
        <p style="margin:0;font-size:16px;font-weight:600;color:#111827;">${customer.customer_name}</p>
        <p style="margin:4px 0 0;font-size:14px;color:#374151;">
          <a href="mailto:${customer.customer_email}" style="color:#2563eb;">${customer.customer_email}</a> &nbsp;·&nbsp;
          <a href="tel:${customer.customer_phone}" style="color:#2563eb;">${customer.customer_phone}</a>
        </p>
      </td></tr>
      <tr><td style="padding:24px 32px 0;">
        <p style="margin:0 0 12px;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#6b7280;">Items to Prepare</p>
        <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:6px;overflow:hidden;">
          <tr style="background:#f9fafb;">
            <th style="padding:8px 14px;text-align:left;font-size:11px;color:#6b7280;font-weight:500;letter-spacing:0.06em;">FRAGRANCE</th>
            <th style="padding:8px 14px;text-align:center;font-size:11px;color:#6b7280;font-weight:500;letter-spacing:0.06em;">QTY</th>
            <th style="padding:8px 14px;text-align:right;font-size:11px;color:#6b7280;font-weight:500;letter-spacing:0.06em;">PRICE</th>
          </tr>
          ${itemRows}
          ${freeGiftName ? `
          <tr style="background:#fffbeb;">
            <td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-size:15px;color:#92400e;">🎁 ${freeGiftName} <span style="font-size:11px;color:#b45309;">(FREE SURPRISE GIFT — pack with order)</span></td>
            <td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-size:15px;text-align:center;color:#92400e;">1</td>
            <td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-size:15px;text-align:right;color:#92400e;font-weight:600;">FREE</td>
          </tr>` : ""}
          <tr style="background:#f9fafb;">
            <td colspan="2" style="padding:10px 14px;font-size:13px;color:#6b7280;">Shipping</td>
            <td style="padding:10px 14px;text-align:right;font-size:13px;color:#374151;">${shippingLabel}</td>
          </tr>
          <tr style="background:#111827;">
            <td colspan="2" style="padding:12px 14px;font-size:14px;color:#f9fafb;font-weight:600;">TOTAL CHARGED</td>
            <td style="padding:12px 14px;text-align:right;font-size:16px;color:#fbbf24;font-weight:700;">A$${grandTotal.toFixed(2)}</td>
          </tr>
        </table>
      </td></tr>
      <tr><td style="padding:24px 32px;border-bottom:1px solid #e5e7eb;">
        <p style="margin:0 0 8px;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#6b7280;">📦 Ship To</p>
        <p style="margin:0;font-size:14px;color:#111827;line-height:1.7;">
          ${customer.address_line1}${customer.address_line2 ? ", " + customer.address_line2 : ""}<br>
          ${customer.city} ${customer.state} ${customer.postcode}<br>
          <strong>Australia</strong>
        </p>
      </td></tr>
      <tr><td style="padding:20px 32px;text-align:center;">
        <p style="margin:0;font-size:12px;color:#9ca3af;">
          Payment ID: ${paymentId}<br>
          Subtotal A$${subtotal.toFixed(2)} — Dispatched from Liverpool NSW 2170
        </p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
```

- [ ] **Step 2: Verify the file compiles — run the TypeScript check**

```bash
cd "G:\Other computers\My PC\Documents\Claude\repos\AwadiniBlends"
npx tsc --noEmit
```

Expected: no errors referencing `src/lib/email.ts`

- [ ] **Step 3: Commit**

```bash
git add src/lib/email.ts
git commit -m "Add shared email helpers: buildCustomerEmail, buildShippedEmail, buildDavidEmail, sendBrevoEmail"
```

---

## Task 2: Update Checkout Route to Import from `lib/email.ts`

**Files:**
- Modify: `src/app/api/checkout/route.ts`

Remove the inline `buildOrderMessage` function and the inline customer email HTML block. Replace both with imports from `lib/email.ts`.

- [ ] **Step 1: Add imports at the top of `checkout/route.ts`**

Replace the existing import block top section — add after the existing imports:

```typescript
import {
  buildCustomerEmail,
  buildDavidEmail,
  sendBrevoEmail,
  type ShippingSource,
} from "@/lib/email";
```

- [ ] **Step 2: Replace the customer email block (Step 6 in the route)**

Find the block starting with `// 6. Send order confirmation email to customer via Brevo transactional` and replace the entire try/catch with:

```typescript
// 6. Send order confirmation email to customer via Brevo transactional
try {
  const html = buildCustomerEmail({
    customer: {
      customer_name: customer.name,
      customer_email: customer.email,
      customer_phone: customer.phone ?? "",
      address_line1: customer.addressLine1,
      address_line2: customer.addressLine2,
      city: customer.city,
      state: customer.state,
      postcode: customer.postcode,
    },
    lineItems,
    shippingCost,
    shippingSource,
    shippingCents,
    serviceFeeCents,
    grandTotalCents,
    paymentId: payment.id!,
  });
  const result = await sendBrevoEmail({
    to: [{ email: customer.email, name: customer.name }],
    subject: `Your Awadini Order is Confirmed — A$${(grandTotalCents / 100).toFixed(2)}`,
    html,
  });
  if (!result.ok) console.error("Brevo customer receipt FAILED:", result.error);
  else console.log("Brevo customer receipt sent. messageId:", result.messageId);
} catch (confirmErr) {
  console.error("Customer confirmation email failed (non-critical):", confirmErr);
}
```

- [ ] **Step 3: Replace the David notification block (Step 8 in the route)**

Find the block starting with `// 8. Notify David via Brevo` and replace the entire try/catch with:

```typescript
// 8. Notify David via Brevo
try {
  const html = buildDavidEmail({
    customer: {
      customer_name: customer.name,
      customer_email: customer.email,
      customer_phone: customer.phone ?? "",
      address_line1: customer.addressLine1,
      address_line2: customer.addressLine2,
      city: customer.city,
      state: customer.state,
      postcode: customer.postcode,
    },
    lineItems,
    subtotal: totalCents / 100,
    shippingCost,
    grandTotal: grandTotalCents / 100,
    paymentId: payment.id!,
    shippingSource,
    shippingService,
    freeGiftName: freeGift?.name,
  });
  const result = await sendBrevoEmail({
    sender: { name: "Awadini Orders", email: "contact.awadini@gmail.com" },
    to: [{ email: "contact.awadini@gmail.com", name: "Awadini Orders" }],
    bcc: [{ email: "awaddavid65@gmail.com", name: "David" }],
    replyTo: { email: customer.email, name: customer.name },
    subject: `🧴 New Order — ${customer.name} — A$${(grandTotalCents / 100).toFixed(2)}`,
    html,
  });
  if (!result.ok) console.error("Brevo David notification FAILED:", result.error);
  else console.log("Brevo David notification sent. messageId:", result.messageId);
} catch (emailErr) {
  console.error("Order notification email failed:", emailErr);
}
```

- [ ] **Step 4: Delete the `buildOrderMessage` function at the bottom of `checkout/route.ts`**

Remove the entire `function buildOrderMessage(...)` declaration — it's now in `lib/email.ts`.

- [ ] **Step 5: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: no errors

- [ ] **Step 6: Commit**

```bash
git add src/app/api/checkout/route.ts
git commit -m "Refactor checkout route: use shared email helpers from lib/email.ts"
```

---

## Task 3: Add DB Migrations for `status` and `tracking_number`

**Files:**
- Modify: `src/app/api/admin/stats/route.ts`

- [ ] **Step 1: Add the two ALTER TABLE statements to the existing auto-migration block**

In `src/app/api/admin/stats/route.ts`, find the block with `CREATE TABLE IF NOT EXISTS orders` and add two lines directly after it:

```typescript
await sql`
  ALTER TABLE orders ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending'
`;
await sql`
  ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_number TEXT
`;
```

- [ ] **Step 2: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add src/app/api/admin/stats/route.ts
git commit -m "Add status and tracking_number columns to orders via auto-migration"
```

---

## Task 4: Update Orders GET Route to Return New Columns

**Files:**
- Modify: `src/app/api/admin/orders/route.ts`

- [ ] **Step 1: Add `status` and `tracking_number` to the SELECT**

Replace the existing SELECT in `src/app/api/admin/orders/route.ts`:

```typescript
const rows = await sql`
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
`;
```

- [ ] **Step 2: Commit**

```bash
git add src/app/api/admin/orders/route.ts
git commit -m "Return status and tracking_number in admin orders GET"
```

---

## Task 5: Create PATCH `/api/admin/orders/[id]`

**Files:**
- Create: `src/app/api/admin/orders/[id]/route.ts`

This endpoint updates status + tracking number and auto-sends the shipped email when status becomes `fulfilled`.

- [ ] **Step 1: Create the file**

```typescript
// src/app/api/admin/orders/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { buildShippedEmail, buildPickupReadyEmail, sendBrevoEmail } from "@/lib/email";

const VALID_STATUSES = ["pending", "fulfilled", "cancelled"] as const;
type Status = typeof VALID_STATUSES[number];

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (request.headers.get("x-admin-secret") !== process.env.ADMIN_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = parseInt(params.id, 10);
  if (isNaN(id)) {
    return NextResponse.json({ error: "Invalid order id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { status, tracking_number, fulfillment_type } = body as {
    status?: string;
    tracking_number?: string;
    fulfillment_type?: string;
  };

  if (!status || !VALID_STATUSES.includes(status as Status)) {
    return NextResponse.json(
      { error: `status must be one of: ${VALID_STATUSES.join(", ")}` },
      { status: 422 }
    );
  }

  if (status === "fulfilled") {
    if (!fulfillment_type || !["auspost", "pickup"].includes(fulfillment_type)) {
      return NextResponse.json(
        { error: "fulfillment_type must be 'auspost' or 'pickup'" },
        { status: 422 }
      );
    }
    if (fulfillment_type === "auspost" && (!tracking_number || !tracking_number.trim())) {
      return NextResponse.json(
        { error: "A tracking number is required for AusPost fulfillment." },
        { status: 422 }
      );
    }
  }

  // Fetch order before updating (need customer details for email)
  const rows = await sql`
    SELECT
      id, customer_name, customer_email, customer_phone,
      address_line1, address_line2, city, state, postcode,
      items, subtotal_cents, shipping_cents, fee_cents, total_cents,
      payment_id
    FROM orders WHERE id = ${id}
  `;

  if (rows.length === 0) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const order = rows[0];

  // Update the order
  await sql`
    UPDATE orders
    SET
      status = ${status},
      tracking_number = ${status === "fulfilled" ? tracking_number!.trim() : order.tracking_number ?? null}
    WHERE id = ${id}
  `;

  // Auto-send fulfillment email
  if (status === "fulfilled") {
    try {
      const lineItems: { name: string; quantity: number; unitPrice: number }[] =
        Array.isArray(order.items) ? order.items : JSON.parse(order.items as string);

      const customerInfo = {
        customer_name: order.customer_name as string,
        customer_email: order.customer_email as string,
        customer_phone: (order.customer_phone as string) ?? "",
        address_line1: order.address_line1 as string,
        address_line2: order.address_line2 as string | null,
        city: order.city as string,
        state: order.state as string,
        postcode: order.postcode as string,
      };

      let html: string;
      let subject: string;

      if (fulfillment_type === "auspost" && tracking_number) {
        html = buildShippedEmail({ customer: customerInfo, lineItems, trackingNumber: tracking_number.trim() });
        subject = "Your Awadini order is on its way! 🚚";
      } else {
        html = buildPickupReadyEmail({ customer: customerInfo, lineItems });
        subject = "Your Awadini order is ready for collection! 📦";
      }

      const result = await sendBrevoEmail({
        to: [{ email: customerInfo.customer_email, name: customerInfo.customer_name }],
        subject,
        html,
      });

      if (!result.ok) console.error("Fulfillment email FAILED:", result.error);
      else console.log("Fulfillment email sent. messageId:", result.messageId);
    } catch (emailErr) {
      console.error("Fulfillment email error (non-critical):", emailErr);
    }
  }

  return NextResponse.json({ success: true });
}
```

- [ ] **Step 2: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add src/app/api/admin/orders/[id]/route.ts
git commit -m "Add PATCH /api/admin/orders/[id]: status update + auto shipped email"
```

---

## Task 6: Create POST `/api/admin/orders/[id]/resend`

**Files:**
- Create: `src/app/api/admin/orders/[id]/resend/route.ts`

- [ ] **Step 1: Create the file**

```typescript
// src/app/api/admin/orders/[id]/resend/route.ts
import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import {
  buildCustomerEmail,
  buildDavidEmail,
  sendBrevoEmail,
  type ShippingSource,
} from "@/lib/email";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (request.headers.get("x-admin-secret") !== process.env.ADMIN_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = parseInt(params.id, 10);
  if (isNaN(id)) {
    return NextResponse.json({ error: "Invalid order id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { target } = body as { target?: string };
  if (!target || !["customer", "david", "both"].includes(target)) {
    return NextResponse.json(
      { error: "target must be 'customer', 'david', or 'both'" },
      { status: 422 }
    );
  }

  const rows = await sql`
    SELECT
      customer_name, customer_email, customer_phone,
      address_line1, address_line2, city, state, postcode,
      items, subtotal_cents, shipping_cents, fee_cents, total_cents,
      payment_id, payment_method
    FROM orders WHERE id = ${id}
  `;

  if (rows.length === 0) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const order = rows[0];
  const lineItems: { name: string; quantity: number; unitPrice: number }[] =
    Array.isArray(order.items) ? order.items : JSON.parse(order.items as string);

  const shippingCost = (order.shipping_cents as number) / 100;
  // Reconstruct shippingSource from shipping_cents
  const shippingSource: ShippingSource =
    (order.shipping_cents as number) === 0 ? "bundle_free" : "auspost";

  const customerInfo = {
    customer_name: order.customer_name as string,
    customer_email: order.customer_email as string,
    customer_phone: order.customer_phone as string ?? "",
    address_line1: order.address_line1 as string,
    address_line2: order.address_line2 as string | null,
    city: order.city as string,
    state: order.state as string,
    postcode: order.postcode as string,
  };

  const sent: string[] = [];
  const errors: string[] = [];

  if (target === "customer" || target === "both") {
    try {
      const html = buildCustomerEmail({
        customer: customerInfo,
        lineItems,
        shippingCost,
        shippingSource,
        shippingCents: order.shipping_cents as number,
        serviceFeeCents: order.fee_cents as number,
        grandTotalCents: order.total_cents as number,
        paymentId: order.payment_id as string,
      });
      const result = await sendBrevoEmail({
        to: [{ email: customerInfo.customer_email, name: customerInfo.customer_name }],
        subject: `Your Awadini Order is Confirmed — A$${((order.total_cents as number) / 100).toFixed(2)}`,
        html,
      });
      if (result.ok) sent.push("customer");
      else errors.push(`customer: ${result.error}`);
    } catch (e) {
      errors.push(`customer: ${e}`);
    }
  }

  if (target === "david" || target === "both") {
    try {
      const html = buildDavidEmail({
        customer: customerInfo,
        lineItems,
        subtotal: (order.subtotal_cents as number) / 100,
        shippingCost,
        grandTotal: (order.total_cents as number) / 100,
        paymentId: order.payment_id as string,
        shippingSource,
      });
      const result = await sendBrevoEmail({
        sender: { name: "Awadini Orders", email: "contact.awadini@gmail.com" },
        to: [{ email: "contact.awadini@gmail.com", name: "Awadini Orders" }],
        bcc: [{ email: "awaddavid65@gmail.com", name: "David" }],
        replyTo: { email: customerInfo.customer_email, name: customerInfo.customer_name },
        subject: `🧴 Order Resent — ${customerInfo.customer_name} — A$${((order.total_cents as number) / 100).toFixed(2)}`,
        html,
      });
      if (result.ok) sent.push("david");
      else errors.push(`david: ${result.error}`);
    } catch (e) {
      errors.push(`david: ${e}`);
    }
  }

  return NextResponse.json({ sent, errors });
}
```

- [ ] **Step 2: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add src/app/api/admin/orders/[id]/resend/route.ts
git commit -m "Add POST /api/admin/orders/[id]/resend: resend customer or David emails"
```

---

## Task 7: Admin Page — Expandable Order Cards UI

**Files:**
- Modify: `src/app/admin/page.tsx`

This is the largest task. Replace the flat order list with accordion cards that include status badges, the two-step fulfillment flow, and resend buttons.

- [ ] **Step 1: Update the `Order` type at the top of `admin/page.tsx`**

Replace the existing `Order` type:

```typescript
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
  status: "pending" | "fulfilled" | "cancelled";
  tracking_number?: string;
  created_at: string;
};
```

- [ ] **Step 2: Add order management state variables after the existing `orders` state**

After `const [orders, setOrders] = useState<Order[]>([]);` add:

```typescript
const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
const [trackingInputs, setTrackingInputs] = useState<Record<number, string>>({});
const [fulfillStep, setFulfillStep] = useState<Record<number, "idle" | "choosing" | "auspost" | "pickup" | "sending" | "done">>({});
const [resendState, setResendState] = useState<Record<string, "idle" | "sending" | "done" | "error">>({});
const [orderErrors, setOrderErrors] = useState<Record<number, string>>({});
const adminKey = typeof window !== "undefined" ? sessionStorage.getItem("aw_admin_key") ?? "" : "";
```

- [ ] **Step 3: Add the `updateOrderStatus` helper function inside the component (before the return)**

```typescript
async function updateOrderStatus(
  orderId: number,
  status: "pending" | "fulfilled" | "cancelled",
  opts?: { fulfillment_type?: "auspost" | "pickup"; tracking_number?: string }
) {
  const saved = sessionStorage.getItem("aw_admin_key") ?? "";
  const res = await fetch(`/api/admin/orders/${orderId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "x-admin-secret": saved },
    body: JSON.stringify({ status, ...opts }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? "Failed to update order");
  }
}

async function resendEmail(orderId: number, target: "customer" | "david") {
  const saved = sessionStorage.getItem("aw_admin_key") ?? "";
  const res = await fetch(`/api/admin/orders/${orderId}/resend`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-secret": saved },
    body: JSON.stringify({ target }),
  });
  if (!res.ok) throw new Error("Resend failed");
}
```

- [ ] **Step 4: Replace the Recent Orders section JSX with the expandable card list**

Find the `{/* Recent Orders */}` section and replace it entirely with:

```tsx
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
      <div>
        {orders.map((order) => {
          const isExpanded = expandedOrderId === order.id;
          const fStep = fulfillStep[order.id] ?? "idle";
          const trackingVal = trackingInputs[order.id] ?? "";
          const orderErr = orderErrors[order.id];

          const statusBadge = {
            pending:   { label: "⏳ Pending",   bg: "#fef3c7", color: "#92400e" },
            fulfilled: { label: "✓ Fulfilled",  bg: "#d1fae5", color: "#065f46" },
            cancelled: { label: "✕ Cancelled",  bg: "#fee2e2", color: "#991b1b" },
          }[order.status];

          return (
            <div key={order.id} style={{ borderBottom: "1px solid rgba(61,35,20,0.08)" }}>
              {/* Collapsed header — always visible */}
              <div
                onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                className="flex items-center justify-between px-6 py-4 cursor-pointer hover:bg-stone-50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="shrink-0 text-xs font-semibold px-3 py-1 rounded-full"
                    style={{ background: statusBadge.bg, color: statusBadge.color }}>
                    {statusBadge.label}
                  </span>
                  <span className="font-semibold text-sm truncate" style={{ color: "#3d2314" }}>
                    {order.customer_name}
                  </span>
                  <span className="text-xs hidden sm:inline" style={{ color: "#3d2314", opacity: 0.45 }}>
                    {order.items?.length ?? 0} item{(order.items?.length ?? 0) !== 1 ? "s" : ""} · A${(order.total_cents / 100).toFixed(2)} · {order.payment_method}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs hidden md:inline" style={{ color: "#3d2314", opacity: 0.35 }}>
                    {new Date(order.created_at).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                  <span style={{ color: "#c9a86c", fontSize: 16 }}>{isExpanded ? "▾" : "›"}</span>
                </div>
              </div>

              {/* Expanded body */}
              {isExpanded && (
                <div style={{ borderTop: "1px solid rgba(61,35,20,0.06)", background: "#fffdf9" }}>
                  <div className="px-6 py-5 flex flex-col gap-5">

                    {/* Customer + Address grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#3d2314", opacity: 0.4 }}>Customer</p>
                        <p className="font-semibold text-sm" style={{ color: "#3d2314" }}>{order.customer_name}</p>
                        <a href={`mailto:${order.customer_email}`} className="text-xs block mt-0.5 text-blue-600 hover:underline">{order.customer_email}</a>
                        <a href={`tel:${order.customer_phone}`} className="text-xs block mt-0.5 text-blue-600 hover:underline">{order.customer_phone}</a>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#3d2314", opacity: 0.4 }}>Ship To</p>
                        <p className="text-sm leading-relaxed" style={{ color: "#3d2314", opacity: 0.7 }}>
                          {order.address_line1}{order.address_line2 ? `, ${order.address_line2}` : ""}<br />
                          {order.city} {order.state} {order.postcode}<br />
                          <strong>Australia</strong>
                        </p>
                      </div>
                    </div>

                    {/* Items */}
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#3d2314", opacity: 0.4 }}>Items to Prepare</p>
                      <div className="flex flex-wrap gap-2">
                        {order.items?.map((item, i) => (
                          <span key={i} className="text-xs px-3 py-1.5 rounded-full" style={{ background: "rgba(201,168,108,0.15)", color: "#3d2314" }}>
                            {item.quantity}× {item.name}
                          </span>
                        ))}
                        {order.shipping_cents === 0 && (
                          <span className="text-xs px-3 py-1.5 rounded-full" style={{ background: "rgba(61,35,20,0.06)", color: "#3d2314", opacity: 0.6 }}>
                            Free shipping
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Financials */}
                    <div className="flex flex-wrap gap-6 text-sm rounded-lg px-4 py-3" style={{ background: "rgba(61,35,20,0.04)" }}>
                      <div><span style={{ color: "#3d2314", opacity: 0.5 }}>Subtotal</span> <strong style={{ color: "#3d2314", marginLeft: 6 }}>A${(order.subtotal_cents / 100).toFixed(2)}</strong></div>
                      <div><span style={{ color: "#3d2314", opacity: 0.5 }}>Shipping</span> <strong style={{ color: "#3d2314", marginLeft: 6 }}>{order.shipping_cents === 0 ? "Free" : `A${(order.shipping_cents / 100).toFixed(2)}`}</strong></div>
                      <div><span style={{ color: "#3d2314", opacity: 0.5 }}>Fee</span> <strong style={{ color: "#3d2314", marginLeft: 6 }}>A${(order.fee_cents / 100).toFixed(2)}</strong></div>
                      <div><span style={{ color: "#3d2314", opacity: 0.5 }}>Total</span> <strong style={{ color: "#c9a86c", marginLeft: 6, fontSize: 15 }}>A${(order.total_cents / 100).toFixed(2)}</strong></div>
                    </div>

                    {/* Tracking number (if fulfilled) */}
                    {order.tracking_number && (
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: "#3d2314", opacity: 0.4 }}>Tracking</p>
                        <a
                          href={`https://auspost.com.au/mypost/track/#/search?tracking=${encodeURIComponent(order.tracking_number)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-mono text-blue-600 hover:underline"
                        >
                          {order.tracking_number} →
                        </a>
                      </div>
                    )}

                    {/* Error message */}
                    {orderErr && (
                      <p className="text-xs text-red-600 font-medium">{orderErr}</p>
                    )}

                    {/* Action buttons */}
                    <div className="flex flex-wrap gap-2 items-start">
                      {/* Mark Fulfilled — multi-step flow */}
                      {order.status !== "fulfilled" && (
                        <>
                          {fStep === "idle" && (
                            <button
                              onClick={() => setFulfillStep(s => ({ ...s, [order.id]: "choosing" }))}
                              className="text-xs font-semibold px-4 py-2 rounded-lg transition"
                              style={{ background: "#3d2314", color: "white", border: "none" }}
                            >
                              ✓ Mark Fulfilled
                            </button>
                          )}

                          {fStep === "choosing" && (
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs" style={{ color: "#3d2314", opacity: 0.6 }}>How is this being fulfilled?</span>
                              <button
                                onClick={() => setFulfillStep(s => ({ ...s, [order.id]: "auspost" }))}
                                className="text-xs font-semibold px-4 py-2 rounded-lg"
                                style={{ background: "#3d2314", color: "white", border: "none" }}
                              >
                                🚚 Shipped via AusPost
                              </button>
                              <button
                                onClick={() => setFulfillStep(s => ({ ...s, [order.id]: "pickup" }))}
                                className="text-xs font-semibold px-4 py-2 rounded-lg"
                                style={{ background: "white", color: "#3d2314", border: "1px solid rgba(61,35,20,0.2)" }}
                              >
                                🤝 Local Pickup
                              </button>
                              <button
                                onClick={() => setFulfillStep(s => ({ ...s, [order.id]: "idle" }))}
                                className="text-xs px-3 py-2 rounded-lg"
                                style={{ color: "#3d2314", opacity: 0.5 }}
                              >
                                ✕
                              </button>
                            </div>
                          )}

                          {(fStep === "auspost" || (fStep === "sending" && trackingVal)) && (
                            <div className="flex items-center gap-2 flex-wrap">
                              <input
                                type="text"
                                placeholder="AusPost tracking number"
                                value={trackingVal}
                                onChange={e => setTrackingInputs(t => ({ ...t, [order.id]: e.target.value }))}
                                className="text-xs px-3 py-2 rounded-lg outline-none"
                                style={{ border: "1px solid rgba(61,35,20,0.25)", background: "white", color: "#3d2314", width: 220 }}
                                autoFocus
                              />
                              <button
                                disabled={!trackingVal.trim() || fStep === "sending"}
                                onClick={async () => {
                                  setOrderErrors(e => { const n = { ...e }; delete n[order.id]; return n; });
                                  setFulfillStep(s => ({ ...s, [order.id]: "sending" }));
                                  try {
                                    await updateOrderStatus(order.id, "fulfilled", { fulfillment_type: "auspost", tracking_number: trackingVal.trim() });
                                    setOrders(prev => prev.map(o =>
                                      o.id === order.id ? { ...o, status: "fulfilled", tracking_number: trackingVal.trim() } : o
                                    ));
                                    setFulfillStep(s => ({ ...s, [order.id]: "done" }));
                                    setTimeout(() => setFulfillStep(s => ({ ...s, [order.id]: "idle" })), 3000);
                                  } catch (err: unknown) {
                                    setFulfillStep(s => ({ ...s, [order.id]: "auspost" }));
                                    setOrderErrors(e => ({ ...e, [order.id]: err instanceof Error ? err.message : "Update failed" }));
                                  }
                                }}
                                className="text-xs font-semibold px-4 py-2 rounded-lg transition disabled:opacity-40"
                                style={{ background: "#3d2314", color: "white", border: "none" }}
                              >
                                {fStep === "sending" ? "Sending…" : "Confirm & Send"}
                              </button>
                              <button
                                onClick={() => setFulfillStep(s => ({ ...s, [order.id]: "choosing" }))}
                                className="text-xs px-3 py-2 rounded-lg"
                                style={{ border: "1px solid rgba(61,35,20,0.2)", color: "#3d2314", background: "white" }}
                              >
                                ← Back
                              </button>
                            </div>
                          )}

                          {(fStep === "pickup" || (fStep === "sending" && !trackingVal)) && (
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs" style={{ color: "#3d2314", opacity: 0.6 }}>Customer will be notified to DM for pickup.</span>
                              <button
                                disabled={fStep === "sending"}
                                onClick={async () => {
                                  setOrderErrors(e => { const n = { ...e }; delete n[order.id]; return n; });
                                  setFulfillStep(s => ({ ...s, [order.id]: "sending" }));
                                  try {
                                    await updateOrderStatus(order.id, "fulfilled", { fulfillment_type: "pickup" });
                                    setOrders(prev => prev.map(o =>
                                      o.id === order.id ? { ...o, status: "fulfilled" } : o
                                    ));
                                    setFulfillStep(s => ({ ...s, [order.id]: "done" }));
                                    setTimeout(() => setFulfillStep(s => ({ ...s, [order.id]: "idle" })), 3000);
                                  } catch (err: unknown) {
                                    setFulfillStep(s => ({ ...s, [order.id]: "pickup" }));
                                    setOrderErrors(e => ({ ...e, [order.id]: err instanceof Error ? err.message : "Update failed" }));
                                  }
                                }}
                                className="text-xs font-semibold px-4 py-2 rounded-lg transition disabled:opacity-40"
                                style={{ background: "#3d2314", color: "white", border: "none" }}
                              >
                                {fStep === "sending" ? "Sending…" : "✅ Confirm & Notify Customer"}
                              </button>
                              <button
                                onClick={() => setFulfillStep(s => ({ ...s, [order.id]: "choosing" }))}
                                className="text-xs px-3 py-2 rounded-lg"
                                style={{ border: "1px solid rgba(61,35,20,0.2)", color: "#3d2314", background: "white" }}
                              >
                                ← Back
                              </button>
                            </div>
                          )}

                          {fStep === "done" && (
                            <span className="text-xs font-semibold text-green-700 bg-green-50 px-4 py-2 rounded-lg">
                              {trackingVal ? "📦 Shipped email sent ✓" : "✅ Pickup email sent ✓"}
                            </span>
                          )}
                        </>
                      )}

                      {/* Cancel Order */}
                      {order.status !== "cancelled" && (
                        <button
                          onClick={async () => {
                            if (!confirm("Cancel this order?")) return;
                            try {
                              await updateOrderStatus(order.id, "cancelled");
                              setOrders(prev => prev.map(o => o.id === order.id ? { ...o, status: "cancelled" } : o));
                            } catch (err: unknown) {
                              setOrderErrors(e => ({ ...e, [order.id]: err instanceof Error ? err.message : "Update failed" }));
                            }
                          }}
                          className="text-xs font-semibold px-4 py-2 rounded-lg transition"
                          style={{ background: "#fee2e2", color: "#991b1b", border: "1px solid #fecaca" }}
                        >
                          ✕ Cancel Order
                        </button>
                      )}

                      {/* Divider */}
                      <div style={{ width: 1, height: 32, background: "rgba(61,35,20,0.12)", alignSelf: "center" }} />

                      {/* Resend to Customer */}
                      {(["customer", "david"] as const).map(target => {
                        const key = `${order.id}-${target}`;
                        const rState = resendState[key] ?? "idle";
                        return (
                          <button
                            key={target}
                            disabled={rState === "sending"}
                            onClick={async () => {
                              setResendState(s => ({ ...s, [key]: "sending" }));
                              try {
                                await resendEmail(order.id, target);
                                setResendState(s => ({ ...s, [key]: "done" }));
                                setTimeout(() => setResendState(s => ({ ...s, [key]: "idle" })), 2000);
                              } catch {
                                setResendState(s => ({ ...s, [key]: "error" }));
                                setTimeout(() => setResendState(s => ({ ...s, [key]: "idle" })), 2000);
                              }
                            }}
                            className="text-xs px-4 py-2 rounded-lg transition disabled:opacity-40"
                            style={{ background: "white", color: "#3d2314", border: "1px solid rgba(61,35,20,0.2)" }}
                          >
                            {rState === "idle" && `↩ Resend to ${target === "customer" ? "Customer" : "David"}`}
                            {rState === "sending" && "Sending…"}
                            {rState === "done" && "Sent ✓"}
                            {rState === "error" && "Failed ✗"}
                          </button>
                        );
                      })}
                    </div>

                    {/* Payment ref */}
                    <p className="text-xs" style={{ color: "#3d2314", opacity: 0.3 }}>
                      Ref: {order.payment_id} · {new Date(order.created_at).toLocaleString("en-AU", { dateStyle: "long", timeStyle: "short" })}
                    </p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    )}
  </div>
</section>
```

- [ ] **Step 5: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: no errors. Fix any type mismatches before continuing.

- [ ] **Step 6: Commit**

```bash
git add src/app/admin/page.tsx
git commit -m "Admin: expandable order cards with fulfillment, tracking number, and email resend"
```

---

## Task 8: Deploy and Smoke Test

- [ ] **Step 1: Push to production**

```bash
git push
```

Wait for Vercel build to complete (check Vercel dashboard or wait ~2 minutes).

- [ ] **Step 2: Trigger the DB migration**

Visit `/api/admin/stats` with the `x-admin-secret` header — or simply open the admin dashboard and log in. The auto-migration runs on every stats fetch. Confirm by checking that no 500 errors appear.

- [ ] **Step 3: Verify the orders panel**

- Open `/admin`, log in
- Scroll to Recent Orders — confirm orders show with ⏳ Pending badge
- Click an order to expand — confirm customer info, address, items, financials all appear
- Click "Mark Fulfilled" — confirm tracking number input appears
- Click "Confirm & Send" without typing — confirm button stays disabled
- Type a test tracking number (e.g. `TEST123456789`) — confirm button enables
- Click "Confirm & Send" — confirm badge flips to ✓ Fulfilled and "📦 Shipped email sent ✓" appears
- Check Brevo Transactional → Logs — confirm the shipped email appears

- [ ] **Step 4: Verify the shipped email content**

Open the shipped email in the customer's inbox (or check Brevo preview):
- Subject: "Your Awadini order is on its way! 🚚"
- Tracking number displayed prominently
- "Track Your Order →" button links to `https://auspost.com.au/mypost/track/#/search?tracking=TEST123456789`

- [ ] **Step 5: Verify resend buttons**

- Click "↩ Resend to Customer" — confirm "Sent ✓" flash appears
- Click "↩ Resend to David" — confirm "Sent ✓" flash appears
- Check Brevo logs — confirm two additional emails sent

- [ ] **Step 6: Verify Cancel Order**

- Expand a pending order, click "✕ Cancel Order", confirm dialog, confirm badge flips to ✕ Cancelled

- [ ] **Step 7: Final check — existing checkout flow unchanged**

Place a test order (use Square sandbox or PayPal sandbox) and confirm:
- Order confirmation email still arrives to customer
- David notification still arrives
- New order appears in admin with ⏳ Pending status
