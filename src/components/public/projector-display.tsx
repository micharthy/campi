"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  Coffee,
  KeyRound,
  Lightbulb,
  MapPin,
  Radio,
  User,
  Users,
  Video,
  Vote,
} from "lucide-react";
import type {
  EventPhase,
  PublicEventStateDTO,
  ScheduleEntryDTO,
  TimeSlotDTO,
  TopicDTO,
} from "@/lib/api-types";
import { BrandLogo } from "@/components/ui/brand-logo";
import { CountdownBadge } from "@/components/ui/countdown-badge";

const DARK_PHASE_META: Record<
  EventPhase,
  { label: string; className: string; dotClass: string }
> = {
  setup: {
    label: "Starting Soon",
    className: "border-zinc-700 bg-zinc-900 text-zinc-200",
    dotClass: "bg-zinc-400",
  },
  submissions: {
    label: "Submissions Open",
    className: "border-sky-500/40 bg-sky-500/15 text-sky-200",
    dotClass: "bg-sky-400",
  },
  submissions_and_voting: {
    label: "Submit & Vote Now",
    className: "border-zinc-700 bg-zinc-900 text-zinc-50",
    dotClass: "bg-blue-500",
  },
  voting: {
    label: "Voting Open Now",
    className: "border-zinc-700 bg-zinc-900 text-zinc-50",
    dotClass: "bg-blue-500",
  },
  scheduling: {
    label: "Building Schedule",
    className: "border-amber-400/40 bg-amber-500/15 text-amber-200",
    dotClass: "bg-amber-400",
  },
  published: {
    label: "Schedule Live",
    className: "border-emerald-400/40 bg-emerald-500/15 text-emerald-200",
    dotClass: "bg-emerald-400",
  },
};

function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

interface ProjectorDisplayProps {
  initialState: PublicEventStateDTO;
  demoMode?: boolean;
  qrDataUrl?: string;
}

export function ProjectorDisplay({
  initialState,
  demoMode = false,
  qrDataUrl,
}: ProjectorDisplayProps) {
  const [state, setState] = useState<PublicEventStateDTO>(initialState);
  const versionRef = useRef<number>(initialState.version);
  const [origin, setOrigin] = useState<string>("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    versionRef.current = state.version;
  }, [state.version]);

  // Live poll every 5 seconds (disabled in stateless demo mode)
  useEffect(() => {
    if (demoMode) return;
    let active = true;
    const slug = initialState.event.slug;

    const poll = async () => {
      if (!active) return;
      try {
        const res = await fetch(
          `/api/public/${encodeURIComponent(slug)}/state?sinceVersion=${versionRef.current}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as PublicEventStateDTO;
        if (!active || data.unchanged) return;
        versionRef.current = data.version;
        setState(data);
      } catch {
        // ignore transient network errors on big screen
      }
    };

    const interval = setInterval(poll, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [initialState.event.slug, demoMode]);

  const { event, effective, stats, rooms, timeSlots, topics, schedule } = state;
  const slug = event.slug;
  const accent = event.settings.brandAccentColor || "#2563EB";
  const logoUrl = event.settings.brandLogoUrl;
  const hideBranding = event.settings.hideCampiBranding;

  const qrSrc = qrDataUrl || `/api/public/${encodeURIComponent(slug)}/qr?format=svg`;
  const joinPath = demoMode ? "/demo" : `/e/${slug}`;
  const displayJoinUrl = origin
    ? `${origin.replace(/^https?:\/\//, "")}${joinPath}`
    : joinPath;

  const phaseMeta = DARK_PHASE_META[effective.phase];
  const formattedDate = formatDate(event.eventDate);

  const activeCountdown = useMemo(() => {
    if (effective.votingOpen && event.votingClosesAt) {
      return {
        targetIso: event.votingClosesAt,
        label: "Voting closes in",
        expiredLabel: "Voting closed",
      };
    }
    if (effective.submissionsOpen && event.submissionsCloseAt) {
      return {
        targetIso: event.submissionsCloseAt,
        label: "Submissions close in",
        expiredLabel: "Submissions closed",
      };
    }
    return null;
  }, [
    effective.votingOpen,
    effective.submissionsOpen,
    event.votingClosesAt,
    event.submissionsCloseAt,
  ]);

  const latestApprovedTopics = useMemo(() => {
    return [...topics]
      .filter((t) => t.status === "approved")
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 8);
  }, [topics]);

  const sortedRooms = useMemo(
    () => [...rooms].sort((a, b) => a.sortOrder - b.sortOrder),
    [rooms]
  );

  const sortedSlots = useMemo(
    () =>
      [...timeSlots].sort((a, b) => {
        if (a.dayNumber !== b.dayNumber) return a.dayNumber - b.dayNumber;
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return a.startTime.localeCompare(b.startTime);
      }),
    [timeSlots]
  );

  const slotsByDay = useMemo(() => {
    const groups: Array<{
      dayNumber: number;
      dayLabel: string;
      slots: TimeSlotDTO[];
    }> = [];
    for (const slot of sortedSlots) {
      let group = groups.find((g) => g.dayNumber === slot.dayNumber);
      if (!group) {
        group = {
          dayNumber: slot.dayNumber,
          dayLabel: slot.dayLabel,
          slots: [],
        };
        groups.push(group);
      }
      group.slots.push(slot);
    }
    return groups;
  }, [sortedSlots]);

  const topicById = useMemo(() => {
    const map = new Map<string, TopicDTO>();
    for (const t of topics) map.set(t.id, t);
    return map;
  }, [topics]);

  const entryByCell = useMemo(() => {
    const map = new Map<string, ScheduleEntryDTO>();
    for (const entry of schedule) {
      map.set(`${entry.timeSlotId}:${entry.roomId}`, entry);
    }
    return map;
  }, [schedule]);

  const headerBrand = logoUrl ? (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={logoUrl}
      alt={event.title}
      className="h-7 w-auto max-w-[160px] object-contain"
    />
  ) : !hideBranding ? (
    <BrandLogo size="sm" variant="dark" />
  ) : null;

  const isAccentPhase =
    effective.phase === "submissions_and_voting" ||
    effective.phase === "voting";

  // =========================================================================
  // PUBLISHED SCHEDULE MODE
  // =========================================================================
  if (event.schedulePublished) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-50">
        {/* Subtle top brand accent bar */}
        <div className="h-1 w-full" style={{ backgroundColor: accent }} />

        <div className="px-6 py-6 lg:px-10 lg:py-8">
          {/* Header with Compact QR in Top-Right */}
          <header className="mb-6 flex flex-wrap items-center justify-between gap-6 border-b border-zinc-800 pb-6">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-3">
                {headerBrand}
                <span
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-sm font-bold ${phaseMeta.className}`}
                >
                  <span
                    className={`h-2 w-2 animate-pulse rounded-full ${phaseMeta.dotClass}`}
                  />
                  {phaseMeta.label}
                </span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-zinc-50 lg:text-5xl">
                {event.title}
              </h1>
              {(formattedDate ||
                event.location ||
                event.settings.eventFormat !== "in_person") && (
                <div className="mt-2 flex flex-wrap items-center gap-5 text-base text-zinc-400">
                  {formattedDate && (
                    <span className="inline-flex items-center gap-2">
                      <Calendar className="h-4 w-4" style={{ color: accent }} />
                      {formattedDate}
                    </span>
                  )}
                  {event.location && (
                    <span className="inline-flex items-center gap-2">
                      <MapPin className="h-4 w-4" style={{ color: accent }} />
                      {event.location}
                    </span>
                  )}
                  {event.settings.eventFormat !== "in_person" && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-3 py-0.5 text-sm font-semibold text-zinc-200">
                      <Video className="h-3.5 w-3.5" style={{ color: accent }} />
                      {event.settings.eventFormat === "virtual"
                        ? "Virtual"
                        : "Hybrid"}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Compact QR Card for Latecomers */}
            <div className="flex items-center gap-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-3 pr-5 shadow-xl">
              <div className="rounded-xl bg-white p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrSrc}
                  alt="Scan for schedule"
                  className="h-20 w-20 lg:h-24 lg:w-24"
                />
              </div>
              <div>
                <div
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: accent }}
                >
                  Get it on your phone
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-zinc-50 lg:text-base">
                  {displayJoinUrl}
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  Scan for My Agenda &amp; .ics export
                </div>
              </div>
            </div>
          </header>

          {/* Full-Screen Live Agenda Grid */}
          <div className="space-y-8">
            {slotsByDay.map((dayGroup) => (
              <div
                key={dayGroup.dayNumber}
                className="overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900 shadow-2xl"
              >
                {slotsByDay.length > 1 && (
                  <div
                    className="border-b border-zinc-800 bg-zinc-950/60 px-6 py-3 text-lg font-extrabold"
                    style={{ color: accent }}
                  >
                    {dayGroup.dayLabel}
                  </div>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-zinc-800 bg-zinc-950/60">
                        <th className="w-40 px-5 py-4 text-xs font-bold uppercase tracking-widest text-zinc-400">
                          Time
                        </th>
                        {sortedRooms.map((room) => (
                          <th
                            key={room.id}
                            className="min-w-[220px] border-l border-zinc-800 px-5 py-4"
                          >
                            <div className="text-lg font-extrabold text-zinc-50">
                              {room.name}
                            </div>
                            <div className="mt-0.5 flex items-center gap-3 text-xs font-medium text-zinc-400">
                              {room.locationNote && (
                                <span>{room.locationNote}</span>
                              )}
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                <Users className="h-3.5 w-3.5 text-zinc-500" />
                                {room.capacity}
                              </span>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800">
                      {dayGroup.slots.map((slot) => {
                        if (slot.isBreak) {
                          return (
                            <tr key={slot.id} className="bg-amber-500/10">
                              <td className="px-5 py-3.5 font-mono text-sm font-bold whitespace-nowrap tabular-nums text-amber-300">
                                {slot.startTime} – {slot.endTime}
                              </td>
                              <td
                                colSpan={Math.max(1, sortedRooms.length)}
                                className="border-l border-amber-500/20 px-5 py-3.5"
                              >
                                <div className="flex items-center gap-2.5 text-base font-bold text-amber-200">
                                  <Coffee className="h-5 w-5 text-amber-400" />
                                  {slot.label || "Break"}
                                </div>
                              </td>
                            </tr>
                          );
                        }

                        return (
                          <tr key={slot.id} className="align-top">
                            <td className="bg-zinc-950/40 px-5 py-4 whitespace-nowrap">
                              <div
                                className="font-mono text-sm font-bold tabular-nums"
                                style={{ color: accent }}
                              >
                                {slot.startTime} – {slot.endTime}
                              </div>
                              {slot.label && (
                                <div className="mt-1 font-sans text-xs font-medium text-zinc-500">
                                  {slot.label}
                                </div>
                              )}
                            </td>
                            {sortedRooms.map((room) => {
                              const entry = entryByCell.get(
                                `${slot.id}:${room.id}`
                              );
                              const topic = entry
                                ? topicById.get(entry.topicId)
                                : undefined;

                              if (!topic) {
                                return (
                                  <td
                                    key={room.id}
                                    className="border-l border-zinc-800 px-5 py-4 text-sm text-zinc-700"
                                  >
                                    —
                                  </td>
                                );
                              }

                              return (
                                <td
                                  key={room.id}
                                  className="border-l border-zinc-800 px-5 py-4"
                                >
                                  <div className="text-base font-bold leading-snug text-zinc-50 lg:text-lg">
                                    {topic.title}
                                  </div>
                                  {topic.speakerName && (
                                    <div className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-zinc-300">
                                      <User
                                        className="h-3.5 w-3.5"
                                        style={{ color: accent }}
                                      />
                                      {topic.speakerName}
                                    </div>
                                  )}
                                  {topic.tags.length > 0 && (
                                    <div className="mt-2 flex flex-wrap gap-1.5">
                                      {topic.tags.map((tag) => (
                                        <span
                                          key={tag}
                                          className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs font-semibold text-zinc-300"
                                        >
                                          {tag}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PRE-SCHEDULE MODE (Split 2-Column Opening Remarks / Voting Screen)
  // =========================================================================
  return (
    <div className="flex min-h-screen flex-col justify-between bg-zinc-950 text-zinc-50">
      {/* Subtle top brand accent bar */}
      <div className="h-1 w-full" style={{ backgroundColor: accent }} />

      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-center gap-10 px-6 py-8 lg:grid-cols-12 lg:px-12 lg:py-10">
        {/* LEFT COLUMN: Giant QR Code + Join URL + PIN Badge */}
        <div className="flex flex-col items-center text-center lg:col-span-5">
          <div
            className="rounded-3xl border-2 bg-white p-6 shadow-2xl sm:p-8"
            style={{ borderColor: accent }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrSrc}
              alt="Scan to join event"
              className="h-64 w-64 sm:h-80 sm:w-80 xl:h-96 xl:w-96"
            />
          </div>

          <p
            className="mt-6 text-xl font-bold"
            style={{ color: accent }}
          >
            Scan to propose topics &amp; vote
          </p>

          <div className="mt-3 rounded-2xl border border-zinc-800 bg-zinc-900 px-6 py-3 font-mono text-xl font-extrabold tracking-tight text-zinc-50 shadow-inner sm:text-2xl">
            {displayJoinUrl}
          </div>

          {event.settings.requiresJoinCode && (
            <div className="mt-4 inline-flex items-center gap-2.5 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-5 py-3 text-base font-bold text-amber-200">
              <KeyRound className="h-5 w-5 text-amber-400" />
              Room Join PIN required to participate
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Event Info, Huge Countdown, Live Stats, Topic Feed */}
        <div className="flex flex-col justify-between space-y-6 lg:col-span-7">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              {headerBrand}
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-1 text-sm font-bold ${phaseMeta.className}`}
                style={isAccentPhase ? { borderColor: accent } : undefined}
              >
                <Radio
                  className="h-4 w-4 animate-pulse"
                  style={isAccentPhase ? { color: accent } : undefined}
                />
                {phaseMeta.label}
              </span>
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-zinc-50 sm:text-5xl xl:text-6xl">
              {event.title}
            </h1>

            {(formattedDate ||
              event.location ||
              event.settings.eventFormat !== "in_person") && (
              <div className="mt-3 flex flex-wrap items-center gap-5 text-lg text-zinc-400">
                {formattedDate && (
                  <span className="inline-flex items-center gap-2">
                    <Calendar className="h-5 w-5" style={{ color: accent }} />
                    {formattedDate}
                  </span>
                )}
                {event.location && (
                  <span className="inline-flex items-center gap-2">
                    <MapPin className="h-5 w-5" style={{ color: accent }} />
                    {event.location}
                  </span>
                )}
                {event.settings.eventFormat !== "in_person" && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-3.5 py-0.5 text-sm font-semibold text-zinc-200">
                    <Video className="h-4 w-4" style={{ color: accent }} />
                    {event.settings.eventFormat === "virtual"
                      ? "Virtual"
                      : "Hybrid"}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Huge Ticking Countdown */}
          {activeCountdown && (
            <div className="inline-flex w-fit origin-left scale-110 sm:scale-125">
              <CountdownBadge
                targetIso={activeCountdown.targetIso}
                label={activeCountdown.label}
                expiredLabel={activeCountdown.expiredLabel}
                variant="dark"
              />
            </div>
          )}

          {/* Big Live Counters */}
          <div className="grid grid-cols-3 gap-4 pt-2">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                <Lightbulb className="h-4 w-4" style={{ color: accent }} />
                Topics
              </div>
              <div className="mt-2 font-mono text-4xl font-extrabold tabular-nums text-zinc-50 sm:text-5xl">
                {stats.approvedTopics}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                <Vote className="h-4 w-4" style={{ color: accent }} />
                Votes Cast
              </div>
              <div className="mt-2 font-mono text-4xl font-extrabold tabular-nums text-zinc-50 sm:text-5xl">
                {stats.totalVotes}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                <Users className="h-4 w-4 text-emerald-400" />
                Active Voters
              </div>
              <div className="mt-2 font-mono text-4xl font-extrabold tabular-nums text-zinc-50 sm:text-5xl">
                {stats.uniqueVoters}
              </div>
            </div>
          </div>

          {/* Live Feed of Latest Approved Topics */}
          <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2
                className="text-sm font-bold uppercase tracking-widest"
                style={{ color: accent }}
              >
                Latest Session Proposals
              </h2>
              <span className="font-mono text-xs font-medium text-zinc-500">
                Updates live every 5s
              </span>
            </div>

            {latestApprovedTopics.length === 0 ? (
              <p className="py-6 text-center text-lg text-zinc-500">
                Scan the QR code to propose the first session!
              </p>
            ) : (
              <ul className="divide-y divide-zinc-800/90">
                {latestApprovedTopics.map((topic) => (
                  <li
                    key={topic.id}
                    className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-lg font-bold text-zinc-50">
                        {topic.title}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-zinc-400">
                        {topic.speakerName && <span>{topic.speakerName}</span>}
                        {topic.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs font-semibold text-zinc-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                    {topic.voteCount !== null && (
                      <span
                        className="shrink-0 rounded-full border px-3.5 py-1 font-mono text-sm font-bold tabular-nums text-zinc-50"
                        style={{ borderColor: accent }}
                      >
                        {topic.voteCount}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
