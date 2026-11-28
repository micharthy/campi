import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { events, topics } from "@/db/schema";
import { getCurrentHost, normalizeSpeakerKey } from "@/lib/auth";
import { bumpEventVersion } from "@/lib/event-queries";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  const { title, description, speakerName, speakerEmail, tags, requiredRoomTags } = parsed.data;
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
