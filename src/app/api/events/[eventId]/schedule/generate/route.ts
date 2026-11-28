import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  events,
  rooms,
  scheduleEntries,
  timeSlots,
  topics,
  votes,
} from "@/db/schema";
import { getCurrentHost } from "@/lib/auth";
import { bumpEventVersion } from "@/lib/event-queries";
import { generateSchedule, type SchedulerInput } from "@/lib/scheduler/algorithm";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  _req: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  const host = await getCurrentHost();
  if (!host) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { eventId } = await context.params;
  if (!UUID_RE.test(eventId)) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  const db = await getDb();
  const [event] = await db
    .select({ id: events.id })
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.hostId, host.id)))
    .limit(1);

  if (!event) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  const [roomRows, slotRows, topicRows, voteRows, existingEntries] =
    await Promise.all([
      db
        .select()
        .from(rooms)
        .where(eq(rooms.eventId, eventId))
        .orderBy(asc(rooms.sortOrder), asc(rooms.name)),
      db
        .select()
        .from(timeSlots)
        .where(eq(timeSlots.eventId, eventId))
        .orderBy(
          asc(timeSlots.dayNumber),
          asc(timeSlots.sortOrder),
          asc(timeSlots.startTime)
        ),
      db
        .select()
        .from(topics)
        .where(and(eq(topics.eventId, eventId), eq(topics.status, "approved"))),
      db
        .select({ topicId: votes.topicId, voterId: votes.voterId })
        .from(votes)
        .where(eq(votes.eventId, eventId)),
      db
        .select()
        .from(scheduleEntries)
        .where(eq(scheduleEntries.eventId, eventId)),
    ]);

  const votersByTopic = new Map<string, string[]>();
  for (const v of voteRows) {
    const list = votersByTopic.get(v.topicId);
    if (list) {
      list.push(v.voterId);
    } else {
      votersByTopic.set(v.topicId, [v.voterId]);
    }
  }

  const schedulerInput: SchedulerInput = {
    rooms: roomRows.map((r) => ({
      id: r.id,
      name: r.name,
      capacity: r.capacity,
      tags: r.tags ?? [],
    })),
    slots: slotRows.map((s) => ({
      id: s.id,
      dayNumber: s.dayNumber,
      startTime: s.startTime,
      endTime: s.endTime,
      isBreak: s.isBreak,
      sortOrder: s.sortOrder,
    })),
    topics: topicRows.map((t) => {
      const voterIds = votersByTopic.get(t.id) ?? [];
      return {
        id: t.id,
        title: t.title,
        speakerKey: t.speakerKey,
        voteCount: voterIds.length,
        voterIds,
        requiredRoomTags: t.requiredRoomTags ?? [],
      };
    }),
    pinned: existingEntries
      .filter((e) => e.isPinned)
      .map((e) => ({
        topicId: e.topicId,
        roomId: e.roomId,
        timeSlotId: e.timeSlotId,
      })),
  };

  const result = generateSchedule(schedulerInput);

  await db.delete(scheduleEntries).where(eq(scheduleEntries.eventId, eventId));

  let inserted: Array<{
    id: string;
    topicId: string;
    roomId: string;
    timeSlotId: string;
    isPinned: boolean;
  }> = [];

  if (result.placements.length > 0) {
    const rows = await db
      .insert(scheduleEntries)
      .values(
        result.placements.map((p) => ({
          eventId,
          topicId: p.topicId,
          roomId: p.roomId,
          timeSlotId: p.timeSlotId,
          isPinned: p.isPinned,
        }))
      )
      .returning();
    inserted = rows.map((r) => ({
      id: r.id,
      topicId: r.topicId,
      roomId: r.roomId,
      timeSlotId: r.timeSlotId,
      isPinned: r.isPinned,
    }));
  }

  await bumpEventVersion(eventId);

  return NextResponse.json({
    schedule: inserted,
    unscheduledTopicIds: result.unscheduledTopicIds,
    diagnostics: result.diagnostics,
  });
}
