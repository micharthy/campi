import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { events, topics, votes } from "@/db/schema";
import { getVoterForEvent, normalizeSpeakerKey } from "@/lib/auth";
import { bumpEventVersion } from "@/lib/event-queries";
import { computeEventEffectiveState } from "@/lib/event-state";
import { parseEventSettings } from "@/lib/settings";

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

const PatchPublicTopicSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  description: z.string().trim().max(2000).optional(),
  speakerName: z.string().trim().max(100).optional(),
  speakerEmail: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .or(z.literal(""))
    .nullable()
    .optional(),
  speakerTagline: z.string().trim().max(120).optional(),
  speakerUrl: SpeakerUrlSchema.optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
  requiredRoomTags: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ slug: string; topicId: string }> }
) {
  const { slug, topicId } = await context.params;
  if (!UUID_RE.test(topicId)) {
    return NextResponse.json({ error: "Topic not found." }, { status: 404 });
  }

  const db = await getDb();
  const [event] = await db
    .select()
    .from(events)
    .where(eq(events.slug, slug))
    .limit(1);

  if (!event) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  const settings = parseEventSettings(event.settings);
  const effective = computeEventEffectiveState({
    settings,
    submissionsOpen: event.submissionsOpen,
    submissionsCloseAt: event.submissionsCloseAt,
    votingOpen: event.votingOpen,
    votingClosesAt: event.votingClosesAt,
    schedulePublished: event.schedulePublished,
  });

  if (!effective.submissionsOpen) {
    return NextResponse.json(
      { error: "Submissions are closed; topics can no longer be edited." },
      { status: 403 }
    );
  }

  const voter = await getVoterForEvent(event.id);
  if (!voter) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const [existing] = await db
    .select()
    .from(topics)
    .where(and(eq(topics.id, topicId), eq(topics.eventId, event.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Topic not found." }, { status: 404 });
  }

  if (existing.submittedByVoterId !== voter.id) {
    return NextResponse.json(
      { error: "You can only edit topics that you submitted." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = PatchPublicTopicSchema.safeParse(body);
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
      updatedAt: new Date(),
    })
    .where(and(eq(topics.id, topicId), eq(topics.eventId, event.id)))
    .returning();

  await bumpEventVersion(event.id);

  const showVotes = event.schedulePublished || settings.showVoteCountsDuringVoting;
  let voteCount: number | null = null;
  if (showVotes) {
    const [voteRow] = await db
      .select({ value: count() })
      .from(votes)
      .where(eq(votes.topicId, topicId));
    voteCount = Number(voteRow?.value ?? 0);
  }

  return NextResponse.json({
    topic: {
      id: updated.id,
      title: updated.title,
      description: updated.description,
      speakerName: updated.speakerName,
      speakerTagline: updated.speakerTagline ?? "",
      speakerUrl: updated.speakerUrl ?? "",
      tags: updated.tags ?? [],
      requiredRoomTags: updated.requiredRoomTags ?? [],
      status: updated.status as "pending" | "approved" | "rejected",
      voteCount,
      isMine: true,
      createdAt: updated.createdAt.toISOString(),
    },
  });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ slug: string; topicId: string }> }
) {
  const { slug, topicId } = await context.params;
  if (!UUID_RE.test(topicId)) {
    return NextResponse.json({ error: "Topic not found." }, { status: 404 });
  }

  const db = await getDb();
  const [event] = await db
    .select()
    .from(events)
    .where(eq(events.slug, slug))
    .limit(1);

  if (!event) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  const settings = parseEventSettings(event.settings);
  const effective = computeEventEffectiveState({
    settings,
    submissionsOpen: event.submissionsOpen,
    submissionsCloseAt: event.submissionsCloseAt,
    votingOpen: event.votingOpen,
    votingClosesAt: event.votingClosesAt,
    schedulePublished: event.schedulePublished,
  });

  if (!effective.submissionsOpen) {
    return NextResponse.json(
      { error: "Submissions are closed; topics can no longer be deleted." },
      { status: 403 }
    );
  }

  const voter = await getVoterForEvent(event.id);
  if (!voter) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const [existing] = await db
    .select({ id: topics.id, submittedByVoterId: topics.submittedByVoterId })
    .from(topics)
    .where(and(eq(topics.id, topicId), eq(topics.eventId, event.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Topic not found." }, { status: 404 });
  }

  if (existing.submittedByVoterId !== voter.id) {
    return NextResponse.json(
      { error: "You can only delete topics that you submitted." },
      { status: 403 }
    );
  }

  await db.delete(topics).where(and(eq(topics.id, topicId), eq(topics.eventId, event.id)));
  await bumpEventVersion(event.id);

  return NextResponse.json({ ok: true });
}
