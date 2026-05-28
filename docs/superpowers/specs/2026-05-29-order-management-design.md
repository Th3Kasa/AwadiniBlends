# Order Management — Admin Dashboard + Checkout Improvements

**Date:** 2026-05-29  
**Status:** Approved

---

## Overview

Three related improvements:
1. Shopify-style order fulfillment management in `/admin` — expandable cards with status controls, tracking number entry, and email resend
2. Manual tracking number stored per order and included in the customer confirmation email
3. Local pickup option on the checkout page with Instagram/TikTok contact prompt

---

## 1. Order Statuses

Three statuses stored as a `TEXT` column on the `orders` table:

| Value | Badge | Meaning |
|-------|-------|---------|
| `pending` | ⏳ Pending (amber) | Order received, not yet packed |
| `fulfilled` | ✓ Fulfilled (green) | Packed and posted — tracking number required |
| `cancelled` | ✕ Cancelled (red) | Order voided |

Default on insert: `pending`. Any status can transition to any other.

---

## 2. Database

Two new columns added via the existing auto-migration pattern in `/api/admin/stats`:

```sql
ALTER TABLE orders ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_number TEXT;
```

`tracking_number` is nullable — only set when David marks an order fulfilled.

---

## 3. API Endpoints

### PATCH `/api/admin/orders/[id]`

Updates status and optionally sets a tracking number.

- Auth: `x-admin-secret` header required
- Body: `{ "status": "pending" | "fulfilled" | "cancelled", "tracking_number"?: string }`
- When `status` is `"fulfilled"`, `tracking_number` must be provided (non-empty string) — returns 422 if missing
- Response: `{ success: true }` or error

### POST `/api/admin/orders/[id]/resend`

Re-sends one or both confirmation emails for a given order.

- Auth: `x-admin-secret` header required
- Body: `{ "target": "customer" | "david" | "both" }`
- Fetches full order row from DB by `id` (includes `tracking_number`)
- Uses shared helpers from `lib/email.ts`
- Response: `{ sent: ["customer", "david"] }` or partial success with errors logged

---

## 4. Shared Email Helpers

Extract email logic from `src/app/api/checkout/route.ts` into `src/lib/email.ts`:

- `buildCustomerEmail(order, grandTotalCents, shippingCost, shippingSource, serviceFeeCents, trackingNumber?)` — returns HTML string. When `trackingNumber` is present, renders a tracking section with a clickable AusPost link: `https://auspost.com.au/mypost/track/#/search?tracking={trackingNumber}`
- `buildDavidEmail(order, items, subtotal, shipping, grandTotal, paymentId, shippingSource, shippingService, freeGiftName)` — returns HTML string (no tracking number — David already has it)
- `sendBrevoEmail(to, subject, html, bcc?, replyTo?)` — shared Brevo fetch wrapper

Checkout route imports from `lib/email.ts` after extraction. No behaviour change to the checkout flow.

---

## 5. Admin UI — Expandable Order Cards

### Data

`/api/admin/orders` adds `status` and `tracking_number` to the SELECT.

### Collapsed state (default for all orders)

- Status badge (coloured pill)
- Customer name
- Item count · Total · Payment method
- Date/time
- Chevron `›`

### Expanded state (click to toggle, one open at a time)

- Two-column grid: Customer info (name, email, phone) | Ship To (address)
- Items to prepare — scent pills + free gift pill if applicable
- Financial summary bar: Subtotal · Shipping · Fee · **Total**
- If `tracking_number` is set: display it as a clickable AusPost tracking link
- Action buttons:
  - `✓ Mark Fulfilled` — opens an inline input for the tracking number, then confirms. Calls PATCH with both `status` and `tracking_number`. Disabled if no tracking number entered.
  - `✕ Cancel Order` — red tint, calls PATCH with `status: "cancelled"`
  - Divider
  - `↩ Resend to Customer` — calls POST resend with `target: "customer"`
  - `↩ Resend to David` — calls POST resend with `target: "david"`
- Payment ref + timestamp in muted text

### State management

- `expandedOrderId: number | null` — one open at a time
- `trackingInputs: Record<number, string>` — tracks typed tracking number per order
- `fulfillStep: Record<number, "idle" | "entering">` — controls whether tracking input is visible
- Optimistic UI: update status badge immediately, revert on API error
- Resend buttons show "Sent ✓" for 2 seconds then revert

---

## 6. Checkout — Local Pickup Option

Add a local pickup notice to the checkout shipping section. This is informational only — no new form field or payment logic change.

**Placement:** Below the shipping address form, above the payment section.

**Content:**
> Prefer local pickup? DM us on [Instagram](https://instagram.com/awadinifragrance) or [TikTok](https://tiktok.com/@awadinifragrance) to arrange collection in Sydney — no shipping cost.

**Behaviour:** Static text with links opening in a new tab. No impact on order flow, pricing, or the checkout API.

---

## 7. Out of Scope

- AusPost API label creation (manual tracking number covers this)
- Email open/click tracking
- Order notes or internal comments
- Filtering or searching orders
- Pagination (50-order limit already in place)
- Push notifications to David's phone

---

## 8. Files Touched

| File | Change |
|------|--------|
| `src/lib/email.ts` | New — shared email helpers with tracking number support |
| `src/app/api/checkout/route.ts` | Import from `lib/email.ts` |
| `src/app/api/admin/orders/route.ts` | Add `status`, `tracking_number` to SELECT |
| `src/app/api/admin/orders/[id]/route.ts` | New — PATCH status + tracking number |
| `src/app/api/admin/orders/[id]/resend/route.ts` | New — POST resend emails |
| `src/app/api/admin/stats/route.ts` | Add two `ALTER TABLE` migrations |
| `src/app/admin/page.tsx` | Expandable order cards with fulfillment flow |
| `src/app/checkout/page.tsx` | Local pickup notice below shipping form |
