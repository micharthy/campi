import nodemailer from "nodemailer";

export interface SendMagicLinkEmailParams {
  to: string;
  magicUrl: string;
  subject: string;
  heading: string;
  ctaLabel: string;
  description: string;
}

export interface SendEmailResult {
  deliveredVia: "resend" | "smtp" | "dev_preview";
  devPreviewUrl?: string;
}

export async function sendMagicLinkEmail(
  params: SendMagicLinkEmailParams
): Promise<SendEmailResult> {
  const from = process.env.EMAIL_FROM || "Campi <noreply@campi.fyi>";
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 20px; color: #0f172a;">
      <div style="font-size: 20px; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 24px; color: #4f46e5;">Campi</div>
      <h1 style="font-size: 22px; margin: 0 0 12px 0;">${params.heading}</h1>
      <p style="font-size: 15px; line-height: 1.6; color: #475569; margin: 0 0 24px 0;">${params.description}</p>
      <a href="${params.magicUrl}" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 24px; border-radius: 10px; font-size: 15px;">${params.ctaLabel}</a>
      <p style="font-size: 13px; color: #94a3b8; margin-top: 28px;">This link expires in 15 minutes and can only be used once. If you didn't request this, you can safely ignore this email.</p>
    </div>
  `;

  if (process.env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Resend email delivery failed (${res.status}): ${body}`);
    }
    return { deliveredVia: "resend" };
  }

  if (process.env.SMTP_HOST) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || "" }
        : undefined,
    });
    await transporter.sendMail({
      from,
      to: params.to,
      subject: params.subject,
      html,
      text: `${params.heading}\n\n${params.description}\n\n${params.magicUrl}`,
    });
    return { deliveredVia: "smtp" };
  }

  console.log(`\n[Campi Magic Link] To: ${params.to}\nURL: ${params.magicUrl}\n`);
  const allowPreview =
    process.env.AUTH_DEV_PREVIEW === "true" || process.env.NODE_ENV !== "production";

  return {
    deliveredVia: "dev_preview",
    devPreviewUrl: allowPreview ? params.magicUrl : undefined,
  };
}
