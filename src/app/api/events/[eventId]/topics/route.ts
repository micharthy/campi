import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { events, topics } from "@/db/schema";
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

const CreateTopicSchema = z.object({
  title: z.string().trim().min(2, "Topic title is required.").max(140),
  description: z.string().trim().max(2000).optional().default(""),
  speakerName: z.string().trim().max(100).optional().default(""),
  speakerEmail: z
    .string()
    .trim()
    .email("Invalid speaker email.")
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
  const parsed = CreateTopicSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid topic data." },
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
  const cleanEmail = speakerEmail?.trim() ? speakerEmail.trim().toLowerCase() : null;
  const speakerKey = normalizeSpeakerKey(speakerName, cleanEmail);

  const [created] = await db
    .insert(topics)
    .values({
      eventId,
      title,
      description,
      speakerName,
      speakerEmail: cleanEmail,
      speakerTagline,
      speakerUrl,
      speakerKey,
      tags: Array.from(new Set(tags)),
      requiredRoomTags: Array.from(new Set(requiredRoomTags)),
      status: "approved",
    })
    .returning();

  await bumpEventVersion(eventId);

  return NextResponse.json(
    {
      topic: {
        id: created.id,
        title: created.title,
        description: created.description,
        speakerName: created.speakerName,
        speakerEmail: created.speakerEmail,
        speakerTagline: created.speakerTagline ?? "",
        speakerUrl: created.speakerUrl ?? "",
        tags: created.tags ?? [],
        requiredRoomTags: created.requiredRoomTags ?? [],
        status: created.status as "pending" | "approved" | "rejected",
        voteCount: 0,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
