import { NextResponse } from "next/server";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { events, users } from "@/db/schema";
import { getCurrentHost } from "@/lib/auth";
import { getEventAccess } from "@/lib/event-access";
import { loadHostEventDetail } from "@/lib/event-queries";
import { isProHostEmail } from "@/lib/pro";
import { EventSettingsSchema, parseEventSettings } from "@/lib/settings";
import { slugify } from "@/lib/utils";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PatchEventSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  location: z.string().trim().max(200).optional(),
  eventDate: z.string().trim().max(32).optional(),
  timezone: z.string().trim().max(64).optional(),
  slug: z.string().trim().min(2).max(64).optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
  submissionsOpen: z.boolean().optional(),
  submissionsCloseAt: z.string().nullable().optional(),
  votingOpen: z.boolean().optional(),
  votingClosesAt: z.string().nullable().optional(),
  schedulePublished: z.boolean().optional(),
  action: z.enum(["start_voting_timer", "extend_voting_timer"]).optional(),
  durationMinutes: z.coerce.number().int().min(1).max(1440).optional(),
  addMinutes: z.coerce.number().int().min(1).max(240).optional(),
});

function parseOptionalDate(
  input: string | null | undefined,
  fallback: Date | null
): Date | null {
  if (input === undefined) return fallback;
  if (input === null || input === "") return null;
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return fallback;
  return d;
}

export async function GET(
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

  const detail = await loadHostEventDetail(eventId, host.id, host.email);
  if (!detail) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  return NextResponse.json({ event: detail });
}

export async function PATCH(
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
  const existing = access.event;
  const db = await getDb();

  const body = await req.json().catch(() => null);
  const parsed = PatchEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid event update." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const currentSettings = parseEventSettings(existing.settings);

  let nextSettings = currentSettings;
  if (data.settings) {
    const merged = EventSettingsSchema.safeParse({
      ...currentSettings,
      ...data.settings,
    });
    if (!merged.success) {
      return NextResponse.json(
        { error: merged.error.issues[0]?.message || "Invalid event settings." },
        { status: 400 }
      );
    }
    nextSettings = merged.data;
    let ownerEmail: string | null = host.email;
    if (access.role !== "owner") {
      const [ownerRow] = await db
        .select({ email: users.email })
        .from(users)
        .where(eq(users.id, existing.hostId))
        .limit(1);
      ownerEmail = ownerRow?.email ?? null;
    }
    if (!isProHostEmail(ownerEmail)) {
      nextSettings = {
        ...nextSettings,
        brandAccentColor: "#2563EB",
        brandLogoUrl: null,
        hideCampiBranding: false,
      };
    }
  }

  let nextSlug = existing.slug;
  if (data.slug !== undefined) {
    const normalized = slugify(data.slug);
    if (normalized !== existing.slug) {
      const [conflict] = await db
        .select({ id: events.id })
        .from(events)
        .where(and(eq(events.slug, normalized), ne(events.id, existing.id)))
        .limit(1);
      if (conflict) {
        return NextResponse.json(
          { error: "That event URL slug is already in use." },
          { status: 409 }
        );
      }
      nextSlug = normalized;
    }
  }

  let nextSubmissionsOpen = data.submissionsOpen ?? existing.submissionsOpen;
  const nextSubmissionsCloseAt = parseOptionalDate(
    data.submissionsCloseAt,
    existing.submissionsCloseAt
  );
  let nextVotingOpen = data.votingOpen ?? existing.votingOpen;
  let nextVotingClosesAt = parseOptionalDate(
    data.votingClosesAt,
    existing.votingClosesAt
  );
  const nextSchedulePublished = data.schedulePublished ?? existing.schedulePublished;

  if (data.action === "start_voting_timer") {
    const minutes = data.durationMinutes ?? nextSettings.defaultVotingDurationMinutes;
    nextVotingOpen = true;
    nextVotingClosesAt = new Date(Date.now() + minutes * 60 * 1000);
    if (nextSettings.votingAvailability === "after_submissions") {
      nextSubmissionsOpen = false;
    }
  } else if (data.action === "extend_voting_timer") {
    const addMinutes = data.addMinutes ?? 5;
    const nowMs = Date.now();
    const baseMs =
      nextVotingClosesAt && nextVotingClosesAt.getTime() > nowMs
        ? nextVotingClosesAt.getTime()
        : nowMs;
    nextVotingClosesAt = new Date(baseMs + addMinutes * 60 * 1000);
    nextVotingOpen = true;
  }

  await db
    .update(events)
    .set({
      title: data.title ?? existing.title,
      description: data.description ?? existing.description,
      location: data.location ?? existing.location,
      eventDate: data.eventDate ?? existing.eventDate,
      timezone: data.timezone ?? existing.timezone,
      slug: nextSlug,
      settings: nextSettings,
      submissionsOpen: nextSubmissionsOpen,
      submissionsCloseAt: nextSubmissionsCloseAt,
      votingOpen: nextVotingOpen,
      votingClosesAt: nextVotingClosesAt,
      schedulePublished: nextSchedulePublished,
      version: sql`${events.version} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(events.id, eventId));

  const detail = await loadHostEventDetail(eventId, host.id, host.email);
  return NextResponse.json({ event: detail });
}

export async function DELETE(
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
  const deleted = await db
    .delete(events)
    .where(and(eq(events.id, eventId), eq(events.hostId, host.id)))
    .returning();

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
