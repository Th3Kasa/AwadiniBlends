import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  if (req.headers.get("x-admin-secret") !== process.env.ADMIN_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const brevoKey = process.env.BREVO_API_KEY;
  if (!brevoKey) {
    return NextResponse.json({ error: "BREVO_API_KEY env var is not set" }, { status: 500 });
  }

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "api-key": brevoKey,
    },
    body: JSON.stringify({
      sender: { name: "Awadini Test", email: "contact.awadini@gmail.com" },
      to: [{ email: "contact.awadini@gmail.com", name: "David" }],
      subject: "Awadini email test ✓",
      htmlContent: "<p>This is a test email from Awadini admin.</p>",
    }),
  });

  const body = await res.text();
  return NextResponse.json({
    status: res.status,
    ok: res.ok,
    brevoResponse: body,
    keyPreview: `${brevoKey.slice(0, 6)}...${brevoKey.slice(-4)}`,
  });
}
