import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { eventCohosts, events } from "@/db/schema";

export type EventRole = "owner" | "cohost";

export async function getEventAccess(
  eventId: string,
  user: { id: string; email: string }
): Promise<{ event: typeof events.$inferSelect; role: EventRole } | null> {
  const db = await getDb();
  const [event] = await db
    .select()
    .from(events)
    .where(eq(events.id, eventId))
    .limit(1);

  if (!event) return null;

  if (event.hostId === user.id) {
    return { event, role: "owner" };
  }

  const normalizedEmail = user.email.trim().toLowerCase();
  const [cohost] = await db
    .select({ id: eventCohosts.id })
    .from(eventCohosts)
    .where(
      and(eq(eventCohosts.eventId, eventId), eq(eventCohosts.email, normalizedEmail))
    )
    .limit(1);

  if (cohost) {
    return { event, role: "cohost" };
  }

  return null;
}
