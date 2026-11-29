import { NextResponse } from "next/server";
import { and, count, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { events, topics } from "@/db/schema";
import {
  ensureVoterForEvent,
  getVoterForEvent,
  normalizeSpeakerKey,
  voterCookieName,
} from "@/lib/auth";
import { bumpEventVersion } from "@/lib/event-queries";
import { computeEventEffectiveState } from "@/lib/event-state";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { parseEventSettings } from "@/lib/settings";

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

const PublicTopicSchema = z.object({
  title: z.string().trim().min(2, "Topic title must be at least 2 characters.").max(140),
  description: z.string().trim().max(2000).optional().default(""),
  speakerName: z.string().trim().max(100).optional().default(""),
  speakerEmail: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .or(z.literal(""))
    .nullable()
    .optional(),
  speakerTagline: z.string().trim().max(120).optional().default(""),
  speakerUrl: SpeakerUrlSchema.optional().default(""),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).optional().default([]),
  requiredRoomTags: z.array(z.string().trim().min(1).max(40)).max(10).optional().default([]),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const ipLimit = await checkRateLimit({
    bucket: "topic_ip",
    identifier: getClientIp(req),
    limit: 120,
    windowSeconds: 600,
  });
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many topic submissions right now. Please wait a moment and try again." },
      {
        status: 429,
        headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
      }
    );
  }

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

  const settings = parseEventSettings(event.settings);
  if (settings.visibility === "draft") {
    return NextResponse.json(
      { error: "This event is currently in draft mode." },
      { status: 403 }
    );
  }
  const effective = computeEventEffectiveState({
    settings,
    submissionsOpen: event.submissionsOpen,
    submissionsCloseAt: event.submissionsCloseAt,
    votingOpen: event.votingOpen,
    votingClosesAt: event.votingClosesAt,
    schedulePublished: event.schedulePublished,
  });

  if (!effective.submissionsOpen || !settings.allowAttendeeSubmissions) {
    return NextResponse.json(
      { error: "Topic submissions are currently closed." },
      { status: 403 }
    );
  }

  const existingVoter = await getVoterForEvent(event.id);
  if (existingVoter) {
    const voterLimit = await checkRateLimit({
      bucket: "topic_voter",
      identifier: existingVoter.id,
      limit: 10,
      windowSeconds: 600,
    });
    if (!voterLimit.allowed) {
      return NextResponse.json(
        { error: "You have submitted too many topics recently. Please wait a moment." },
        {
          status: 429,
          headers: { "Retry-After": String(voterLimit.retryAfterSeconds) },
        }
      );
    }
  }
  if (settings.joinCode && !existingVoter?.joinCodeVerified) {
    return NextResponse.json(
      { error: "Please enter the event join code first.", code: "JOIN_CODE_REQUIRED" },
      { status: 403 }
    );
  }

  if (settings.voterAuthMode === "email_magic_link" && !existingVoter?.verified) {
    return NextResponse.json(
      {
        error: "Please verify your email to submit a topic.",
        code: "EMAIL_VERIFICATION_REQUIRED",
      },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = PublicTopicSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid topic submission." },
      { status: 400 }
    );
  }

  const {
    title,
    description,
    speakerName,
    speakerEmail,
    speakerTagline,
    speakerUrl,
    tags,
    requiredRoomTags,
  } = parsed.data;
  const { voter, newRawToken } = await ensureVoterForEvent(event.id, {
    displayName: speakerName || undefined,
  });

  if (settings.maxTopicsPerAttendee !== null) {
    const [submittedRow] = await db
      .select({ value: count() })
      .from(topics)
      .where(
        and(
          eq(topics.eventId, event.id),
          eq(topics.submittedByVoterId, voter.id),
          ne(topics.status, "rejected")
        )
      );

    if (Number(submittedRow?.value ?? 0) >= settings.maxTopicsPerAttendee) {
      return NextResponse.json(
        {
          error: `You can submit at most ${settings.maxTopicsPerAttendee} topic${
            settings.maxTopicsPerAttendee === 1 ? "" : "s"
          } for this event.`,
        },
        { status: 400 }
      );
    }
  }

  const cleanEmail = speakerEmail?.trim() ? speakerEmail.trim().toLowerCase() : null;
  const status = settings.requireTopicApproval ? "pending" : "approved";

  const [created] = await db
    .insert(topics)
    .values({
      eventId: event.id,
      title,
      description,
      speakerName,
      speakerEmail: cleanEmail,
      speakerTagline,
      speakerUrl,
      speakerKey: normalizeSpeakerKey(speakerName, cleanEmail),
      tags: Array.from(new Set(tags)),
      requiredRoomTags: Array.from(new Set(requiredRoomTags)),
      status,
      submittedByVoterId: voter.id,
    })
    .returning();

  await bumpEventVersion(event.id);

  const showVotes = event.schedulePublished || settings.showVoteCountsDuringVoting;

  const res = NextResponse.json(
    {
      topic: {
        id: created.id,
        title: created.title,
        description: created.description,
        speakerName: created.speakerName,
        speakerTagline: created.speakerTagline ?? "",
        speakerUrl: created.speakerUrl ?? "",
        tags: created.tags ?? [],
        requiredRoomTags: created.requiredRoomTags ?? [],
        status: created.status as "pending" | "approved" | "rejected",
        voteCount: showVotes ? 0 : null,
        isMine: true,
        hasVoted: false,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );

  if (newRawToken) {
    res.cookies.set(voterCookieName(event.id), newRawToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  return res;
}
