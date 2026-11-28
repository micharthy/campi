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
  Star,
} from "lucide-react";
import type { EventPhase, HostEventDetailDTO } from "@/lib/api-types";
import { BrandLogo } from "@/components/ui/brand-logo";
import { CountdownBadge } from "@/components/ui/countdown-badge";
import { LiveControlTab } from "@/components/host/live-control-tab";
import { TopicsTab } from "@/components/host/topics-tab";
import { ScheduleBuilderTab } from "@/components/host/schedule-builder-tab";
import { RoomsSlotsTab } from "@/components/host/rooms-slots-tab";
import { FeedbackTab } from "@/components/host/feedback-tab";
import { SettingsTab } from "@/components/host/settings-tab";

type TabId = "live" | "topics" | "schedule" | "rooms" | "feedback" | "settings";

interface EventConsoleProps {
  initialEvent: HostEventDetailDTO;
}

const PHASE_BADGES: Record<EventPhase, { label: string; className: string }> = {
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
    label: "Published",
    className: "bg-emerald-50 text-emerald-800 ring-emerald-200",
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
    {
      id: "feedback",
      label: "Feedback",
      icon: Star,
      badge:
        event.feedbackSummary.totalResponses > 0
          ? event.feedbackSummary.totalResponses
          : undefined,
    },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Dashboard</span>
              </Link>

              <span className="hidden h-5 w-px bg-zinc-200 sm:block" />

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-base font-bold tracking-tight text-zinc-950 sm:text-lg">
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Public</span>
              </Link>
              <Link
                href={`/e/${event.slug}/display`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800"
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
                      ? "border-blue-600 text-zinc-950"
                      : "border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-950"
                  }`}
                >
                  <tab.icon
                    className={`h-4 w-4 ${
                      active ? "text-blue-600" : "text-zinc-400"
                    }`}
                  />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span className="rounded-md bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-blue-700 ring-1 ring-inset ring-blue-200">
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
        {activeTab === "feedback" && <FeedbackTab event={event} />}
        {activeTab === "settings" && (
          <SettingsTab event={event} onEventChange={setEvent} />
        )}
      </main>
    </div>
  );
}
