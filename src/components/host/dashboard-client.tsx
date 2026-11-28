"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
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
import type { EventPhase, HostEventDetailDTO, HostEventSummaryDTO } from "@/lib/api-types";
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
    className: "bg-slate-100 text-slate-700 ring-slate-200",
  },
  submissions: {
    label: "Submissions Open",
    className: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  },
  submissions_and_voting: {
    label: "Proposals & Voting",
    className: "bg-violet-50 text-violet-700 ring-violet-200",
  },
  voting: {
    label: "Voting Live",
    className: "bg-amber-50 text-amber-800 ring-amber-200",
  },
  scheduling: {
    label: "Scheduling",
    className: "bg-sky-50 text-sky-700 ring-sky-200",
  },
  published: {
    label: "Schedule Published",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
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

      const data = (await res.json()) as { event?: HostEventDetailDTO; error?: string };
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
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="focus:outline-none">
            <BrandLogo size="md" />
          </Link>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              {host.name && (
                <p className="text-xs font-semibold text-slate-900">{host.name}</p>
              )}
              <p className="text-xs text-slate-500">{host.email}</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60"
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
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Host Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage your Barcamp unconferences, live voting, and room schedules.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCreateError(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            New Barcamp
          </button>
        </div>

        {events.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Calendar className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-slate-900">
              No Barcamps yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              Create your first Barcamp to get a shareable QR code, topic
              proposal form, live voting, and conflict-aware schedule builder.
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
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
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-200 hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${phaseCfg.className}`}
                      >
                        {phaseCfg.label}
                      </span>
                      {ev.pendingCount > 0 && (
                        <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          {ev.pendingCount} pending
                        </span>
                      )}
                    </div>

                    <Link
                      href={`/dashboard/events/${ev.id}`}
                      className="mt-3 block text-lg font-bold text-slate-900 transition hover:text-indigo-600"
                    >
                      {ev.title}
                    </Link>

                    <div className="mt-2 space-y-1 text-xs text-slate-500">
                      {ev.eventDate && (
                        <p className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {ev.eventDate}
                        </p>
                      )}
                      {ev.location && (
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {ev.location}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-indigo-500" />
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {ev.topicCount}
                          </p>
                          <p className="text-[11px] text-slate-500">Topics</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Vote className="h-4 w-4 text-emerald-500" />
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {ev.voteCount}
                          </p>
                          <p className="text-[11px] text-slate-500">Votes</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
                    <Link
                      href={`/dashboard/events/${ev.id}`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      Console
                    </Link>
                    <Link
                      href={`/e/${ev.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open Public Attendee Page"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Public
                    </Link>
                    <Link
                      href={`/e/${ev.slug}/display`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open Projector Display"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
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

      {/* New Barcamp Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-barcamp-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="new-barcamp-title"
                className="text-lg font-bold text-slate-900"
              >
                Create a New Barcamp
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Default rooms and time slots will be created automatically—you can
              customize them anytime.
            </p>

            <form onSubmit={handleCreateEvent} className="mt-5 space-y-4">
              {createError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {createError}
                </div>
              )}

              <div>
                <label
                  htmlFor="event-title"
                  className="block text-xs font-semibold text-slate-700"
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
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="event-date"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Date
                  </label>
                  <input
                    id="event-date"
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="event-location"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Location / Venue
                  </label>
                  <input
                    id="event-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Civic Hub, Berlin"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="event-desc"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Description
                </label>
                <textarea
                  id="event-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief welcome message or theme for attendees..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || !title.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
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
