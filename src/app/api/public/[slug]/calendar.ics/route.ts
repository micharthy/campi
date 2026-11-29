import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  events,
  rooms,
  scheduleEntries,
  timeSlots,
  topics,
  votes,
} from "@/db/schema";
import { getVoterForEvent } from "@/lib/auth";
import { generateIcsCalendar, type IcsSessionItem } from "@/lib/ics";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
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

  if (!event.schedulePublished) {
    return NextResponse.json(
      { error: "Schedule has not been published yet." },
      { status: 404 }
    );
  }

  const mineParam = req.nextUrl.searchParams.get("mine");
  const filterMine = mineParam === "1" || mineParam === "true";

  const [entryRows, topicRows, roomRows, slotRows] = await Promise.all([
    db.select().from(scheduleEntries).where(eq(scheduleEntries.eventId, event.id)),
    db.select().from(topics).where(eq(topics.eventId, event.id)),
    db.select().from(rooms).where(eq(rooms.eventId, event.id)),
    db.select().from(timeSlots).where(eq(timeSlots.eventId, event.id)),
  ]);

  let allowedTopicIds: Set<string> | null = null;
  if (filterMine) {
    const voter = await getVoterForEvent(event.id);
    if (!voter) {
      allowedTopicIds = new Set<string>();
    } else {
      const voterVotes = await db
        .select({ topicId: votes.topicId })
        .from(votes)
        .where(and(eq(votes.eventId, event.id), eq(votes.voterId, voter.id)));
      allowedTopicIds = new Set(voterVotes.map((v) => v.topicId));
    }
  }

  const topicById = new Map(topicRows.map((t) => [t.id, t]));
  const roomById = new Map(roomRows.map((r) => [r.id, r]));
  const slotById = new Map(slotRows.map((s) => [s.id, s]));

  const items: IcsSessionItem[] = [];
  for (const entry of entryRows) {
    if (allowedTopicIds && !allowedTopicIds.has(entry.topicId)) {
      continue;
    }
    const topic = topicById.get(entry.topicId);
    const room = roomById.get(entry.roomId);
    const slot = slotById.get(entry.timeSlotId);
    if (!topic || !room || !slot || slot.isBreak) {
      continue;
    }

    items.push({
      id: entry.id,
      title: topic.title,
      description: topic.description,
      speakerName: topic.speakerName,
      roomName: room.name,
      roomLocation: room.locationNote,
      meetingUrl: room.meetingUrl ?? "",
      dayNumber: slot.dayNumber,
      startTime: slot.startTime,
      endTime: slot.endTime,
    });
  }

  items.sort((a, b) => {
    if (a.dayNumber !== b.dayNumber) return a.dayNumber - b.dayNumber;
    if (a.startTime !== b.startTime) return a.startTime.localeCompare(b.startTime);
    return a.roomName.localeCompare(b.roomName);
  });

  const ics = generateIcsCalendar({
    eventTitle: filterMine ? `${event.title} (My Sessions)` : event.title,
    eventDate: event.eventDate,
    location: event.location,
    slug: event.slug,
    items,
  });

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}-schedule.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
