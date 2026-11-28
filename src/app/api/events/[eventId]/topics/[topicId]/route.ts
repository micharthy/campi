import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { events, scheduleEntries, topics, votes } from "@/db/schema";
import { getCurrentHost, normalizeSpeakerKey } from "@/lib/auth";
import { bumpEventVersion } from "@/lib/event-queries";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SpeakerUrlSchema = z
  .string()
  .trim()
  .max(300, "Speaker URL must be 300 characters or fewer.")
  .transform((val, ctx) => {
    if (!val) return "";
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(val) && !/^https?:\/\//i.test(val)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Speaker URL must start with http:// or https://.",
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
          message: "Please enter a valid speaker URL.",
        });
        return z.NEVER;
      }
      if (candidate.length > 300) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Speaker URL must be 300 characters or fewer.",
        });
        return z.NEVER;
      }
      return candidate;
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please enter a valid speaker URL.",
      });
      return z.NEVER;
    }
  });

const PatchTopicSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  description: z.string().trim().max(2000).optional(),
  speakerName: z.string().trim().max(100).optional(),
  speakerEmail: z
    .string()
    .trim()
    .email("Invalid speaker email.")
    .or(z.literal(""))
    .nullable()
    .optional(),
  speakerTagline: z.string().trim().max(120).optional(),
  speakerUrl: SpeakerUrlSchema.optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
  requiredRoomTags: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ eventId: string; topicId: string }> }
) {
  const host = await getCurrentHost();
  if (!host) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { eventId, topicId } = await context.params;
  if (!UUID_RE.test(eventId) || !UUID_RE.test(topicId)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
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

  const [existing] = await db
    .select()
    .from(topics)
    .where(and(eq(topics.id, topicId), eq(topics.eventId, eventId)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Topic not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = PatchTopicSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid topic update." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const nextSpeakerName = data.speakerName ?? existing.speakerName;
  const nextSpeakerEmail =
    data.speakerEmail !== undefined
      ? data.speakerEmail?.trim()
        ? data.speakerEmail.trim().toLowerCase()
        : null
      : existing.speakerEmail;

  const [updated] = await db
    .update(topics)
    .set({
      title: data.title ?? existing.title,
      description: data.description ?? existing.description,
      speakerName: nextSpeakerName,
      speakerEmail: nextSpeakerEmail,
      speakerTagline: data.speakerTagline ?? existing.speakerTagline,
      speakerUrl: data.speakerUrl ?? existing.speakerUrl,
      speakerKey: normalizeSpeakerKey(nextSpeakerName, nextSpeakerEmail),
      tags: data.tags !== undefined ? Array.from(new Set(data.tags)) : existing.tags,
      requiredRoomTags:
        data.requiredRoomTags !== undefined
          ? Array.from(new Set(data.requiredRoomTags))
          : existing.requiredRoomTags,
      status: data.status ?? existing.status,
      updatedAt: new Date(),
    })
    .where(and(eq(topics.id, topicId), eq(topics.eventId, eventId)))
    .returning();

  if (updated.status === "rejected") {
    await db
      .delete(scheduleEntries)
      .where(and(eq(scheduleEntries.eventId, eventId), eq(scheduleEntries.topicId, topicId)));
  }

  await bumpEventVersion(eventId);

  const [voteRow] = await db
    .select({ value: count() })
    .from(votes)
    .where(eq(votes.topicId, topicId));

  return NextResponse.json({
    topic: {
      id: updated.id,
      title: updated.title,
      description: updated.description,
      speakerName: updated.speakerName,
      speakerEmail: updated.speakerEmail,
      speakerTagline: updated.speakerTagline ?? "",
      speakerUrl: updated.speakerUrl ?? "",
      tags: updated.tags ?? [],
      requiredRoomTags: updated.requiredRoomTags ?? [],
      status: updated.status as "pending" | "approved" | "rejected",
      voteCount: Number(voteRow?.value ?? 0),
      createdAt: updated.createdAt.toISOString(),
    },
  });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ eventId: string; topicId: string }> }
) {
  const host = await getCurrentHost();
  if (!host) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { eventId, topicId } = await context.params;
  if (!UUID_RE.test(eventId) || !UUID_RE.test(topicId)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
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

  const deleted = await db
    .delete(topics)
    .where(and(eq(topics.id, topicId), eq(topics.eventId, eventId)))
    .returning();

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Topic not found." }, { status: 404 });
  }

  await bumpEventVersion(eventId);

  return NextResponse.json({ ok: true });
}
