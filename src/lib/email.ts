// src/lib/email.ts

export type ShippingSource = "auspost" | "bundle_free" | "calculated" | "pickup";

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
    shippingSource === "pickup"
      ? "Free — Local Pickup 🤝"
      : shippingSource === "bundle_free"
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
    shippingSource === "pickup"
      ? "FREE — Local Pickup 🤝"
      : shippingSource === "bundle_free"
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
