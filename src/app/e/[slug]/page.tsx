import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { events } from "@/db/schema";
import { getVoterForEvent } from "@/lib/auth";
import { loadPublicEventState } from "@/lib/event-queries";
import { AttendeeApp } from "@/components/public/attendee-app";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ propose?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const db = await getDb();
  const [event] = await db
    .select({ title: events.title, description: events.description })
    .from(events)
    .where(eq(events.slug, slug))
    .limit(1);

  if (!event) {
    return { title: "Event Not Found — Campi" };
  }

  const description =
    event.description ||
    `Propose topics, vote on sessions, and view the live schedule for ${event.title} on Campi.`;

  return {
    title: event.title,
    description,
    openGraph: {
      title: `${event.title} · Campi`,
      description,
      url: `/e/${slug}`,
      type: "website",
    },
    twitter: {
      card: "summary",
      title: `${event.title} · Campi`,
      description,
    },
  };
}

export default async function PublicEventPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const sp = await searchParams;

  const db = await getDb();
  const [event] = await db
    .select({ id: events.id })
    .from(events)
    .where(eq(events.slug, slug))
    .limit(1);

  if (!event) {
    notFound();
  }

  const voter = await getVoterForEvent(event.id);
  const initialState = await loadPublicEventState(slug, voter?.id ?? null);

  if (!initialState) {
    notFound();
  }

  return (
    <AttendeeApp
      initialState={initialState}
      initialOpenPropose={sp.propose === "1"}
    />
  );
}
