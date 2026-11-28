import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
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
import {
  evaluateScheduleDiagnostics,
  type SchedulerInput,
  type SchedulerPlacement,
} from "@/lib/scheduler/algorithm";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ScheduleEntryInputSchema = z.object({
  topicId: z.string().uuid(),
  roomId: z.string().uuid(),
  timeSlotId: z.string().uuid(),
  isPinned: z.boolean().default(false),
});

const PutScheduleSchema = z.object({
  entries: z.array(ScheduleEntryInputSchema).max(500),
});

export async function PUT(
  req: Request,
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

  const body = await req.json().catch(() => null);
  const parsed = PutScheduleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid schedule entries." },
      { status: 400 }
    );
  }

  const entries = parsed.data.entries;

  const seenTopics = new Set<string>();
  const seenCells = new Set<string>();
  for (const entry of entries) {
    if (seenTopics.has(entry.topicId)) {
      return NextResponse.json(
        { error: "A topic cannot be scheduled more than once." },
        { status: 400 }
      );
    }
    seenTopics.add(entry.topicId);

    const cellKey = `${entry.roomId}:${entry.timeSlotId}`;
    if (seenCells.has(cellKey)) {
      return NextResponse.json(
        { error: "Two sessions cannot occupy the same room and time slot." },
        { status: 400 }
      );
    }
    seenCells.add(cellKey);
  }

  const [roomRows, slotRows, topicRows, voteRows] = await Promise.all([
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
  ]);

  const validRoomIds = new Set(roomRows.map((r) => r.id));
  const validSlotIds = new Set(slotRows.filter((s) => !s.isBreak).map((s) => s.id));
  const validTopicIds = new Set(topicRows.map((t) => t.id));

  for (const entry of entries) {
    if (!validTopicIds.has(entry.topicId)) {
      return NextResponse.json(
        { error: "Schedule contains an unknown or unapproved topic." },
        { status: 400 }
      );
    }
    if (!validRoomIds.has(entry.roomId)) {
      return NextResponse.json(
        { error: "Schedule contains an unknown room." },
        { status: 400 }
      );
    }
    if (!validSlotIds.has(entry.timeSlotId)) {
      return NextResponse.json(
        { error: "Schedule contains an unknown or break time slot." },
        { status: 400 }
      );
    }
  }

  await db.delete(scheduleEntries).where(eq(scheduleEntries.eventId, eventId));

  let inserted: Array<{
    id: string;
    topicId: string;
    roomId: string;
    timeSlotId: string;
    isPinned: boolean;
  }> = [];

  if (entries.length > 0) {
    const rows = await db
      .insert(scheduleEntries)
      .values(
        entries.map((e) => ({
          eventId,
          topicId: e.topicId,
          roomId: e.roomId,
          timeSlotId: e.timeSlotId,
          isPinned: e.isPinned,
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
  };

  const placements: SchedulerPlacement[] = inserted.map((e) => ({
    topicId: e.topicId,
    roomId: e.roomId,
    timeSlotId: e.timeSlotId,
    isPinned: e.isPinned,
  }));

  const diagnostics = evaluateScheduleDiagnostics(schedulerInput, placements);

  return NextResponse.json({
    schedule: inserted,
    diagnostics,
  });
}
