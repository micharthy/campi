import { NextResponse } from "next/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { events, rooms } from "@/db/schema";
import { getCurrentHost } from "@/lib/auth";
import { bumpEventVersion } from "@/lib/event-queries";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const RoomItemSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Room name is required.").max(100),
  capacity: z.coerce.number().int().min(1).max(10000).default(30),
  locationNote: z.string().trim().max(200).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  sortOrder: z.coerce.number().int().optional(),
});

const PutRoomsSchema = z.object({
  rooms: z.array(RoomItemSchema).max(100),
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
  const parsed = PutRoomsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid rooms payload." },
      { status: 400 }
    );
  }

  const existingRooms = await db
    .select({ id: rooms.id })
    .from(rooms)
    .where(eq(rooms.eventId, eventId));
  const existingIds = new Set(existingRooms.map((r) => r.id));

  const keptIds = new Set<string>();
  for (const item of parsed.data.rooms) {
    if (item.id && existingIds.has(item.id)) {
      keptIds.add(item.id);
    }
  }

  const toDelete = [...existingIds].filter((id) => !keptIds.has(id));
  if (toDelete.length > 0) {
    await db
      .delete(rooms)
      .where(and(eq(rooms.eventId, eventId), inArray(rooms.id, toDelete)));
  }

  for (let i = 0; i < parsed.data.rooms.length; i++) {
    const item = parsed.data.rooms[i];
    const sortOrder = item.sortOrder ?? i;
    const locationNote = (item.locationNote ?? "").trim();
    const tags = Array.from(new Set((item.tags ?? []).map((t) => t.trim()).filter(Boolean)));

    if (item.id && existingIds.has(item.id)) {
      await db
        .update(rooms)
        .set({
          name: item.name,
          capacity: item.capacity,
          locationNote,
          tags,
          sortOrder,
        })
        .where(and(eq(rooms.id, item.id), eq(rooms.eventId, eventId)));
    } else {
      await db.insert(rooms).values({
        eventId,
        name: item.name,
        capacity: item.capacity,
        locationNote,
        tags,
        sortOrder,
      });
    }
  }

  await bumpEventVersion(eventId);

  const updated = await db
    .select()
    .from(rooms)
    .where(eq(rooms.eventId, eventId))
    .orderBy(asc(rooms.sortOrder), asc(rooms.name));

  return NextResponse.json({
    rooms: updated.map((r) => ({
      id: r.id,
      name: r.name,
      capacity: r.capacity,
      locationNote: r.locationNote,
      tags: r.tags ?? [],
      sortOrder: r.sortOrder,
    })),
  });
}
