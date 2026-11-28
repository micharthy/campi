"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  MessageSquare,
  Monitor,
  Play,
  Plus,
  ShieldAlert,
  Timer,
  Users,
  Vote,
} from "lucide-react";
import type { HostEventDetailDTO } from "@/lib/api-types";
import { CountdownBadge } from "@/components/ui/countdown-badge";

interface LiveControlTabProps {
  event: HostEventDetailDTO;
  onEventChange: (event: HostEventDetailDTO) => void;
}

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function LiveControlTab({ event, onEventChange }: LiveControlTabProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<"public" | "propose" | null>(null);

  const [submissionsDeadline, setSubmissionsDeadline] = useState(
    toLocalDateTimeInput(event.submissionsCloseAt)
  );
  const [votingMinutes, setVotingMinutes] = useState(
    event.settings.defaultVotingDurationMinutes
  );

  useEffect(() => {
    setSubmissionsDeadline(toLocalDateTimeInput(event.submissionsCloseAt));
  }, [event.submissionsCloseAt]);

  useEffect(() => {
    setVotingMinutes(event.settings.defaultVotingDurationMinutes);
  }, [event.settings.defaultVotingDurationMinutes]);

  async function patchEvent(actionKey: string, payload: Record<string, unknown>) {
    setBusyAction(actionKey);
    setError(null);
    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        event?: HostEventDetailDTO;
        error?: string;
      };
      if (!res.ok || !data.event) {
        setError(data.error || "Failed to update event state.");
        return;
      }
      onEventChange(data.event);
    } catch {
      setError("Network error while updating event.");
    } finally {
      setBusyAction(null);
    }
  }

  async function copyUrl(path: string, key: "public" | "propose") {
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setError("Could not copy to clipboard.");
    }
  }

  async function handleSaveDeadline() {
    if (!submissionsDeadline) {
      await patchEvent("deadline", { submissionsCloseAt: null });
      return;
    }
    const iso = new Date(submissionsDeadline).toISOString();
    await patchEvent("deadline", { submissionsCloseAt: iso });
  }

  const publicPath = `/e/${event.slug}`;
  const proposalPath = `/e/${event.slug}?propose=1`;
  const displayPath = `/e/${event.slug}/display`;

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Live Metric Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Approved Topics
            </span>
            <MessageSquare className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {event.stats.approvedTopics}
          </p>
        </div>

        <div
          className={`rounded-2xl border p-4 shadow-xs ${
            event.stats.pendingTopics > 0
              ? "border-amber-200 bg-amber-50/50"
              : "border-slate-200 bg-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Pending Moderation
            </span>
            <ShieldAlert
              className={`h-4 w-4 ${
                event.stats.pendingTopics > 0
                  ? "text-amber-600"
                  : "text-slate-400"
              }`}
            />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {event.stats.pendingTopics}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Total Votes
            </span>
            <Vote className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {event.stats.totalVotes}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Unique Voters
            </span>
            <Users className="h-4 w-4 text-violet-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {event.stats.uniqueVoters}
          </p>
        </div>
      </div>

      {/* Main 2-column control layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Live Phase Controls */}
        <div className="space-y-5 lg:col-span-7">
          {/* Visibility Quick Switcher */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    Event Visibility
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      event.settings.visibility === "public"
                        ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200"
                        : event.settings.visibility === "draft"
                        ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                        : "bg-slate-100 text-slate-700 ring-1 ring-slate-200"
                    }`}
                  >
                    {event.settings.visibility}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {event.settings.visibility === "draft"
                    ? "Hidden from attendees until you switch to Unlisted or Public."
                    : event.settings.visibility === "public"
                    ? "Open via link/QR and eligible for the upcoming Barcamps directory."
                    : "Open to anyone with the QR code or link; not listed publicly."}
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                {(["draft", "unlisted", "public"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      patchEvent(`vis-${mode}`, {
                        settings: { ...event.settings, visibility: mode },
                      })
                    }
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition disabled:opacity-60 ${
                      event.settings.visibility === mode
                        ? "bg-white text-slate-950 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Submissions Control */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    1. Topic Submissions
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      event.effective.submissionsOpen
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
                    }`}
                  >
                    {event.effective.submissionsOpen ? "Open" : "Closed"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Allow attendees to submit session proposals ahead of time or
                  live in the room.
                </p>
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  patchEvent("submissions", {
                    submissionsOpen: !event.submissionsOpen,
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-xs transition disabled:opacity-60 ${
                  event.submissionsOpen
                    ? "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                    : "bg-indigo-600 text-white hover:bg-indigo-700"
                }`}
              >
                {busyAction === "submissions" && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                {event.submissionsOpen
                  ? "Close Submissions"
                  : "Open Submissions"}
              </button>
            </div>

            {event.submissionsCloseAt && (
              <div className="mt-3">
                <CountdownBadge
                  targetIso={event.submissionsCloseAt}
                  label="Closes"
                  expiredLabel="Submission deadline reached"
                />
              </div>
            )}

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <label
                htmlFor="submissions-deadline"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
              >
                <CalendarClock className="h-3.5 w-3.5 text-indigo-500" />
                Submissions Deadline (optional, great for weeks-ahead proposals)
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  id="submissions-deadline"
                  type="datetime-local"
                  value={submissionsDeadline}
                  onChange={(e) => setSubmissionsDeadline(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleSaveDeadline}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {busyAction === "deadline" && (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  )}
                  Save Deadline
                </button>
                {event.submissionsCloseAt && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => {
                      setSubmissionsDeadline("");
                      patchEvent("clear-deadline", { submissionsCloseAt: null });
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Voting Control */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    2. Attendee Voting
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      event.effective.votingOpen
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
                    }`}
                  >
                    {event.effective.votingOpen ? "Voting Live" : "Closed"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Start a timed voting sprint or manually open/close voting.
                </p>
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  patchEvent("voting", { votingOpen: !event.votingOpen })
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-xs transition disabled:opacity-60 ${
                  event.votingOpen
                    ? "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                    : "bg-indigo-600 text-white hover:bg-indigo-700"
                }`}
              >
                {busyAction === "voting" && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                {event.votingOpen ? "Close Voting" : "Open Voting"}
              </button>
            </div>

            {event.settings.votingAvailability === "after_submissions" &&
              event.effective.submissionsOpen && (
                <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Voting is set to <strong>after submissions close</strong>.
                  Close submissions (or start the voting timer) when you&apos;re
                  ready for attendees to vote.
                </p>
              )}

            {event.votingClosesAt && (
              <div className="mt-3">
                <CountdownBadge
                  targetIso={event.votingClosesAt}
                  label="Voting closes in"
                  expiredLabel="Voting timer finished"
                />
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <Timer className="h-4 w-4 text-indigo-500" />
              <label
                htmlFor="voting-minutes"
                className="text-xs font-semibold text-slate-700"
              >
                Timer (min):
              </label>
              <input
                id="voting-minutes"
                type="number"
                min={1}
                max={1440}
                value={votingMinutes}
                onChange={(e) =>
                  setVotingMinutes(Math.max(1, Number(e.target.value) || 1))
                }
                className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  patchEvent("start-timer", {
                    action: "start_voting_timer",
                    durationMinutes: votingMinutes,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {busyAction === "start-timer" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                Start Voting Timer
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  patchEvent("extend-timer", {
                    action: "extend_voting_timer",
                    addMinutes: 5,
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
              >
                {busyAction === "extend-timer" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                +5m
              </button>
            </div>
          </div>

          {/* Schedule Publishing Control */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    3. Live Schedule
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      event.schedulePublished
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
                    }`}
                  >
                    {event.schedulePublished ? "Published" : "Draft"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {event.diagnostics.placedCount} session
                  {event.diagnostics.placedCount === 1 ? "" : "s"} currently
                  placed on the grid. Publishing makes the agenda visible to all
                  attendees and projector screens.
                </p>
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  patchEvent("publish", {
                    schedulePublished: !event.schedulePublished,
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-xs transition disabled:opacity-60 ${
                  event.schedulePublished
                    ? "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                    : "bg-emerald-600 text-white hover:bg-emerald-700"
                }`}
              >
                {busyAction === "publish" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : event.schedulePublished ? (
                  <Clock className="h-3.5 w-3.5" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {event.schedulePublished
                  ? "Unpublish Schedule"
                  : "Publish Schedule"}
              </button>
            </div>
          </div>
        </div>

        {/* Right: QR Code & Quick Share */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Attendee QR &amp; Links
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Scan to propose topics, vote, and view the live agenda.
                </p>
              </div>
              <Globe className="h-5 w-5 text-indigo-500" />
            </div>

            <div className="mt-5 flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <div className="rounded-xl bg-white p-3 shadow-xs ring-1 ring-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/public/${event.slug}/qr?format=svg`}
                  alt={`QR code for ${event.title}`}
                  className="h-48 w-48"
                />
              </div>
              <p className="mt-3 font-mono text-xs font-semibold text-slate-700">
                /e/{event.slug}
              </p>

              <div className="mt-3 flex items-center gap-2">
                <a
                  href={`/api/public/${event.slug}/qr?format=svg`}
                  download={`${event.slug}-qr.svg`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  SVG
                </a>
                <a
                  href={`/api/public/${event.slug}/qr?format=png`}
                  download={`${event.slug}-qr.png`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  PNG
                </a>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => copyUrl(publicPath, "public")}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 transition hover:border-indigo-200 hover:bg-indigo-50/40"
              >
                <span>Copy Public Event Link</span>
                {copiedKey === "public" ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600">
                    <Check className="h-3.5 w-3.5" />
                    Copied
                  </span>
                ) : (
                  <Copy className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => copyUrl(proposalPath, "propose")}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 transition hover:border-indigo-200 hover:bg-indigo-50/40"
              >
                <div>
                  <span className="block">Copy Proposal Link</span>
                  <span className="text-[11px] font-normal text-slate-500">
                    Opens directly to topic submission for weeks-ahead invites
                  </span>
                </div>
                {copiedKey === "propose" ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600">
                    <Check className="h-3.5 w-3.5" />
                    Copied
                  </span>
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                )}
              </button>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  href={publicPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Attendee View
                </Link>
                <Link
                  href={displayPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Projector Display
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
