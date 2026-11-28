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
    className: "bg-stone-100 text-stone-700 ring-stone-200",
  },
  submissions: {
    label: "Submissions Open",
    className: "bg-[#FBF2EE] text-[#B83E1C] ring-[#E8C8BC]",
  },
  submissions_and_voting: {
    label: "Proposals & Voting",
    className: "bg-[#FDF8E7] text-amber-900 ring-[#E6D7A3]",
  },
  voting: {
    label: "Voting Live",
    className: "bg-[#FBF2EE] text-[#D94E28] ring-[#E8C8BC]",
  },
  scheduling: {
    label: "Scheduling",
    className: "bg-stone-100 text-[#161614] ring-stone-300",
  },
  published: {
    label: "Schedule Published",
    className: "bg-[#F2F6F0] text-[#264E36] ring-[#D2E0CC]",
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
    <div className="flex min-h-screen flex-col bg-[#FAF9F5] text-[#161614]">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[#E5E2DC] bg-[#FAF9F5]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="focus:outline-none">
            <BrandLogo size="md" />
          </Link>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              {host.name && (
                <p className="text-xs font-semibold text-[#161614]">
                  {host.name}
                </p>
              )}
              <p className="font-mono text-[11px] text-stone-500">
                {host.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:border-stone-400 hover:text-[#161614] disabled:opacity-60"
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
        <div className="flex flex-col gap-4 border-b border-[#E5E2DC] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#D94E28]">
              HOST CONSOLE
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#161614]">
              Your Barcamps
            </h1>
            <p className="mt-1 text-sm text-stone-600">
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
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#161614] px-4 py-2.5 text-sm font-medium text-[#FAF9F5] transition hover:bg-stone-800"
          >
            <Plus className="h-4 w-4" />
            New Barcamp
          </button>
        </div>

        {events.length === 0 ? (
          <div className="mt-10 rounded-xl border border-dashed border-[#D6D1C7] bg-white p-12 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-[#E5E2DC] bg-[#FAF9F5] text-[#D94E28]">
              <Calendar className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-[#161614]">
              No Barcamps yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-600">
              Create your first Barcamp to get a shareable QR code, topic
              proposal form, live voting, and conflict-aware schedule builder.
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#161614] px-5 py-2.5 text-sm font-medium text-[#FAF9F5] transition hover:bg-stone-800"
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
                  className="flex flex-col justify-between rounded-xl border border-[#E5E2DC] bg-white p-5 transition hover:border-stone-400"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${phaseCfg.className}`}
                      >
                        {phaseCfg.label}
                      </span>
                      {ev.pendingCount > 0 && (
                        <span className="inline-flex items-center rounded-md bg-[#FBF2EE] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#D94E28] ring-1 ring-inset ring-[#E8C8BC]">
                          {ev.pendingCount} pending
                        </span>
                      )}
                    </div>

                    <Link
                      href={`/dashboard/events/${ev.id}`}
                      className="mt-3 block text-lg font-semibold tracking-tight text-[#161614] transition hover:text-[#D94E28]"
                    >
                      {ev.title}
                    </Link>

                    <div className="mt-2 space-y-1 text-xs text-stone-500">
                      {ev.eventDate && (
                        <p className="flex items-center gap-1.5 font-mono tabular-nums">
                          <Calendar className="h-3.5 w-3.5 text-stone-400" />
                          {ev.eventDate}
                        </p>
                      )}
                      {ev.location && (
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-stone-400" />
                          {ev.location}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-[#E5E2DC] bg-[#FAF9F5] p-3">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-stone-400" />
                        <div>
                          <p className="font-mono text-sm font-semibold tabular-nums text-[#161614]">
                            {ev.topicCount}
                          </p>
                          <p className="text-[11px] text-stone-500">Topics</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Vote className="h-4 w-4 text-[#D94E28]" />
                        <div>
                          <p className="font-mono text-sm font-semibold tabular-nums text-[#161614]">
                            {ev.voteCount}
                          </p>
                          <p className="text-[11px] text-stone-500">Votes</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 border-t border-[#E5E2DC] pt-4">
                    <Link
                      href={`/dashboard/events/${ev.id}`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#161614] px-3 py-2 text-xs font-medium text-[#FAF9F5] transition hover:bg-stone-800"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      Console
                    </Link>
                    <Link
                      href={`/e/${ev.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open Public Attendee Page"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E2DC] bg-white px-2.5 py-2 text-xs font-medium text-stone-700 transition hover:border-stone-400 hover:text-[#161614]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Public
                    </Link>
                    <Link
                      href={`/e/${ev.slug}/display`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open Projector Display"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E2DC] bg-white px-2.5 py-2 text-xs font-medium text-stone-700 transition hover:border-stone-400 hover:text-[#161614]"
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
      <footer className="border-t border-[#E5E2DC] py-5">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-stone-500 sm:flex-row sm:px-6">
          <span className="font-mono text-[11px]">
            campi.fyi · MIT open source
          </span>
          <a
            href="https://buymeacoffee.com/micharthy"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-stone-500 transition hover:text-[#D94E28]"
          >
            <Coffee className="h-3.5 w-3.5 text-[#D94E28]" />
            Buy me a coffee
          </a>
        </div>
      </footer>

      {/* New Barcamp Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#161614]/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-barcamp-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-[#E5E2DC] bg-white p-6">
            <div className="flex items-center justify-between">
              <h2
                id="new-barcamp-title"
                className="text-lg font-semibold text-[#161614]"
              >
                Create a New Barcamp
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-[#161614]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-stone-500">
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
                  className="block text-xs font-semibold text-stone-700"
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
                  className="mt-1 w-full rounded-lg border border-[#E5E2DC] bg-white px-3.5 py-2 text-sm text-[#161614] placeholder:text-stone-400 focus:border-[#D94E28] focus:outline-none focus:ring-2 focus:ring-[#D94E28]/15"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="event-date"
                    className="block text-xs font-semibold text-stone-700"
                  >
                    Date
                  </label>
                  <input
                    id="event-date"
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#E5E2DC] bg-white px-3.5 py-2 font-mono text-sm text-[#161614] focus:border-[#D94E28] focus:outline-none focus:ring-2 focus:ring-[#D94E28]/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="event-location"
                    className="block text-xs font-semibold text-stone-700"
                  >
                    Location / Venue
                  </label>
                  <input
                    id="event-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Civic Hub, Berlin"
                    className="mt-1 w-full rounded-lg border border-[#E5E2DC] bg-white px-3.5 py-2 text-sm text-[#161614] placeholder:text-stone-400 focus:border-[#D94E28] focus:outline-none focus:ring-2 focus:ring-[#D94E28]/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="event-desc"
                  className="block text-xs font-semibold text-stone-700"
                >
                  Description
                </label>
                <textarea
                  id="event-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief welcome message or theme for attendees..."
                  className="mt-1 w-full rounded-lg border border-[#E5E2DC] bg-white px-3.5 py-2 text-sm text-[#161614] placeholder:text-stone-400 focus:border-[#D94E28] focus:outline-none focus:ring-2 focus:ring-[#D94E28]/15"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#E5E2DC] bg-white px-4 py-2 text-xs font-medium text-stone-700 transition hover:border-stone-400 hover:text-[#161614]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || !title.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#161614] px-4 py-2 text-xs font-medium text-[#FAF9F5] transition hover:bg-stone-800 disabled:opacity-60"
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
