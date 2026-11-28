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
import { parseEventSettings } from "@/lib/settings";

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
  tags: z.array(z.string().trim().min(1).max(40)).max(10).optional().default([]),
  requiredRoomTags: z.array(z.string().trim().min(1).max(40)).max(10).optional().default([]),
});

export async function POST(
  req: Request,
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

  const settings = parseEventSettings(event.settings);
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

  const { title, description, speakerName, speakerEmail, tags, requiredRoomTags } = parsed.data;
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
