import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { events, topics, votes } from "@/db/schema";
import { ensureVoterForEvent, getVoterForEvent, voterCookieName } from "@/lib/auth";
import { bumpEventVersion } from "@/lib/event-queries";
import { computeEventEffectiveState } from "@/lib/event-state";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { parseEventSettings } from "@/lib/settings";

const VoteBodySchema = z.object({
  topicId: z.string().uuid("Invalid topicId."),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const ipLimit = await checkRateLimit({
    bucket: "vote_ip",
    identifier: getClientIp(req),
    limit: 600,
    windowSeconds: 60,
  });
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many voting requests right now. Please wait a moment and try again." },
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

  if (!effective.votingOpen) {
    return NextResponse.json(
      { error: "Voting is currently closed." },
      { status: 403 }
    );
  }

  const existingVoter = await getVoterForEvent(event.id);
  if (existingVoter) {
    const voterLimit = await checkRateLimit({
      bucket: "vote_voter",
      identifier: existingVoter.id,
      limit: 40,
      windowSeconds: 60,
    });
    if (!voterLimit.allowed) {
      return NextResponse.json(
        { error: "You are voting too quickly. Please wait a few seconds." },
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
      { error: "Please verify your email to vote.", code: "EMAIL_VERIFICATION_REQUIRED" },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = VoteBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid vote request." },
      { status: 400 }
    );
  }

  const { topicId } = parsed.data;
  const [topic] = await db
    .select({ id: topics.id, status: topics.status })
    .from(topics)
    .where(and(eq(topics.id, topicId), eq(topics.eventId, event.id)))
    .limit(1);

  if (!topic || topic.status !== "approved") {
    return NextResponse.json(
      { error: "Topic not found or not open for voting." },
      { status: 404 }
    );
  }

  const { voter, newRawToken } = await ensureVoterForEvent(event.id);

  const [existingVote] = await db
    .select({ id: votes.id })
    .from(votes)
    .where(and(eq(votes.topicId, topic.id), eq(votes.voterId, voter.id)))
    .limit(1);

  let voted: boolean;

  if (existingVote) {
    await db.delete(votes).where(eq(votes.id, existingVote.id));
    voted = false;
  } else {
    if (settings.voteLimitMode === "fixed") {
      const [voterVoteCount] = await db
        .select({ value: count() })
        .from(votes)
        .where(and(eq(votes.eventId, event.id), eq(votes.voterId, voter.id)));

      if (Number(voterVoteCount?.value ?? 0) >= settings.maxVotesPerVoter) {
        return NextResponse.json(
          {
            error: `You have reached the limit of ${settings.maxVotesPerVoter} vote${
              settings.maxVotesPerVoter === 1 ? "" : "s"
            }. Remove a vote to pick another topic.`,
          },
          { status: 400 }
        );
      }
    }

    await db.insert(votes).values({
      eventId: event.id,
      topicId: topic.id,
      voterId: voter.id,
    });
    voted = true;
  }

  await bumpEventVersion(event.id);

  const currentVotes = await db
    .select({ topicId: votes.topicId })
    .from(votes)
    .where(and(eq(votes.eventId, event.id), eq(votes.voterId, voter.id)));
  const votedTopicIds = currentVotes.map((v) => v.topicId);

  const votesRemaining =
    settings.voteLimitMode === "fixed"
      ? Math.max(0, settings.maxVotesPerVoter - votedTopicIds.length)
      : null;

  let voteCount: number | null = null;
  if (event.schedulePublished || settings.showVoteCountsDuringVoting) {
    const [topicVoteRow] = await db
      .select({ value: count() })
      .from(votes)
      .where(eq(votes.topicId, topic.id));
    voteCount = Number(topicVoteRow?.value ?? 0);
  }

  const res = NextResponse.json({
    voted,
    voteCount,
    votedTopicIds,
    votesRemaining,
  });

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
