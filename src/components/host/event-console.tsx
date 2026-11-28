"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarRange,
  DoorOpen,
  ExternalLink,
  MessageSquare,
  Monitor,
  Radio,
  Settings,
} from "lucide-react";
import type { EventPhase, HostEventDetailDTO } from "@/lib/api-types";
import { BrandLogo } from "@/components/ui/brand-logo";
import { CountdownBadge } from "@/components/ui/countdown-badge";
import { LiveControlTab } from "@/components/host/live-control-tab";
import { TopicsTab } from "@/components/host/topics-tab";
import { ScheduleBuilderTab } from "@/components/host/schedule-builder-tab";
import { RoomsSlotsTab } from "@/components/host/rooms-slots-tab";
import { SettingsTab } from "@/components/host/settings-tab";

type TabId = "live" | "topics" | "schedule" | "rooms" | "settings";

interface EventConsoleProps {
  initialEvent: HostEventDetailDTO;
}

const PHASE_BADGES: Record<EventPhase, { label: string; className: string }> = {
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
    label: "Published",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
};

export function EventConsole({ initialEvent }: EventConsoleProps) {
  const [event, setEvent] = useState<HostEventDetailDTO>(initialEvent);
  const [activeTab, setActiveTab] = useState<TabId>("live");

  const refreshEvent = useCallback(async () => {
    try {
      const res = await fetch(`/api/events/${initialEvent.id}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { event?: HostEventDetailDTO };
      if (data.event) {
        setEvent(data.event);
      }
    } catch {
      // Silently ignore transient polling errors
    }
  }, [initialEvent.id]);

  // Poll every 8s when tab is visible so live votes & incoming topics appear automatically
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshEvent();
      }
    }, 8000);
    return () => window.clearInterval(id);
  }, [refreshEvent]);

  const phaseCfg = PHASE_BADGES[event.effective.phase] ?? PHASE_BADGES.setup;

  const tabs: Array<{
    id: TabId;
    label: string;
    icon: typeof Radio;
    badge?: number;
  }> = [
    { id: "live", label: "Live Control", icon: Radio },
    {
      id: "topics",
      label: "Topics",
      icon: MessageSquare,
      badge:
        event.stats.pendingTopics > 0 ? event.stats.pendingTopics : undefined,
    },
    { id: "schedule", label: "Schedule Builder", icon: CalendarRange },
    { id: "rooms", label: "Rooms & Slots", icon: DoorOpen },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Dashboard</span>
              </Link>

              <span className="hidden h-5 w-px bg-slate-200 sm:block" />

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-base font-extrabold text-slate-900 sm:text-lg">
                    {event.title}
                  </h1>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${phaseCfg.className}`}
                  >
                    {phaseCfg.label}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {event.effective.votingOpen && event.votingClosesAt && (
                <div className="hidden md:block">
                  <CountdownBadge
                    targetIso={event.votingClosesAt}
                    label="Voting"
                  />
                </div>
              )}

              <Link
                href={`/e/${event.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Public</span>
              </Link>
              <Link
                href={`/e/${event.slug}/display`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <Monitor className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Projector</span>
              </Link>
              <Link
                href="/"
                className="ml-1 hidden lg:block"
                aria-label="Campi Home"
              >
                <BrandLogo size="sm" />
              </Link>
            </div>
          </div>

          {/* Tab Navigation */}
          <nav
            className="-mb-px flex gap-1 overflow-x-auto"
            aria-label="Event console sections"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? "border-indigo-600 text-indigo-600"
                      : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  <tab.icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Active Tab Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === "live" && (
          <LiveControlTab event={event} onEventChange={setEvent} />
        )}
        {activeTab === "topics" && (
          <TopicsTab event={event} onRefresh={refreshEvent} />
        )}
        {activeTab === "schedule" && (
          <ScheduleBuilderTab
            event={event}
            onEventChange={setEvent}
            onRefresh={refreshEvent}
          />
        )}
        {activeTab === "rooms" && (
          <RoomsSlotsTab event={event} onRefresh={refreshEvent} />
        )}
        {activeTab === "settings" && (
          <SettingsTab event={event} onEventChange={setEvent} />
        )}
      </main>
    </div>
  );
}
