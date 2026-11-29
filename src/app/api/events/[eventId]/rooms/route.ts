import { NextResponse } from "next/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { rooms } from "@/db/schema";
import { getCurrentHost } from "@/lib/auth";
import { getEventAccess } from "@/lib/event-access";
import { bumpEventVersion } from "@/lib/event-queries";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MeetingUrlSchema = z
  .string()
  .trim()
  .max(500)
  .nullable()
  .optional()
  .transform((val, ctx) => {
    if (!val) return "";
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(val) && !/^https?:\/\//i.test(val)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Meeting URL must start with http:// or https://.",
      });
      return z.NEVER;
    }
    const candidate = /^https?:\/\//i.test(val) ? val : `https://${val}`;
    try {
      const parsed = new URL(candidate);
      if (
        (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
        !parsed.hostname.includes(".")
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Please enter a valid meeting URL.",
        });
        return z.NEVER;
      }
      return candidate;
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please enter a valid meeting URL.",
      });
      return z.NEVER;
    }
  });

const RoomItemSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Room name is required.").max(100),
  capacity: z.coerce.number().int().min(1).max(10000).default(30),
  locationNote: z.string().trim().max(200).nullable().optional(),
  meetingUrl: MeetingUrlSchema,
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

  const access = await getEventAccess(eventId, host);
  if (!access) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  const db = await getDb();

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
    const meetingUrl = item.meetingUrl ?? "";
    const tags = Array.from(new Set((item.tags ?? []).map((t) => t.trim()).filter(Boolean)));

    if (item.id && existingIds.has(item.id)) {
      await db
        .update(rooms)
        .set({
          name: item.name,
          capacity: item.capacity,
          locationNote,
          meetingUrl,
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
        meetingUrl,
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
      meetingUrl: r.meetingUrl ?? "",
      tags: r.tags ?? [],
      sortOrder: r.sortOrder,
    })),
  });
}
