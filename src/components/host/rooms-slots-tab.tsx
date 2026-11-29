"use client";

import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Coffee,
  Loader2,
  Plus,
  Save,
  Trash2,
  Video,
  Wand2,
} from "lucide-react";
import type {
  HostEventDetailDTO,
  RoomDTO,
  TimeSlotDTO,
} from "@/lib/api-types";

interface RoomsSlotsTabProps {
  event: HostEventDetailDTO;
  onRefresh: () => Promise<void>;
}

interface EditableRoom {
  id?: string;
  name: string;
  capacity: number;
  locationNote: string;
  meetingUrl: string;
  tagsText: string;
}

interface EditableSlot {
  id?: string;
  dayNumber: number;
  dayLabel: string;
  startTime: string;
  endTime: string;
  label: string;
  isBreak: boolean;
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatMinutes(total: number): string {
  const h = Math.floor(total / 60)
    .toString()
    .padStart(2, "0");
  const m = (total % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
}

export function RoomsSlotsTab({ event, onRefresh }: RoomsSlotsTabProps) {
  const [rooms, setRooms] = useState<EditableRoom[]>([]);
  const [slots, setSlots] = useState<EditableSlot[]>([]);

  const [savingRooms, setSavingRooms] = useState(false);
  const [savingSlots, setSavingSlots] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Daily slot generator state
  const [genStart, setGenStart] = useState("09:30");
  const [genEnd, setGenEnd] = useState("17:00");
  const [genSessionMin, setGenSessionMin] = useState(
    event.settings.defaultSessionDurationMinutes || 45
  );
  const [genBreakMin, setGenBreakMin] = useState(
    event.settings.defaultBreakDurationMinutes || 15
  );
  const [genIncludeLunch, setGenIncludeLunch] = useState(true);
  const [genDayNumber, setGenDayNumber] = useState(1);
  const [genDayLabel, setGenDayLabel] = useState("Day 1");

  useEffect(() => {
    setRooms(
      [...event.rooms]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((r) => ({
          id: r.id,
          name: r.name,
          capacity: r.capacity,
          locationNote: r.locationNote,
          meetingUrl: r.meetingUrl ?? "",
          tagsText: r.tags.join(", "),
        }))
    );
  }, [event.rooms]);

  useEffect(() => {
    setSlots(
      [...event.timeSlots]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((s) => ({
          id: s.id,
          dayNumber: s.dayNumber,
          dayLabel: s.dayLabel,
          startTime: s.startTime,
          endTime: s.endTime,
          label: s.label,
          isBreak: s.isBreak,
        }))
    );
  }, [event.timeSlots]);

  function flashSaved(msg: string) {
    setSavedBanner(msg);
    window.setTimeout(() => setSavedBanner(null), 2500);
  }

  function moveRoom(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= rooms.length) return;
    const copy = [...rooms];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setRooms(copy);
  }

  function addRoom() {
    setRooms((prev) => [
      ...prev,
      {
        name: `Room ${prev.length + 1}`,
        capacity: 30,
        locationNote: "",
        meetingUrl: "",
        tagsText: "",
      },
    ]);
  }

  async function handleSaveRooms() {
    setSavingRooms(true);
    setError(null);
    try {
      const payload = rooms
        .filter((r) => r.name.trim())
        .map((r, idx) => ({
          id: r.id,
          name: r.name.trim(),
          capacity: Math.max(1, Number(r.capacity) || 1),
          locationNote: r.locationNote.trim(),
          meetingUrl: r.meetingUrl.trim(),
          tags: r.tagsText
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          sortOrder: idx,
        }));

      const res = await fetch(`/api/events/${event.id}/rooms`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rooms: payload }),
      });
      const data = (await res.json()) as { rooms?: RoomDTO[]; error?: string };
      if (!res.ok) {
        setError(data.error || "Could not save rooms.");
        return;
      }
      await onRefresh();
      flashSaved("Rooms saved.");
    } catch {
      setError("Network error while saving rooms.");
    } finally {
      setSavingRooms(false);
    }
  }

  function handleGenerateDailySlots() {
    const startMin = parseMinutes(genStart);
    const endMin = parseMinutes(genEnd);
    const sessionLen = Math.max(10, Number(genSessionMin) || 45);
    const breakLen = Math.max(0, Number(genBreakMin) || 0);
    const lunchStart = 12 * 60 + 30;
    const lunchEnd = 13 * 60 + 30;

    if (endMin <= startMin) return;

    const generated: EditableSlot[] = [];
    let cursor = startMin;
    let sessionIdx = 1;
    let lunchAdded = false;

    while (cursor + sessionLen <= endMin) {
      if (genIncludeLunch && !lunchAdded && cursor >= lunchStart - 15) {
        const lStart = Math.max(cursor, lunchStart);
        const lEnd = Math.min(endMin, Math.max(lStart + 60, lunchEnd));
        generated.push({
          dayNumber: genDayNumber,
          dayLabel: genDayLabel || `Day ${genDayNumber}`,
          startTime: formatMinutes(lStart),
          endTime: formatMinutes(lEnd),
          label: "Lunch Break",
          isBreak: true,
        });
        cursor = lEnd;
        lunchAdded = true;
        continue;
      }

      if (
        genIncludeLunch &&
        !lunchAdded &&
        cursor + sessionLen > lunchStart &&
        cursor < lunchStart
      ) {
        generated.push({
          dayNumber: genDayNumber,
          dayLabel: genDayLabel || `Day ${genDayNumber}`,
          startTime: formatMinutes(lunchStart),
          endTime: formatMinutes(lunchEnd),
          label: "Lunch Break",
          isBreak: true,
        });
        cursor = lunchEnd;
        lunchAdded = true;
        continue;
      }

      generated.push({
        dayNumber: genDayNumber,
        dayLabel: genDayLabel || `Day ${genDayNumber}`,
        startTime: formatMinutes(cursor),
        endTime: formatMinutes(cursor + sessionLen),
        label: `Session ${sessionIdx}`,
        isBreak: false,
      });
      sessionIdx++;
      cursor += sessionLen + breakLen;
    }

    // Replace existing slots for this dayNumber, keep other days intact
    setSlots((prev) => [
      ...prev.filter((s) => s.dayNumber !== genDayNumber),
      ...generated,
    ]);
  }

  function addSlot() {
    const last = slots[slots.length - 1];
    const start = last ? last.endTime : "10:00";
    const end = formatMinutes(parseMinutes(start) + 45);
    setSlots((prev) => [
      ...prev,
      {
        dayNumber: last?.dayNumber ?? 1,
        dayLabel: last?.dayLabel ?? "Day 1",
        startTime: start,
        endTime: end,
        label: `Session ${prev.filter((s) => !s.isBreak).length + 1}`,
        isBreak: false,
      },
    ]);
  }

  async function handleSaveSlots() {
    setSavingSlots(true);
    setError(null);
    try {
      const payload = slots.map((s, idx) => ({
        id: s.id,
        dayNumber: Math.max(1, Number(s.dayNumber) || 1),
        dayLabel: s.dayLabel.trim() || `Day ${s.dayNumber}`,
        startTime: s.startTime,
        endTime: s.endTime,
        label: s.label.trim(),
        isBreak: s.isBreak,
        sortOrder: idx,
      }));

      const res = await fetch(`/api/events/${event.id}/slots`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slots: payload }),
      });
      const data = (await res.json()) as {
        timeSlots?: TimeSlotDTO[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Could not save time slots.");
        return;
      }
      await onRefresh();
      flashSaved("Time slots saved.");
    } catch {
      setError("Network error while saving time slots.");
    } finally {
      setSavingSlots(false);
    }
  }

  return (
    <div className="space-y-8">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700">
          <Check className="h-4 w-4" />
          {savedBanner}
        </div>
      )}

      {/* ROOMS SECTION */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Rooms</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Capacities and equipment tags help the auto-scheduler match
              popular talks to the right space.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={addRoom}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Room
            </button>
            <button
              type="button"
              disabled={savingRooms}
              onClick={handleSaveRooms}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingRooms ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Rooms
            </button>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {rooms.map((room, idx) => {
            const eventFormat = event.settings.eventFormat ?? "in_person";
            const isVirtual = eventFormat === "virtual";
            const showMeetingUrl =
              eventFormat === "virtual" || eventFormat === "hybrid";

            return (
              <div
                key={room.id ?? `new-room-${idx}`}
                className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 md:grid-cols-12 md:items-center"
              >
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Room Name
                  </label>
                  <input
                    type="text"
                    value={room.name}
                    onChange={(e) => {
                      const copy = [...rooms];
                      copy[idx] = { ...copy[idx], name: e.target.value };
                      setRooms(copy);
                    }}
                    placeholder={isVirtual ? "Track 1" : "Main Hall"}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-500">
                    {isVirtual ? "Max Participants" : "Capacity"}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={room.capacity}
                    onChange={(e) => {
                      const copy = [...rooms];
                      copy[idx] = {
                        ...copy[idx],
                        capacity: Math.max(1, Number(e.target.value) || 1),
                      };
                      setRooms(copy);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-500">
                    {isVirtual ? "Room Note (optional)" : "Location Note"}
                  </label>
                  <input
                    type="text"
                    value={room.locationNote}
                    onChange={(e) => {
                      const copy = [...rooms];
                      copy[idx] = {
                        ...copy[idx],
                        locationNote: e.target.value,
                      };
                      setRooms(copy);
                    }}
                    placeholder={
                      isVirtual
                        ? "Host: Alex or Passcode: 1234"
                        : "2nd floor, East wing"
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Equipment Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={room.tagsText}
                    onChange={(e) => {
                      const copy = [...rooms];
                      copy[idx] = { ...copy[idx], tagsText: e.target.value };
                      setRooms(copy);
                    }}
                    placeholder="Projector, Whiteboard"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-1 md:col-span-1 md:pt-4">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveRoom(idx, -1)}
                    title="Move up"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === rooms.length - 1}
                    onClick={() => moveRoom(idx, 1)}
                    title="Move down"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRooms((prev) => prev.filter((_, i) => i !== idx))
                    }
                    title="Remove room"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {showMeetingUrl && (
                  <div className="border-t border-slate-200/80 pt-3 md:col-span-12">
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                      <Video className="h-3.5 w-3.5 text-blue-600" />
                      Meeting Link
                      {eventFormat === "hybrid" && (
                        <span className="font-normal text-slate-400">
                          (optional)
                        </span>
                      )}
                    </label>
                    <input
                      type="url"
                      value={room.meetingUrl}
                      onChange={(e) => {
                        const copy = [...rooms];
                        copy[idx] = {
                          ...copy[idx],
                          meetingUrl: e.target.value,
                        };
                        setRooms(copy);
                      }}
                      placeholder="https://meet.google.com/... or https://zoom.us/j/..."
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* TIME SLOTS SECTION */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Time Slots</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Define session blocks and breaks across one or more Barcamp days.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={addSlot}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Slot
            </button>
            <button
              type="button"
              disabled={savingSlots}
              onClick={handleSaveSlots}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingSlots ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Time Slots
            </button>
          </div>
        </div>

        {/* Quick Daily Slot Generator */}
        <div className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
          <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
            <Wand2 className="h-3.5 w-3.5 text-indigo-600" />
            Generate Daily Slots
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-7 lg:items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Day #
              </label>
              <input
                type="number"
                min={1}
                max={7}
                value={genDayNumber}
                onChange={(e) => {
                  const n = Math.max(1, Number(e.target.value) || 1);
                  setGenDayNumber(n);
                  setGenDayLabel(`Day ${n}`);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Day Label
              </label>
              <input
                type="text"
                value={genDayLabel}
                onChange={(e) => setGenDayLabel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Start
              </label>
              <input
                type="time"
                value={genStart}
                onChange={(e) => setGenStart(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                End
              </label>
              <input
                type="time"
                value={genEnd}
                onChange={(e) => setGenEnd(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Session (min)
              </label>
              <input
                type="number"
                min={10}
                max={240}
                value={genSessionMin}
                onChange={(e) =>
                  setGenSessionMin(Math.max(10, Number(e.target.value) || 45))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Break (min)
              </label>
              <input
                type="number"
                min={0}
                max={120}
                value={genBreakMin}
                onChange={(e) =>
                  setGenBreakMin(Math.max(0, Number(e.target.value) || 0))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleGenerateDailySlots}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <Clock className="h-3.5 w-3.5" />
                Generate
              </button>
            </div>
          </div>
          <label className="mt-2.5 inline-flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={genIncludeLunch}
              onChange={(e) => setGenIncludeLunch(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Insert Lunch Break (12:30 – 13:30)
          </label>
        </div>

        {/* Editable Slots List */}
        <div className="mt-5 space-y-2.5">
          {slots.map((slot, idx) => (
            <div
              key={slot.id ?? `new-slot-${idx}`}
              className={`grid gap-2.5 rounded-xl border p-3 md:grid-cols-12 md:items-center ${
                slot.isBreak
                  ? "border-amber-200/80 bg-amber-50/40"
                  : "border-slate-200 bg-slate-50/50"
              }`}
            >
              <div className="md:col-span-2">
                <input
                  type="text"
                  value={slot.dayLabel}
                  onChange={(e) => {
                    const copy = [...slots];
                    copy[idx] = { ...copy[idx], dayLabel: e.target.value };
                    setSlots(copy);
                  }}
                  placeholder="Day 1"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                />
              </div>
              <div className="md:col-span-2">
                <input
                  type="time"
                  value={slot.startTime}
                  onChange={(e) => {
                    const copy = [...slots];
                    copy[idx] = { ...copy[idx], startTime: e.target.value };
                    setSlots(copy);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                />
              </div>
              <div className="md:col-span-2">
                <input
                  type="time"
                  value={slot.endTime}
                  onChange={(e) => {
                    const copy = [...slots];
                    copy[idx] = { ...copy[idx], endTime: e.target.value };
                    setSlots(copy);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                />
              </div>
              <div className="md:col-span-3">
                <input
                  type="text"
                  value={slot.label}
                  onChange={(e) => {
                    const copy = [...slots];
                    copy[idx] = { ...copy[idx], label: e.target.value };
                    setSlots(copy);
                  }}
                  placeholder="Session label"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="flex items-center justify-between md:col-span-3 md:justify-end md:gap-3">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={slot.isBreak}
                    onChange={(e) => {
                      const copy = [...slots];
                      copy[idx] = { ...copy[idx], isBreak: e.target.checked };
                      setSlots(copy);
                    }}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <Coffee className="h-3.5 w-3.5 text-amber-500" />
                  Break
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setSlots((prev) => prev.filter((_, i) => i !== idx))
                  }
                  title="Delete slot"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
