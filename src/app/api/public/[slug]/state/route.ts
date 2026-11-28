import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { events } from "@/db/schema";
import { getVoterForEvent } from "@/lib/auth";
import { loadPublicEventState } from "@/lib/event-queries";
import { parseEventSettings } from "@/lib/settings";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const db = await getDb();

  const [eventRow] = await db
    .select({ id: events.id, settings: events.settings })
    .from(events)
    .where(eq(events.slug, slug))
    .limit(1);

  if (!eventRow) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  if (parseEventSettings(eventRow.settings).visibility === "draft") {
    return NextResponse.json(
      { error: "This event is currently in draft mode." },
      { status: 403 }
    );
  }

  const voter = await getVoterForEvent(eventRow.id);
  const sinceRaw = req.nextUrl.searchParams.get("sinceVersion");
  const sinceVersion =
    sinceRaw !== null && sinceRaw !== "" && Number.isFinite(Number(sinceRaw))
      ? Number(sinceRaw)
      : null;

  const state = await loadPublicEventState(slug, voter?.id ?? null, sinceVersion);
  if (!state) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  return NextResponse.json(state, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
