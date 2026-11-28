import { NextResponse } from "next/server";
import { z } from "zod";
import { createMagicLinkToken, getAppUrl } from "@/lib/auth";
import { sendMagicLinkEmail } from "@/lib/email";

const MagicLinkBodySchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  name: z.string().trim().max(120).optional(),
  redirectTo: z.string().trim().optional(),
});

function sanitizeRedirect(redirectTo?: string): string {
  if (redirectTo && redirectTo.startsWith("/") && !redirectTo.startsWith("//")) {
    return redirectTo;
  }
  return "/dashboard";
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = MagicLinkBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email address." },
        { status: 400 }
      );
    }

    const { email, name, redirectTo } = parsed.data;
    const safeRedirect = sanitizeRedirect(redirectTo);

    const { rawToken } = await createMagicLinkToken({
      email,
      purpose: "host_login",
      redirectTo: safeRedirect,
    });

    const appUrl = getAppUrl(req);
    const verifyUrl = new URL("/api/auth/verify", appUrl);
    verifyUrl.searchParams.set("token", rawToken);
    if (name) {
      verifyUrl.searchParams.set("name", name);
    }

    const emailResult = await sendMagicLinkEmail({
      to: email.toLowerCase(),
      magicUrl: verifyUrl.toString(),
      subject: "Sign in to Campi",
      heading: "Sign in to Campi",
      ctaLabel: "Sign in to your dashboard",
      description:
        "Use the secure magic link below to access your Campi host dashboard and manage your unconference events.",
    });

    return NextResponse.json({
      ok: true,
      deliveredVia: emailResult.deliveredVia,
      ...(emailResult.devPreviewUrl ? { devPreviewUrl: emailResult.devPreviewUrl } : {}),
    });
  } catch (err) {
    console.error("[POST /api/auth/magic-link]", err);
    return NextResponse.json(
      { error: "Failed to send magic link. Please try again." },
      { status: 500 }
    );
  }
}
