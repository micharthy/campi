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
    label: "Published",
    className: "bg-[#F2F6F0] text-[#264E36] ring-[#D2E0CC]",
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
    <div className="min-h-screen bg-[#FAF9F5] text-[#161614]">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[#E5E2DC] bg-[#FAF9F5]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-2.5 py-1.5 text-xs font-medium text-stone-600 transition hover:border-stone-400 hover:text-[#161614]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Dashboard</span>
              </Link>

              <span className="hidden h-5 w-px bg-[#E5E2DC] sm:block" />

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-base font-bold tracking-tight text-[#161614] sm:text-lg">
                    {event.title}
                  </h1>
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${phaseCfg.className}`}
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:border-stone-400 hover:text-[#161614]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Public</span>
              </Link>
              <Link
                href={`/e/${event.slug}/display`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#161614] px-3 py-1.5 text-xs font-medium text-[#FAF9F5] transition hover:bg-stone-800"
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
                  className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-medium transition sm:text-sm ${
                    active
                      ? "border-[#D94E28] text-[#161614]"
                      : "border-transparent text-stone-500 hover:border-stone-300 hover:text-[#161614]"
                  }`}
                >
                  <tab.icon
                    className={`h-4 w-4 ${
                      active ? "text-[#D94E28]" : "text-stone-400"
                    }`}
                  />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span className="rounded-md bg-[#FBF2EE] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#D94E28] ring-1 ring-inset ring-[#E8C8BC]">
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
