import { NextResponse } from "next/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { events, scheduleEntries, timeSlots } from "@/db/schema";
import { getCurrentHost } from "@/lib/auth";
import { bumpEventVersion } from "@/lib/event-queries";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SlotItemSchema = z.object({
  id: z.string().optional(),
  dayNumber: z.coerce.number().int().min(1).max(30).default(1),
  dayLabel: z.string().trim().min(1).max(60).default("Day 1"),
  startTime: z.string().trim().min(1, "Start time is required.").max(16),
  endTime: z.string().trim().min(1, "End time is required.").max(16),
  label: z.string().trim().max(120).nullable().optional(),
  isBreak: z.boolean().default(false),
  sortOrder: z.coerce.number().int().optional(),
});

const PutSlotsSchema = z.object({
  slots: z.array(SlotItemSchema).max(200),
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
  const parsed = PutSlotsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid time slots payload." },
      { status: 400 }
    );
  }

  const existingSlots = await db
    .select({ id: timeSlots.id })
    .from(timeSlots)
    .where(eq(timeSlots.eventId, eventId));
  const existingIds = new Set(existingSlots.map((s) => s.id));

  const keptIds = new Set<string>();
  for (const item of parsed.data.slots) {
    if (item.id && existingIds.has(item.id)) {
      keptIds.add(item.id);
    }
  }

  const toDelete = [...existingIds].filter((id) => !keptIds.has(id));
  if (toDelete.length > 0) {
    await db
      .delete(timeSlots)
      .where(and(eq(timeSlots.eventId, eventId), inArray(timeSlots.id, toDelete)));
  }

  for (let i = 0; i < parsed.data.slots.length; i++) {
    const item = parsed.data.slots[i];
    const sortOrder = item.sortOrder ?? i;
    const label = (item.label ?? "").trim();

    if (item.id && existingIds.has(item.id)) {
      await db
        .update(timeSlots)
        .set({
          dayNumber: item.dayNumber,
          dayLabel: item.dayLabel,
          startTime: item.startTime,
          endTime: item.endTime,
          label,
          isBreak: item.isBreak,
          sortOrder,
        })
        .where(and(eq(timeSlots.id, item.id), eq(timeSlots.eventId, eventId)));

      if (item.isBreak) {
        await db
          .delete(scheduleEntries)
          .where(
            and(
              eq(scheduleEntries.eventId, eventId),
              eq(scheduleEntries.timeSlotId, item.id)
            )
          );
      }
    } else {
      await db.insert(timeSlots).values({
        eventId,
        dayNumber: item.dayNumber,
        dayLabel: item.dayLabel,
        startTime: item.startTime,
        endTime: item.endTime,
        label,
        isBreak: item.isBreak,
        sortOrder,
      });
    }
  }

  await bumpEventVersion(eventId);

  const updated = await db
    .select()
    .from(timeSlots)
    .where(eq(timeSlots.eventId, eventId))
    .orderBy(asc(timeSlots.dayNumber), asc(timeSlots.sortOrder), asc(timeSlots.startTime));

  return NextResponse.json({
    timeSlots: updated.map((s) => ({
      id: s.id,
      dayNumber: s.dayNumber,
      dayLabel: s.dayLabel,
      startTime: s.startTime,
      endTime: s.endTime,
      label: s.label,
      isBreak: s.isBreak,
      sortOrder: s.sortOrder,
    })),
  });
}
