# Order Management — Admin Dashboard

**Date:** 2026-05-29  
**Status:** Approved

---

## Overview

Add Shopify-style order fulfillment management to the existing `/admin` page. Orders display as expandable cards with status controls and the ability to resend confirmation emails to the customer and to David.

---

## Statuses

Three statuses, stored as a `TEXT` column on the `orders` table:

| Value | Badge | Meaning |
|-------|-------|---------|
| `pending` | ⏳ Pending (amber) | Order received, not yet packed |
| `fulfilled` | ✓ Fulfilled (green) | Packed and posted |
| `cancelled` | ✕ Cancelled (red) | Order voided |

Default on insert: `pending`. Any status can transition to any other status.

---

## Database

Add a nullable `status` column with a default, applied via the existing auto-migration pattern in `/api/admin/stats`:

```sql
ALTER TABLE orders ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending';
```

No data migration needed — existing rows will default to `pending`.

---

## API Endpoints

### PATCH `/api/admin/orders/[id]`

Updates the status of a single order.

- Auth: `x-admin-secret` header required (same pattern as existing admin routes)
- Body: `{ "status": "pending" | "fulfilled" | "cancelled" }`
- Response: `{ success: true }` or error
- Validates status is one of the three allowed values before writing

### POST `/api/admin/orders/[id]/resend`

Re-sends one or both confirmation emails for a given order using the same HTML templates as the checkout route.

- Auth: `x-admin-secret` header required
- Body: `{ "target": "customer" | "david" | "both" }`
- Fetches the full order row from the DB by `id`
- Reconstructs the email HTML inline (no template duplication — extract shared helpers from `checkout/route.ts` into `lib/email.ts`)
- Calls Brevo transactional API
- Response: `{ sent: ["customer", "david"] }` or partial success with errors logged

---

## Shared Email Helpers

Extract the two email-building functions from `src/app/api/checkout/route.ts` into a new file `src/lib/email.ts`:

- `buildCustomerEmail(order, grandTotalCents, shippingCost, shippingSource, serviceFeeCents)` — returns HTML string
- `buildDavidEmail(order, items, subtotal, shipping, grandTotal, paymentId, shippingSource, shippingService, freeGiftName)` — returns HTML string (currently `buildOrderMessage`)
- `sendBrevoEmail(to, subject, html, bcc?, replyTo?)` — shared Brevo fetch wrapper

Checkout route imports from `lib/email.ts` after extraction. No behaviour change to checkout flow.

---

## Admin UI Changes

### Data fetching

`/api/admin/orders` already returns all order fields. Add `status` to the response once the column exists.

### Order list component

Replace the current flat card list in `admin/page.tsx` with expandable accordion cards:

**Collapsed state** (all orders default to collapsed):
- Status badge (coloured pill)
- Customer name
- Item count · Total · Payment method
- Date/time
- Chevron right `›`

**Expanded state** (click header to toggle):
- Two-column grid: Customer info (name, email, phone) | Ship To (address)
- Items to prepare — scent pills + free gift pill if applicable
- Financial summary bar: Subtotal · Shipping · Fee · **Total**
- Action buttons:
  - `✓ Mark Fulfilled` — dark background, calls PATCH endpoint, updates badge immediately
  - `✕ Cancel Order` — red tint, calls PATCH endpoint
  - Divider
  - `↩ Resend to Customer` — calls POST resend with `target: "customer"`
  - `↩ Resend to David` — calls POST resend with `target: "david"`
- Payment ref + timestamp in muted text

### State management

- `expandedOrderId: number | null` — only one order open at a time
- Optimistic UI: update status badge immediately on click, revert on API error
- Resend buttons show a brief "Sent ✓" confirmation for 2 seconds, then revert to label

---

## Out of Scope

- Email tracking / open rates
- Order notes or internal comments
- Filtering or searching orders
- Pagination (50-order limit already in place)
- Push notifications to David's phone

---

## Files Touched

| File | Change |
|------|--------|
| `src/lib/email.ts` | New — shared email helpers extracted from checkout |
| `src/app/api/checkout/route.ts` | Import email helpers from `lib/email.ts` |
| `src/app/api/admin/orders/route.ts` | Add `status` column to SELECT |
| `src/app/api/admin/orders/[id]/route.ts` | New — PATCH status |
| `src/app/api/admin/orders/[id]/resend/route.ts` | New — POST resend |
| `src/app/api/admin/stats/route.ts` | Add `ALTER TABLE` migration for `status` column |
| `src/app/admin/page.tsx` | Replace order list with expandable cards |
