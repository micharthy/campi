import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { events, sessionFeedback, topics } from "@/db/schema";
import { ensureVoterForEvent, getVoterForEvent, voterCookieName } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { parseEventSettings } from "@/lib/settings";

const FeedbackBodySchema = z.object({
  topicId: z.string().uuid("Invalid topicId."),
  rating: z.number().int().min(1, "Rating must be between 1 and 5.").max(5, "Rating must be between 1 and 5."),
  comment: z.string().trim().max(600, "Comment must be 600 characters or fewer.").optional().default(""),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const ipLimit = await checkRateLimit({
    bucket: "feedback_ip",
    identifier: getClientIp(req),
    limit: 200,
    windowSeconds: 600,
  });
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many feedback submissions right now. Please wait a moment and try again." },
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
  if (!event.schedulePublished || !settings.allowSessionFeedback) {
    return NextResponse.json(
      { error: "Session feedback is not currently open." },
      { status: 403 }
    );
  }

  const existingVoter = await getVoterForEvent(event.id);
  if (existingVoter) {
    const voterLimit = await checkRateLimit({
      bucket: "feedback_voter",
      identifier: existingVoter.id,
      limit: 20,
      windowSeconds: 600,
    });
    if (!voterLimit.allowed) {
      return NextResponse.json(
        { error: "You have submitted too much feedback recently. Please wait a moment." },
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
      { error: "Please verify your email to leave feedback.", code: "EMAIL_VERIFICATION_REQUIRED" },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = FeedbackBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid feedback request." },
      { status: 400 }
    );
  }

  const { topicId, rating, comment } = parsed.data;
  const [topic] = await db
    .select({ id: topics.id, status: topics.status })
    .from(topics)
    .where(and(eq(topics.id, topicId), eq(topics.eventId, event.id)))
    .limit(1);

  if (!topic || topic.status !== "approved") {
    return NextResponse.json(
      { error: "Topic not found or not eligible for feedback." },
      { status: 404 }
    );
  }

  const { voter, newRawToken } = await ensureVoterForEvent(event.id);

  await db
    .insert(sessionFeedback)
    .values({
      eventId: event.id,
      topicId: topic.id,
      voterId: voter.id,
      rating,
      comment,
    })
    .onConflictDoUpdate({
      target: [sessionFeedback.topicId, sessionFeedback.voterId],
      set: {
        rating,
        comment,
        updatedAt: new Date(),
      },
    });

  const res = NextResponse.json({
    ok: true,
    feedback: {
      topicId: topic.id,
      rating,
      comment,
    },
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
