import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { events, rooms, timeSlots } from "@/db/schema";
import { getCurrentHost } from "@/lib/auth";
import { loadHostEventDetail, loadHostEventSummaries } from "@/lib/event-queries";
import {
  DEFAULT_EVENT_SETTINGS,
  EventSettingsSchema,
  createDefaultRooms,
  createDefaultSlots,
} from "@/lib/settings";
import { slugify } from "@/lib/utils";

const CreateEventSchema = z.object({
  title: z.string().trim().min(2, "Event title must be at least 2 characters.").max(120),
  description: z.string().trim().max(2000).optional().default(""),
  location: z.string().trim().max(200).optional().default(""),
  eventDate: z.string().trim().max(32).optional().default(""),
  timezone: z.string().trim().max(64).optional().default("UTC"),
  slug: z.string().trim().max(64).optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});

async function ensureUniqueSlug(desired: string): Promise<string> {
  const db = await getDb();
  const base = slugify(desired);

  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const [existing] = await db
      .select({ id: events.id })
      .from(events)
      .where(eq(events.slug, candidate))
      .limit(1);
    if (!existing) {
      return candidate;
    }
  }

  return `${base}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function GET() {
  const host = await getCurrentHost();
  if (!host) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const list = await loadHostEventSummaries(host.id, host.email);
  return NextResponse.json({ events: list });
}

export async function POST(req: Request) {
  const host = await getCurrentHost();
  if (!host) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = CreateEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid event payload." },
      { status: 400 }
    );
  }

  const { title, description, location, eventDate, timezone, slug, settings: rawSettings } =
    parsed.data;

  const settingsParsed = EventSettingsSchema.safeParse({
    ...DEFAULT_EVENT_SETTINGS,
    ...(rawSettings ?? {}),
  });
  if (!settingsParsed.success) {
    return NextResponse.json(
      { error: settingsParsed.error.issues[0]?.message || "Invalid event settings." },
      { status: 400 }
    );
  }
  const settings = settingsParsed.data;
  const uniqueSlug = await ensureUniqueSlug(slug?.trim() || title);

  const db = await getDb();
  const [created] = await db
    .insert(events)
    .values({
      hostId: host.id,
      slug: uniqueSlug,
      title,
      description,
      location,
      eventDate,
      timezone,
      settings,
      submissionsOpen: settings.allowAttendeeSubmissions,
      votingOpen: settings.votingAvailability === "always_open",
      schedulePublished: false,
    })
    .returning();

  const defaultRooms = createDefaultRooms();
  if (defaultRooms.length > 0) {
    await db.insert(rooms).values(
      defaultRooms.map((r, idx) => ({
        eventId: created.id,
        name: r.name,
        capacity: r.capacity,
        locationNote: r.locationNote ?? "",
        tags: r.tags ?? [],
        sortOrder: r.sortOrder ?? idx,
      }))
    );
  }

  const defaultSlots = createDefaultSlots(
    settings.defaultSessionDurationMinutes,
    settings.defaultBreakDurationMinutes
  );
  if (defaultSlots.length > 0) {
    await db.insert(timeSlots).values(
      defaultSlots.map((s, idx) => ({
        eventId: created.id,
        dayNumber: s.dayNumber,
        dayLabel: s.dayLabel,
        startTime: s.startTime,
        endTime: s.endTime,
        label: s.label ?? "",
        isBreak: s.isBreak,
        sortOrder: s.sortOrder ?? idx,
      }))
    );
  }

  const detail = await loadHostEventDetail(created.id, host.id, host.email);
  return NextResponse.json({ event: detail }, { status: 201 });
}
