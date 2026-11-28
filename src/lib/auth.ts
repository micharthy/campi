import crypto from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { magicLinkTokens, sessions, users, voters } from "@/db/schema";

export const HOST_SESSION_COOKIE = "campi_host_session";
const SESSION_TTL_DAYS = 30;
const MAGIC_LINK_TTL_MINUTES = 15;

export function sha256(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

export function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function getAppUrl(req?: Request): string {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/+$/, "");
  }
  if (req) {
    const u = new URL(req.url);
    return `${u.protocol}//${u.host}`;
  }
  return "http://localhost:3000";
}

export function voterCookieName(eventId: string): string {
  return `campi_voter_${eventId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 16)}`;
}

export function normalizeSpeakerKey(
  speakerName?: string | null,
  speakerEmail?: string | null
): string {
  if (speakerEmail && speakerEmail.trim()) {
    return `email:${speakerEmail.trim().toLowerCase()}`;
  }
  if (speakerName && speakerName.trim()) {
    return `name:${speakerName.trim().toLowerCase().replace(/\s+/g, " ")}`;
  }
  return "";
}

export async function createMagicLinkToken(params: {
  email: string;
  purpose: "host_login" | "voter_login";
  eventId?: string;
  redirectTo?: string;
}): Promise<{ rawToken: string; expiresAt: Date }> {
  const db = await getDb();
  const rawToken = generateToken(32);
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date(Date.now() + MAGIC_LINK_TTL_MINUTES * 60 * 1000);

  await db.insert(magicLinkTokens).values({
    email: params.email.trim().toLowerCase(),
    tokenHash,
    purpose: params.purpose,
    eventId: params.eventId ?? null,
    redirectTo: params.redirectTo ?? null,
    expiresAt,
  });

  return { rawToken, expiresAt };
}

export async function consumeMagicLinkToken(rawToken: string) {
  const db = await getDb();
  const tokenHash = sha256(rawToken);
  const now = new Date();

  const [record] = await db
    .select()
    .from(magicLinkTokens)
    .where(
      and(
        eq(magicLinkTokens.tokenHash, tokenHash),
        isNull(magicLinkTokens.consumedAt),
        gt(magicLinkTokens.expiresAt, now)
      )
    )
    .limit(1);

  if (!record) return null;

  await db
    .update(magicLinkTokens)
    .set({ consumedAt: now })
    .where(eq(magicLinkTokens.id, record.id));

  return record;
}

export async function createHostSession(email: string, name?: string) {
  const db = await getDb();
  const normalizedEmail = email.trim().toLowerCase();

  let [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (!user) {
    [user] = await db
      .insert(users)
      .values({
        email: normalizedEmail,
        name: name?.trim() || normalizedEmail.split("@")[0],
      })
      .returning();
  }

  const rawSessionToken = generateToken(32);
  const tokenHash = sha256(rawSessionToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(sessions).values({
    userId: user.id,
    tokenHash,
    expiresAt,
  });

  return { user, rawSessionToken, expiresAt };
}

export async function getCurrentHost() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(HOST_SESSION_COOKIE)?.value;
  if (!rawToken) return null;

  const db = await getDb();
  const tokenHash = sha256(rawToken);
  const now = new Date();

  const rows = await db
    .select({
      user: users,
      sessionId: sessions.id,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  return rows[0]?.user ?? null;
}

export async function revokeCurrentHostSession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(HOST_SESSION_COOKIE)?.value;
  if (!rawToken) return;

  const db = await getDb();
  await db.delete(sessions).where(eq(sessions.tokenHash, sha256(rawToken)));
}

export async function getVoterForEvent(eventId: string) {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(voterCookieName(eventId))?.value;
  if (!rawToken) return null;

  const db = await getDb();
  const [voter] = await db
    .select()
    .from(voters)
    .where(and(eq(voters.eventId, eventId), eq(voters.tokenHash, sha256(rawToken))))
    .limit(1);

  return voter ?? null;
}

export async function ensureVoterForEvent(
  eventId: string,
  options?: { email?: string; displayName?: string; verified?: boolean; joinCodeVerified?: boolean }
) {
  const existing = await getVoterForEvent(eventId);
  if (existing) {
    return { voter: existing, newRawToken: null as string | null };
  }

  const db = await getDb();
  const rawToken = generateToken(24);
  const [created] = await db
    .insert(voters)
    .values({
      eventId,
      tokenHash: sha256(rawToken),
      email: options?.email ?? null,
      displayName: options?.displayName ?? null,
      verified: options?.verified ?? false,
      joinCodeVerified: options?.joinCodeVerified ?? false,
    })
    .returning();

  return { voter: created, newRawToken: rawToken };
}
