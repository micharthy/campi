import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimits } from "@/db/schema";
import { sha256 } from "@/lib/auth";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

/**
 * Atomic PostgreSQL-backed rate limiter (works across serverless Vercel instances
 * and local PGlite without external Redis). Identifiers are SHA-256 hashed so raw
 * IPs/emails are never persisted.
 */
export async function checkRateLimit(params: {
  bucket: string;
  identifier: string;
  limit: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  const db = await getDb();
  const key = `${params.bucket}:${sha256(params.identifier.toLowerCase())}`;
  const now = new Date();
  const nextReset = new Date(now.getTime() + params.windowSeconds * 1000);

  const rows = await db
    .insert(rateLimits)
    .values({
      key,
      count: 1,
      resetAt: nextReset,
    })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.resetAt} <= ${now} THEN 1 ELSE ${rateLimits.count} + 1 END`,
        resetAt: sql`CASE WHEN ${rateLimits.resetAt} <= ${now} THEN ${nextReset} ELSE ${rateLimits.resetAt} END`,
      },
    })
    .returning();

  const row = rows[0];
  const currentCount = row?.count ?? 1;
  const resetAt = row?.resetAt ? new Date(row.resetAt) : nextReset;
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((resetAt.getTime() - now.getTime()) / 1000)
  );

  return {
    allowed: currentCount <= params.limit,
    remaining: Math.max(0, params.limit - currentCount),
    retryAfterSeconds,
  };
}
