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
- When `status` is `"fulfilled"`, `tracking_number` must be a non-empty string — returns 422 if missing or blank
- On successful fulfillment: **automatically sends a "Your order has shipped!" email to the customer** via Brevo (see Shipped Email below)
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

- `buildCustomerEmail(order, grandTotalCents, shippingCost, shippingSource, serviceFeeCents)` — original order confirmation HTML, no tracking number
- `buildShippedEmail(order, trackingNumber)` — "Your order has shipped!" email for AusPost fulfillments
- `buildPickupReadyEmail(order)` — "Your order is ready for collection!" email for local pickup fulfillments
- `buildDavidEmail(order, items, subtotal, shipping, grandTotal, paymentId, shippingSource, shippingService, freeGiftName)` — returns HTML string (no tracking number — David already has it)
- `sendBrevoEmail(to, subject, html, bcc?, replyTo?)` — shared Brevo fetch wrapper

Checkout route imports from `lib/email.ts` after extraction. No behaviour change to the checkout flow.

---

## 5. Fulfillment Emails

Two separate emails depending on how the order is fulfilled. Both sent automatically when David marks an order fulfilled.

### 5a. Shipped Email — "Your Order is On Its Way" (AusPost)

**Trigger:** David selects "Shipped via AusPost" and enters a tracking number.

**Subject:** `Your Awadini order is on its way! 🚚`

**Content:**
- Awadini header (dark branded style)
- Headline: "Your order has been dispatched ✈️"
- Message: "Great news, [first name]! Your fragrances have been packed and are heading your way from Liverpool NSW."
- Tracking number displayed prominently in a styled box
- CTA button: **"Track Your Order →"** linking to `https://auspost.com.au/mypost/track/#/search?tracking={trackingNumber}`
- Note: "Tracking may take up to 24 hours to activate after dispatch."
- Items recap (scent pills)
- Footer with reply-to for questions

### 5b. Ready for Pickup Email — "Your Order is Ready!" (Local Pickup)

**Trigger:** David selects "Local Pickup" — no tracking number required.

**Subject:** `Your Awadini order is ready for collection! 📦`

**Content:**
- Awadini header (dark branded style)
- Headline: "Your order is ready for pickup! 📦"
- Message: "Great news, [first name]! Your fragrances are packed and ready for collection. DM us on Instagram or TikTok to arrange a pickup time in Liverpool NSW — it's free!"
- Two CTA buttons side by side: **"Instagram →"** and **"TikTok →"**
- Items recap (scent pills)
- Footer with reply-to for questions

**Sender:** `contact.awadini@gmail.com` (same as all other emails)

---

## 6. Admin UI — Expandable Order Cards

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
  - `✓ Mark Fulfilled` — two-step flow:
    1. Click reveals two fulfillment type buttons: **"🚚 Shipped via AusPost"** and **"🤝 Local Pickup"**
    2. If AusPost: shows tracking number input + "Confirm & Send" (disabled until tracking number typed)
    3. If Local Pickup: shows "Confirm & Send" immediately (no tracking number needed)
    4. On confirm (either path): calls PATCH with `status: "fulfilled"`, `tracking_number` (AusPost only), `fulfillment_type: "auspost" | "pickup"`
    5. Server sends the appropriate email: shipped email for AusPost, pickup-ready email for local pickup
    6. Badge updates to Fulfilled → a "📦 Shipped email sent ✓" or "✅ Pickup email sent ✓" confirmation shows for 3 seconds
  - `✕ Cancel Order` — red tint, calls PATCH with `status: "cancelled"`, no email sent
  - Divider
  - `↩ Resend to Customer` — calls POST resend with `target: "customer"` (resends original order confirmation, not the shipped email)
  - `↩ Resend to David` — calls POST resend with `target: "david"`
- Payment ref + timestamp in muted text

### State management

- `expandedOrderId: number | null` — one open at a time
- `trackingInputs: Record<number, string>` — tracks typed tracking number per order
- `fulfillStep: Record<number, "idle" | "choosing" | "auspost" | "pickup" | "sending" | "done">` — controls the multi-step fulfillment flow. `choosing` = type selection visible, `auspost` = tracking input visible, `pickup` = ready to confirm local pickup
- Optimistic UI: update status badge immediately on confirm, revert on API error
- "Confirm & Send" shows a spinner while the API call + email are in-flight
- Resend buttons show "Sent ✓" for 2 seconds then revert
- If server returns an error on fulfillment, status reverts and inline error message shown under the tracking input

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
| `src/lib/email.ts` | New — shared helpers: `buildShippedEmail`, `buildPickupReadyEmail`, `buildCustomerEmail`, `buildDavidEmail`, `sendBrevoEmail` |
| `src/app/api/checkout/route.ts` | Import from `lib/email.ts` |
| `src/app/api/admin/orders/route.ts` | Add `status`, `tracking_number` to SELECT |
| `src/app/api/admin/orders/[id]/route.ts` | New — PATCH status + tracking number |
| `src/app/api/admin/orders/[id]/resend/route.ts` | New — POST resend emails |
| `src/app/api/admin/stats/route.ts` | Add two `ALTER TABLE` migrations |
| `src/app/admin/page.tsx` | Expandable order cards with fulfillment flow |
| `src/app/checkout/page.tsx` | Local pickup notice below shipping form |
