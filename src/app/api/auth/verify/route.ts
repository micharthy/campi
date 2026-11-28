import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { voters } from "@/db/schema";
import {
  HOST_SESSION_COOKIE,
  consumeMagicLinkToken,
  createHostSession,
  generateToken,
  getAppUrl,
  getVoterForEvent,
  sha256,
  voterCookieName,
} from "@/lib/auth";

function safeRedirectPath(path: string | null | undefined, fallback: string): string {
  if (path && path.startsWith("/") && !path.startsWith("//")) {
    return path;
  }
  return fallback;
}

export async function GET(req: NextRequest) {
  const appUrl = getAppUrl(req);
  const token = req.nextUrl.searchParams.get("token")?.trim();
  const displayNameParam = req.nextUrl.searchParams.get("name")?.trim() || undefined;

  if (!token) {
    return NextResponse.redirect(new URL("/auth/signin?error=invalid_token", appUrl));
  }

  const record = await consumeMagicLinkToken(token);
  if (!record) {
    return NextResponse.redirect(new URL("/auth/signin?error=invalid_token", appUrl));
  }

  if (record.purpose === "host_login") {
    const { rawSessionToken, expiresAt } = await createHostSession(
      record.email,
      displayNameParam
    );
    const target = safeRedirectPath(record.redirectTo, "/dashboard");
    const res = NextResponse.redirect(new URL(target, appUrl));
    res.cookies.set(HOST_SESSION_COOKIE, rawSessionToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      expires: expiresAt,
    });
    return res;
  }

  if (record.purpose === "voter_login" && record.eventId) {
    const db = await getDb();
    const normalizedEmail = record.email.trim().toLowerCase();
    const rawVoterToken = generateToken(24);
    const tokenHash = sha256(rawVoterToken);

    const [existingByEmail] = await db
      .select()
      .from(voters)
      .where(and(eq(voters.eventId, record.eventId), eq(voters.email, normalizedEmail)))
      .limit(1);

    if (existingByEmail) {
      await db
        .update(voters)
        .set({
          tokenHash,
          verified: true,
          displayName: existingByEmail.displayName || displayNameParam || null,
        })
        .where(eq(voters.id, existingByEmail.id));
    } else {
      const existingCookieVoter = await getVoterForEvent(record.eventId);
      if (existingCookieVoter && !existingCookieVoter.email) {
        await db
          .update(voters)
          .set({
            tokenHash,
            email: normalizedEmail,
            verified: true,
            displayName: existingCookieVoter.displayName || displayNameParam || null,
          })
          .where(eq(voters.id, existingCookieVoter.id));
      } else {
        await db.insert(voters).values({
          eventId: record.eventId,
          tokenHash,
          email: normalizedEmail,
          displayName: displayNameParam || null,
          verified: true,
          joinCodeVerified: false,
        });
      }
    }

    const target = safeRedirectPath(record.redirectTo, "/");
    const res = NextResponse.redirect(new URL(target, appUrl));
    res.cookies.set(voterCookieName(record.eventId), rawVoterToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  }

  return NextResponse.redirect(new URL("/auth/signin?error=invalid_token", appUrl));
}
