import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { events, voters } from "@/db/schema";
import {
  createMagicLinkToken,
  ensureVoterForEvent,
  getAppUrl,
  voterCookieName,
} from "@/lib/auth";
import { sendMagicLinkEmail } from "@/lib/email";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { parseEventSettings } from "@/lib/settings";

const JoinBodySchema = z.object({
  joinCode: z.string().trim().max(32).optional(),
  email: z.string().trim().email("Please enter a valid email address.").optional(),
  displayName: z.string().trim().max(100).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const ipLimit = await checkRateLimit({
    bucket: "join_ip",
    identifier: getClientIp(req),
    limit: 60,
    windowSeconds: 600,
  });
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many join requests. Please wait a moment and try again." },
      {
        status: 429,
        headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
      }
    );
  }

  const { slug } = await context.params;
  const db = await getDb();

  const [event] = await db
    .select()
    .from(events)
    .where(eq(events.slug, slug))
    .limit(1);

  if (!event) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = JoinBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid join request." },
      { status: 400 }
    );
  }

  const settings = parseEventSettings(event.settings);
  if (settings.visibility === "draft") {
    return NextResponse.json(
      { error: "This event is currently in draft mode." },
      { status: 403 }
    );
  }
  const { joinCode, email, displayName } = parsed.data;

  if (joinCode !== undefined) {
    if (settings.joinCode) {
      if (joinCode.trim().toLowerCase() !== settings.joinCode.trim().toLowerCase()) {
        return NextResponse.json({ error: "Incorrect join code." }, { status: 400 });
      }
    }

    const { voter, newRawToken } = await ensureVoterForEvent(event.id, {
      displayName: displayName || undefined,
      joinCodeVerified: true,
    });

    if (!voter.joinCodeVerified) {
      await db
        .update(voters)
        .set({ joinCodeVerified: true })
        .where(eq(voters.id, voter.id));
    }

    const res = NextResponse.json({ ok: true, joinCodeVerified: true });
    if (newRawToken) {
      res.cookies.set(voterCookieName(event.id), newRawToken, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  }

  if (email !== undefined) {
    if (settings.voterAuthMode !== "email_magic_link") {
      return NextResponse.json(
        { error: "Email verification is not required for this event." },
        { status: 400 }
      );
    }

    const emailLimit = await checkRateLimit({
      bucket: "join_email",
      identifier: email.toLowerCase(),
      limit: 4,
      windowSeconds: 600,
    });
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Too many verification emails sent to this address. Please wait a moment." },
        {
          status: 429,
          headers: { "Retry-After": String(emailLimit.retryAfterSeconds) },
        }
      );
    }

    const { rawToken } = await createMagicLinkToken({
      email,
      purpose: "voter_login",
      eventId: event.id,
      redirectTo: `/e/${event.slug}`,
    });

    const appUrl = getAppUrl(req);
    const verifyUrl = new URL("/api/auth/verify", appUrl);
    verifyUrl.searchParams.set("token", rawToken);
    if (displayName) {
      verifyUrl.searchParams.set("name", displayName);
    }

    const emailResult = await sendMagicLinkEmail({
      to: email.toLowerCase(),
      magicUrl: verifyUrl.toString(),
      subject: `Verify your email for ${event.title}`,
      heading: `Join ${event.title}`,
      ctaLabel: "Verify & join event",
      description: `Click the button below to verify your email address so you can submit topics and vote at ${event.title}.`,
    });

    return NextResponse.json({
      ok: true,
      deliveredVia: emailResult.deliveredVia,
      ...(emailResult.devPreviewUrl ? { devPreviewUrl: emailResult.devPreviewUrl } : {}),
    });
  }

  return NextResponse.json(
    { error: "Please provide a joinCode or email." },
    { status: 400 }
  );
}
