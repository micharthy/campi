import { NextResponse } from "next/server";
import { inArray, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { events, rateLimits } from "@/db/schema";
import { isEventExpired } from "@/lib/retention";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();
  const allEvents = await db
    .select({
      id: events.id,
      slug: events.slug,
      eventDate: events.eventDate,
      updatedAt: events.updatedAt,
    })
    .from(events);

  const expired = allEvents.filter((ev) => isEventExpired(ev));

  if (expired.length > 0) {
    await db
      .delete(events)
      .where(
        inArray(
          events.id,
          expired.map((ev) => ev.id)
        )
      );
  }

  await db.delete(rateLimits).where(lt(rateLimits.resetAt, new Date()));

  return NextResponse.json({
    ok: true,
    deletedCount: expired.length,
    deletedSlugs: expired.map((ev) => ev.slug),
  });
}
