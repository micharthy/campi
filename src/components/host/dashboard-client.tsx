"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Coffee,
  ExternalLink,
  Loader2,
  LogOut,
  MapPin,
  MessageSquare,
  Monitor,
  Plus,
  Settings2,
  Vote,
  X,
} from "lucide-react";
import type {
  EventPhase,
  HostEventDetailDTO,
  HostEventSummaryDTO,
} from "@/lib/api-types";
import { BrandLogo } from "@/components/ui/brand-logo";

interface DashboardClientProps {
  host: {
    id: string;
    email: string;
    name: string | null;
  };
  initialEvents: HostEventSummaryDTO[];
}

const PHASE_STYLES: Record<EventPhase, { label: string; className: string }> = {
  setup: {
    label: "Setup",
    className: "bg-zinc-100 text-zinc-700 ring-zinc-200",
  },
  submissions: {
    label: "Submissions Open",
    className: "bg-sky-50 text-sky-700 ring-sky-200",
  },
  submissions_and_voting: {
    label: "Proposals & Voting",
    className: "bg-amber-50 text-amber-800 ring-amber-200",
  },
  voting: {
    label: "Voting Live",
    className: "bg-blue-50 text-blue-700 ring-blue-200",
  },
  scheduling: {
    label: "Scheduling",
    className: "bg-zinc-100 text-zinc-900 ring-zinc-300",
  },
  published: {
    label: "Schedule Published",
    className: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  },
};

export function DashboardClient({ host, initialEvents }: DashboardClientProps) {
  const router = useRouter();
  const [events, setEvents] = useState<HostEventSummaryDTO[]>(initialEvents);
  const [signingOut, setSigningOut] = useState(false);

  // Create modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/auth/signin");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setCreateError(null);
    setCreating(true);

    try {
      const timezone =
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : "UTC";

      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          eventDate: eventDate.trim() || undefined,
          location: location.trim() || undefined,
          description: description.trim() || undefined,
          timezone,
        }),
      });

      const data = (await res.json()) as {
        event?: HostEventDetailDTO;
        error?: string;
      };
      if (!res.ok || !data.event) {
        setCreateError(data.error || "Could not create Barcamp.");
        return;
      }

      const created = data.event;
      const summary: HostEventSummaryDTO = {
        id: created.id,
        slug: created.slug,
        title: created.title,
        location: created.location,
        eventDate: created.eventDate,
        phase: created.effective.phase,
        role: created.role,
        schedulePublished: created.schedulePublished,
        topicCount: created.stats.totalTopics,
        pendingCount: created.stats.pendingTopics,
        voteCount: created.stats.totalVotes,
        updatedAt: new Date().toISOString(),
      };
      setEvents((prev) => [summary, ...prev]);
      setModalOpen(false);
      router.push(`/dashboard/events/${created.id}`);
    } catch {
      setCreateError("Network error while creating Barcamp.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-950">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="focus:outline-none">
            <BrandLogo size="md" />
          </Link>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              {host.name && (
                <p className="text-xs font-semibold text-zinc-950">
                  {host.name}
                </p>
              )}
              <p className="font-mono text-[11px] text-zinc-500">
                {host.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 disabled:opacity-60"
            >
              {signingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-blue-600">
              HOST CONSOLE
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-950">
              Your Barcamps
            </h1>
            <p className="mt-1 text-sm text-zinc-600">
              Manage unconference topic pitches, live voting, and room
              schedules.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCreateError(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            New Barcamp
          </button>
        </div>

        {events.length === 0 ? (
          <div className="mt-10 rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-blue-600">
              <Calendar className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-zinc-950">
              No Barcamps yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-600">
              Create your first Barcamp to get a shareable QR code, topic
              proposal form, live voting, and conflict-aware schedule builder.
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Create your first Barcamp
            </button>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => {
              const phaseCfg = PHASE_STYLES[ev.phase] ?? PHASE_STYLES.setup;
              return (
                <div
                  key={ev.id}
                  className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-zinc-300"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${phaseCfg.className}`}
                        >
                          {phaseCfg.label}
                        </span>
                        {ev.role === "cohost" && (
                          <span className="inline-flex items-center rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700 ring-1 ring-inset ring-zinc-200">
                            Co-host
                          </span>
                        )}
                      </div>
                      {ev.pendingCount > 0 && (
                        <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-blue-700 ring-1 ring-inset ring-blue-200">
                          {ev.pendingCount} pending
                        </span>
                      )}
                    </div>

                    <Link
                      href={`/dashboard/events/${ev.id}`}
                      className="mt-3 block text-lg font-semibold tracking-tight text-zinc-950 transition hover:text-blue-600"
                    >
                      {ev.title}
                    </Link>

                    <div className="mt-2 space-y-1 text-xs text-zinc-500">
                      {ev.eventDate && (
                        <p className="flex items-center gap-1.5 font-mono tabular-nums">
                          <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                          {ev.eventDate}
                        </p>
                      )}
                      {ev.location && (
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                          {ev.location}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-zinc-400" />
                        <div>
                          <p className="font-mono text-sm font-semibold tabular-nums text-zinc-950">
                            {ev.topicCount}
                          </p>
                          <p className="text-[11px] text-zinc-500">Topics</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Vote className="h-4 w-4 text-blue-600" />
                        <div>
                          <p className="font-mono text-sm font-semibold tabular-nums text-zinc-950">
                            {ev.voteCount}
                          </p>
                          <p className="text-[11px] text-zinc-500">Votes</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 border-t border-zinc-200 pt-4">
                    <Link
                      href={`/dashboard/events/${ev.id}`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-zinc-950 px-3 py-2 text-xs font-medium text-white transition hover:bg-zinc-800"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      Console
                    </Link>
                    <Link
                      href={`/e/${ev.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open Public Attendee Page"
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Public
                    </Link>
                    <Link
                      href={`/e/${ev.slug}/display`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open Projector Display"
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950"
                    >
                      <Monitor className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Quiet Footer Bar */}
      <footer className="border-t border-zinc-200 py-5">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-zinc-500 sm:flex-row sm:px-6">
          <span className="font-mono text-[11px]">
            campi.fyi · MIT open source
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/privacy"
              className="font-medium text-zinc-500 transition hover:text-blue-600"
            >
              Privacy
            </Link>
            <Link
              href="/imprint"
              className="font-medium text-zinc-500 transition hover:text-blue-600"
            >
              Imprint
            </Link>
            <a
              href="https://buymeacoffee.com/micharthy"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-zinc-500 transition hover:text-blue-600"
            >
              <Coffee className="h-3.5 w-3.5 text-blue-600" />
              Buy me a coffee
            </a>
          </div>
        </div>
      </footer>

      {/* New Barcamp Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-barcamp-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="new-barcamp-title"
                className="text-lg font-semibold text-zinc-950"
              >
                Create a New Barcamp
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Default rooms and time slots will be created automatically—you can
              customize them anytime.
            </p>

            <form onSubmit={handleCreateEvent} className="mt-5 space-y-4">
              {createError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  {createError}
                </div>
              )}

              <div>
                <label
                  htmlFor="event-title"
                  className="block text-xs font-semibold text-zinc-700"
                >
                  Event Title *
                </label>
                <input
                  id="event-title"
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Autumn Tech Barcamp 2026"
                  className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="event-date"
                    className="block text-xs font-semibold text-zinc-700"
                  >
                    Date
                  </label>
                  <input
                    id="event-date"
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-sm text-zinc-950 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="event-location"
                    className="block text-xs font-semibold text-zinc-700"
                  >
                    Location / Venue
                  </label>
                  <input
                    id="event-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Civic Hub, Berlin"
                    className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="event-desc"
                  className="block text-xs font-semibold text-zinc-700"
                >
                  Description
                </label>
                <textarea
                  id="event-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief welcome message or theme for attendees..."
                  className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || !title.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {creating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      Create Barcamp
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
