import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { eventCohosts } from "@/db/schema";
import type { EventCohostDTO } from "@/lib/api-types";
import { createMagicLinkToken, getAppUrl, getCurrentHost } from "@/lib/auth";
import { sendMagicLinkEmail } from "@/lib/email";
import { getEventAccess } from "@/lib/event-access";
import { isProHostEmail } from "@/lib/pro";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_COHOSTS_PER_EVENT = 10;

const InviteCohostSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

async function listEventCohosts(eventId: string): Promise<EventCohostDTO[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(eventCohosts)
    .where(eq(eventCohosts.eventId, eventId))
    .orderBy(asc(eventCohosts.createdAt));

  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    createdAt: row.createdAt.toISOString(),
  }));
}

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

  const access = await getEventAccess(eventId, host);
  if (!access) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }
  if (access.role !== "owner") {
    return NextResponse.json(
      { error: "Only the event owner can invite co-hosts." },
      { status: 403 }
    );
  }

  if (!isProHostEmail(host.email)) {
    return NextResponse.json(
      {
        error:
          "Co-host invites require Campi Pro. Contact contact@campi.fyi to unlock Pro.",
      },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = InviteCohostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid email address." },
      { status: 400 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  if (email === host.email.trim().toLowerCase()) {
    return NextResponse.json(
      { error: "You are already the owner of this event." },
      { status: 400 }
    );
  }

  const existing = await listEventCohosts(eventId);
  const alreadyInvited = existing.some((c) => c.email === email);
  if (!alreadyInvited && existing.length >= MAX_COHOSTS_PER_EVENT) {
    return NextResponse.json(
      { error: `You can invite up to ${MAX_COHOSTS_PER_EVENT} co-hosts per event.` },
      { status: 400 }
    );
  }

  const db = await getDb();
  await db
    .insert(eventCohosts)
    .values({
      eventId,
      email,
      invitedByUserId: host.id,
    })
    .onConflictDoNothing({
      target: [eventCohosts.eventId, eventCohosts.email],
    });

  const { rawToken } = await createMagicLinkToken({
    email,
    purpose: "host_login",
    redirectTo: `/dashboard/events/${eventId}`,
  });

  const appUrl = getAppUrl(req);
  const verifyUrl = new URL("/api/auth/verify", appUrl);
  verifyUrl.searchParams.set("token", rawToken);

  const emailResult = await sendMagicLinkEmail({
    to: email,
    magicUrl: verifyUrl.toString(),
    subject: `You've been invited to co-host ${access.event.title} on Campi`,
    heading: `Co-host ${access.event.title}`,
    ctaLabel: "Open event dashboard",
    description: `You've been invited to co-host ${access.event.title} on Campi. Sign in with the magic link below to manage topics, voting, and the live schedule.`,
  });

  const cohosts = await listEventCohosts(eventId);

  return NextResponse.json({
    ok: true,
    cohosts,
    ...(emailResult.devPreviewUrl ? { devPreviewUrl: emailResult.devPreviewUrl } : {}),
  });
}

export async function DELETE(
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
  if (access.role !== "owner") {
    return NextResponse.json(
      { error: "Only the event owner can remove co-hosts." },
      { status: 403 }
    );
  }

  const url = new URL(req.url);
  const queryId = url.searchParams.get("id")?.trim();
  const body = await req.json().catch(() => null);
  const id =
    typeof body?.id === "string" && body.id.trim()
      ? body.id.trim()
      : queryId || undefined;
  const email =
    typeof body?.email === "string" && body.email.trim()
      ? body.email.trim().toLowerCase()
      : undefined;

  if (!id && !email) {
    return NextResponse.json(
      { error: "Please provide a co-host id or email to remove." },
      { status: 400 }
    );
  }

  const db = await getDb();
  if (id) {
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: "Invalid co-host id." }, { status: 400 });
    }
    await db
      .delete(eventCohosts)
      .where(and(eq(eventCohosts.eventId, eventId), eq(eventCohosts.id, id)));
  } else if (email) {
    await db
      .delete(eventCohosts)
      .where(and(eq(eventCohosts.eventId, eventId), eq(eventCohosts.email, email)));
  }

  const cohosts = await listEventCohosts(eventId);
  return NextResponse.json({ ok: true, cohosts });
}
