"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Coffee,
  Loader2,
  Lock,
  Sparkles,
  Unlock,
  Users,
  X,
} from "lucide-react";
import type {
  HostEventDetailDTO,
  ScheduleDiagnosticsDTO,
  ScheduleEntryDTO,
  TopicDTO,
} from "@/lib/api-types";

interface ScheduleBuilderTabProps {
  event: HostEventDetailDTO;
  onEventChange: (event: HostEventDetailDTO) => void;
  onRefresh: () => Promise<void>;
}

type Selection =
  | { kind: "placed"; entry: ScheduleEntryDTO }
  | { kind: "unscheduled"; topicId: string }
  | null;

export function ScheduleBuilderTab({
  event,
  onEventChange,
  onRefresh,
}: ScheduleBuilderTabProps) {
  const [selection, setSelection] = useState<Selection>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rooms = useMemo(
    () => [...event.rooms].sort((a, b) => a.sortOrder - b.sortOrder),
    [event.rooms]
  );

  const timeSlots = useMemo(
    () => [...event.timeSlots].sort((a, b) => a.sortOrder - b.sortOrder),
    [event.timeSlots]
  );

  const topicMap = useMemo(() => {
    const map = new Map<string, TopicDTO>();
    for (const t of event.topics) map.set(t.id, t);
    return map;
  }, [event.topics]);

  const entryByCell = useMemo(() => {
    const map = new Map<string, ScheduleEntryDTO>();
    for (const entry of event.schedule) {
      map.set(`${entry.timeSlotId}:${entry.roomId}`, entry);
    }
    return map;
  }, [event.schedule]);

  const unscheduledTopics = useMemo(() => {
    const scheduledIds = new Set(event.schedule.map((e) => e.topicId));
    return event.topics
      .filter((t) => t.status === "approved" && !scheduledIds.has(t.id))
      .sort((a, b) => (b.voteCount ?? 0) - (a.voteCount ?? 0));
  }, [event.topics, event.schedule]);

  async function persistEntries(
    nextEntries: Array<{
      topicId: string;
      roomId: string;
      timeSlotId: string;
      isPinned: boolean;
    }>
  ) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${event.id}/schedule`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries: nextEntries }),
      });
      const data = (await res.json()) as {
        schedule?: ScheduleEntryDTO[];
        diagnostics?: ScheduleDiagnosticsDTO;
        error?: string;
      };
      if (!res.ok || !data.schedule) {
        setError(data.error || "Could not save schedule changes.");
        return;
      }
      onEventChange({
        ...event,
        schedule: data.schedule,
        diagnostics: data.diagnostics ?? event.diagnostics,
      });
      setSelection(null);
    } catch {
      setError("Network error while saving schedule.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAutoGenerate() {
    setGenerating(true);
    setError(null);
    setSelection(null);
    try {
      const res = await fetch(`/api/events/${event.id}/schedule/generate`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        schedule?: ScheduleEntryDTO[];
        diagnostics?: ScheduleDiagnosticsDTO;
        error?: string;
      };
      if (!res.ok || !data.schedule) {
        setError(data.error || "Could not generate schedule.");
        return;
      }
      onEventChange({
        ...event,
        schedule: data.schedule,
        diagnostics: data.diagnostics ?? event.diagnostics,
      });
    } catch {
      setError("Network error while generating schedule.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleTogglePublish() {
    setPublishing(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schedulePublished: !event.schedulePublished }),
      });
      const data = (await res.json()) as {
        event?: HostEventDetailDTO;
        error?: string;
      };
      if (!res.ok || !data.event) {
        setError(data.error || "Could not update publish status.");
        return;
      }
      onEventChange(data.event);
    } catch {
      setError("Network error while updating publish status.");
    } finally {
      setPublishing(false);
    }
  }

  function toPayload(list: ScheduleEntryDTO[]) {
    return list.map((e) => ({
      topicId: e.topicId,
      roomId: e.roomId,
      timeSlotId: e.timeSlotId,
      isPinned: e.isPinned,
    }));
  }

  async function handleCellClick(timeSlotId: string, roomId: string) {
    if (saving || generating) return;
    const targetEntry = entryByCell.get(`${timeSlotId}:${roomId}`);

    // Nothing selected yet
    if (!selection) {
      if (targetEntry) {
        setSelection({ kind: "placed", entry: targetEntry });
      }
      return;
    }

    // Clicking the already-selected placed cell deselects it
    if (
      selection.kind === "placed" &&
      selection.entry.timeSlotId === timeSlotId &&
      selection.entry.roomId === roomId
    ) {
      setSelection(null);
      return;
    }

    // Move or swap placed entry
    if (selection.kind === "placed") {
      const source = selection.entry;
      const next = event.schedule.map((e) => {
        if (e.topicId === source.topicId) {
          return { ...e, timeSlotId, roomId };
        }
        if (targetEntry && e.topicId === targetEntry.topicId) {
          return {
            ...e,
            timeSlotId: source.timeSlotId,
            roomId: source.roomId,
          };
        }
        return e;
      });
      await persistEntries(toPayload(next));
      return;
    }

    // Place unscheduled topic into empty or occupied cell (displacing existing to unscheduled)
    if (selection.kind === "unscheduled") {
      const filtered = targetEntry
        ? event.schedule.filter((e) => e.topicId !== targetEntry.topicId)
        : event.schedule;

      const next = [
        ...toPayload(filtered),
        {
          topicId: selection.topicId,
          roomId,
          timeSlotId,
          isPinned: false,
        },
      ];
      await persistEntries(next);
    }
  }

  async function handleTogglePin(
    e: React.MouseEvent,
    entry: ScheduleEntryDTO
  ) {
    e.stopPropagation();
    if (saving || generating) return;
    const next = event.schedule.map((item) =>
      item.topicId === entry.topicId
        ? { ...item, isPinned: !item.isPinned }
        : item
    );
    await persistEntries(toPayload(next));
  }

  async function handleRemoveEntry(
    e: React.MouseEvent,
    entry: ScheduleEntryDTO
  ) {
    e.stopPropagation();
    if (saving || generating) return;
    const next = event.schedule.filter((item) => item.topicId !== entry.topicId);
    await persistEntries(toPayload(next));
  }

  const diag = event.diagnostics;
  const capacityWarningIds = useMemo(
    () => new Set(diag.capacityWarnings.map((w) => w.topicId)),
    [diag.capacityWarnings]
  );

  return (
    <div className="space-y-5">
      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => onRefresh()}
            className="text-xs underline"
          >
            Reload
          </button>
        </div>
      )}

      {/* Top Action & Diagnostics Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={generating || saving}
            onClick={handleAutoGenerate}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Auto-Generate Schedule
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={handleTogglePublish}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-xs transition disabled:opacity-60 ${
              event.schedulePublished
                ? "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                : "bg-emerald-600 text-white hover:bg-emerald-700"
            }`}
          >
            {publishing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : event.schedulePublished ? (
              <Clock className="h-3.5 w-3.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            {event.schedulePublished ? "Unpublish Schedule" : "Publish Schedule"}
          </button>

          {saving && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Saving...
            </span>
          )}
        </div>

        {/* Diagnostics Pills */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
            {diag.placedCount} placed
          </span>
          <span
            className={`rounded-full px-2.5 py-1 font-semibold ${
              diag.unscheduledCount > 0
                ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {diag.unscheduledCount} unscheduled
          </span>
          {diag.attendeeCount > 0 && (
            <span
              title="Attendees who can see as many of the sessions they want as the number of time slots allows"
              className="rounded-full bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700"
            >
              {Math.floor((100 * diag.clashFreeAttendeeCount) / diag.attendeeCount)}%
              {" "}of attendees have no avoidable clashes
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${
              diag.speakerConflicts > 0
                ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                : "bg-emerald-50 text-emerald-700"
            }`}
          >
            {diag.speakerConflicts > 0 && (
              <AlertTriangle className="h-3 w-3" />
            )}
            {diag.speakerConflicts} speaker conflicts
          </span>
          {diag.capacityWarnings.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800 ring-1 ring-amber-200">
              <AlertTriangle className="h-3 w-3" />
              {diag.capacityWarnings.length} over capacity
            </span>
          )}
        </div>
      </div>

      {/* Active Selection Hint */}
      {selection && (
        <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-900">
          <span className="flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4 text-indigo-600" />
            {selection.kind === "placed" ? (
              <>
                Selected{" "}
                <strong>
                  {topicMap.get(selection.entry.topicId)?.title ?? "session"}
                </strong>
                . Click any grid cell to move or swap it.
              </>
            ) : (
              <>
                Placing{" "}
                <strong>
                  {topicMap.get(selection.topicId)?.title ?? "session"}
                </strong>
                . Click any grid cell to assign it.
              </>
            )}
          </span>
          <button
            type="button"
            onClick={() => setSelection(null)}
            className="rounded-md px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Grid + Unscheduled Sidebar */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Main Schedule Grid */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs xl:col-span-9">
          {rooms.length === 0 || timeSlots.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Add rooms and time slots in the <strong>Rooms &amp; Slots</strong>{" "}
              tab before building your schedule.
            </div>
          ) : (
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="w-36 px-3.5 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Time Slot
                  </th>
                  {rooms.map((room) => (
                    <th
                      key={room.id}
                      className="min-w-[180px] border-l border-slate-200 px-3.5 py-3"
                    >
                      <p className="text-xs font-bold text-slate-900">
                        {room.name}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        <Users className="h-3 w-3" />
                        Cap {room.capacity}
                        {room.locationNote ? ` · ${room.locationNote}` : ""}
                      </p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {timeSlots.map((slot) => {
                  if (slot.isBreak) {
                    return (
                      <tr key={slot.id} className="bg-slate-50/90">
                        <td className="px-3.5 py-2.5 align-middle">
                          <p className="text-xs font-bold text-slate-700 tabular-nums">
                            {slot.startTime} – {slot.endTime}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {slot.dayLabel}
                          </p>
                        </td>
                        <td
                          colSpan={rooms.length}
                          className="border-l border-slate-200 px-4 py-2.5 text-center"
                        >
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                            <Coffee className="h-3.5 w-3.5 text-amber-500" />
                            {slot.label || "Break"}
                          </span>
                        </td>
                      </tr>
                    );
                  }

                  const slotOverlap = diag.slotConflicts[slot.id] ?? 0;

                  return (
                    <tr key={slot.id} className="align-top">
                      <td className="bg-slate-50/40 px-3.5 py-3">
                        <p className="text-xs font-bold text-slate-900 tabular-nums">
                          {slot.startTime} – {slot.endTime}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                          {slot.label || slot.dayLabel}
                        </p>
                        {slotOverlap > 0 && (
                          <span className="mt-1.5 inline-block rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                            {slotOverlap} overlaps
                          </span>
                        )}
                      </td>

                      {rooms.map((room) => {
                        const entry = entryByCell.get(`${slot.id}:${room.id}`);
                        const topic = entry
                          ? topicMap.get(entry.topicId)
                          : undefined;
                        const isSelected =
                          selection?.kind === "placed" &&
                          selection.entry.timeSlotId === slot.id &&
                          selection.entry.roomId === room.id;

                        const votes = topic?.voteCount ?? 0;
                        const isOverCapacity =
                          topic &&
                          (capacityWarningIds.has(topic.id) ||
                            votes > room.capacity);
                        const isNearCapacity =
                          !isOverCapacity &&
                          topic &&
                          room.capacity > 0 &&
                          votes / room.capacity >= 0.9;

                        return (
                          <td
                            key={room.id}
                            onClick={() => handleCellClick(slot.id, room.id)}
                            className={`border-l border-slate-200 p-2 transition cursor-pointer ${
                              isSelected
                                ? "bg-indigo-50 ring-2 ring-inset ring-indigo-500"
                                : selection
                                  ? "hover:bg-indigo-50/50"
                                  : "hover:bg-slate-50/70"
                            }`}
                          >
                            {entry && topic ? (
                              <div
                                className={`flex h-full min-h-[96px] flex-col justify-between rounded-xl border p-2.5 shadow-2xs ${
                                  entry.isPinned
                                    ? "border-indigo-300 bg-indigo-50/40"
                                    : isOverCapacity
                                      ? "border-rose-200 bg-rose-50/40"
                                      : "border-slate-200 bg-white"
                                }`}
                              >
                                <div>
                                  <div className="flex items-start justify-between gap-1.5">
                                    <p className="text-xs font-bold leading-snug text-slate-900 line-clamp-2">
                                      {topic.title}
                                    </p>
                                    <div className="flex shrink-0 items-center gap-0.5">
                                      <button
                                        type="button"
                                        onClick={(e) =>
                                          handleTogglePin(e, entry)
                                        }
                                        title={
                                          entry.isPinned
                                            ? "Unpin session"
                                            : "Pin session (kept during Auto-Generate)"
                                        }
                                        className={`rounded p-1 transition ${
                                          entry.isPinned
                                            ? "bg-indigo-100 text-indigo-700"
                                            : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                        }`}
                                      >
                                        {entry.isPinned ? (
                                          <Lock className="h-3 w-3" />
                                        ) : (
                                          <Unlock className="h-3 w-3" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) =>
                                          handleRemoveEntry(e, entry)
                                        }
                                        title="Remove to Unscheduled"
                                        className="rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                      >
                                        <X className="h-3 w-3" />
                                      </button>
                                    </div>
                                  </div>
                                  {topic.speakerName && (
                                    <p className="mt-1 text-[11px] text-slate-500 truncate">
                                      {topic.speakerName}
                                    </p>
                                  )}
                                </div>

                                <div className="mt-2 flex items-center justify-between gap-1">
                                  <span
                                    className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                                      isOverCapacity
                                        ? "bg-rose-100 text-rose-800"
                                        : isNearCapacity
                                          ? "bg-amber-100 text-amber-800"
                                          : "bg-slate-100 text-slate-700"
                                    }`}
                                  >
                                    {votes} / {room.capacity}
                                  </span>
                                  {entry.isPinned && (
                                    <span className="text-[10px] font-semibold text-indigo-600">
                                      Pinned
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div
                                className={`flex min-h-[96px] items-center justify-center rounded-xl border border-dashed text-xs transition ${
                                  selection
                                    ? "border-indigo-300 bg-indigo-50/30 font-semibold text-indigo-600"
                                    : "border-slate-200 text-slate-400"
                                }`}
                              >
                                {selection ? "Place here" : "Empty"}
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
          )}
        </div>

        {/* Unscheduled Overflow Sidebar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs xl:col-span-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Unscheduled ({unscheduledTopics.length})
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Click a topic below, then click any grid cell to place it.
          </p>

          {unscheduledTopics.length === 0 ? (
            <div className="mt-4 rounded-xl bg-emerald-50/70 p-4 text-center text-xs font-medium text-emerald-700">
              All approved topics are placed on the schedule!
            </div>
          ) : (
            <div className="mt-3 max-h-[560px] space-y-2 overflow-y-auto pr-1">
              {unscheduledTopics.map((topic) => {
                const isSelected =
                  selection?.kind === "unscheduled" &&
                  selection.topicId === topic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() =>
                      setSelection(
                        isSelected
                          ? null
                          : { kind: "unscheduled", topicId: topic.id }
                      )
                    }
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-500/20"
                        : "border-slate-200 bg-slate-50/60 hover:border-indigo-200 hover:bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 line-clamp-2">
                        {topic.title}
                      </p>
                      <span className="shrink-0 rounded-md bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 tabular-nums">
                        {topic.voteCount ?? 0}v
                      </span>
                    </div>
                    {topic.speakerName && (
                      <p className="mt-1 text-[11px] text-slate-500 truncate">
                        {topic.speakerName}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
