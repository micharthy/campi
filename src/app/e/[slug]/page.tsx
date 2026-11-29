import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { Calendar, Clock, MapPin } from "lucide-react";
import { getDb } from "@/db";
import { events } from "@/db/schema";
import { getVoterForEvent } from "@/lib/auth";
import { loadPublicEventState } from "@/lib/event-queries";
import { parseEventSettings } from "@/lib/settings";
import { AttendeeApp } from "@/components/public/attendee-app";
import { BrandLogo } from "@/components/ui/brand-logo";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ propose?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const db = await getDb();
  const [event] = await db
    .select({
      title: events.title,
      description: events.description,
      settings: events.settings,
    })
    .from(events)
    .where(eq(events.slug, slug))
    .limit(1);

  if (!event) {
    return { title: "Event Not Found — Campi" };
  }

  const settings = parseEventSettings(event.settings);
  const isPublic = settings.visibility === "public";
  const description =
    event.description ||
    `Propose topics, vote on sessions, and view the live schedule for ${event.title} on Campi.`;

  return {
    title: event.title,
    description,
    alternates: {
      canonical: `/e/${slug}`,
    },
    robots: isPublic ? { index: true, follow: true } : { index: false, follow: false },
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
    .select({
      id: events.id,
      title: events.title,
      location: events.location,
      eventDate: events.eventDate,
      settings: events.settings,
    })
    .from(events)
    .where(eq(events.slug, slug))
    .limit(1);

  if (!event) {
    notFound();
  }

  const settings = parseEventSettings(event.settings);
  if (settings.visibility === "draft") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 py-12 text-zinc-950">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-xs">
          {!settings.hideCampiBranding && (
            <div className="mb-6 flex justify-center">
              <Link href="/">
                <BrandLogo size="sm" />
              </Link>
            </div>
          )}
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-500">
            <Clock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-zinc-950">
            {event.title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            This Barcamp is still being set up by the organizer and isn&apos;t
            open to attendees yet. Check back soon!
          </p>
          {(event.eventDate || event.location) && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-zinc-500">
              {event.eventDate && (
                <span className="inline-flex items-center gap-1 font-mono">
                  <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                  {event.eventDate}
                </span>
              )}
              {event.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                  {event.location}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  const voter = await getVoterForEvent(event.id);
  const initialState = await loadPublicEventState(slug, voter?.id ?? null);

  if (!initialState) {
    notFound();
  }

  const baseUrl = (process.env.APP_URL || "https://www.campi.fyi").replace(/\/+$/, "");
  const eventJsonLd =
    settings.visibility === "public"
      ? {
          "@context": "https://schema.org",
          "@type": "Event",
          name: initialState.event.title,
          description: initialState.event.description || undefined,
          startDate: initialState.event.eventDate || undefined,
          eventAttendanceMode:
            settings.eventFormat === "virtual"
              ? "https://schema.org/OnlineEventAttendanceMode"
              : settings.eventFormat === "hybrid"
              ? "https://schema.org/MixedEventAttendanceMode"
              : "https://schema.org/OfflineEventAttendanceMode",
          url: `${baseUrl}/e/${slug}`,
          ...(initialState.event.location
            ? {
                location: {
                  "@type": "Place",
                  name: initialState.event.location,
                },
              }
            : {}),
        }
      : null;

  return (
    <>
      {eventJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(eventJsonLd) }}
        />
      )}
      <AttendeeApp
        initialState={initialState}
        initialOpenPropose={sp.propose === "1"}
      />
    </>
  );
}
