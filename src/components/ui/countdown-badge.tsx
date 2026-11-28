"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

interface CountdownBadgeProps {
  targetIso: string | null;
  label: string;
  expiredLabel?: string;
  variant?: "light" | "dark";
}

const DAY_MS = 24 * 60 * 60 * 1000;

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");

  if (hours > 0) {
    const hh = String(hours).padStart(2, "0");
    return `${hh}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

function formatDateLabel(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function CountdownBadge({
  targetIso,
  label,
  expiredLabel,
  variant = "light",
}: CountdownBadgeProps) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (!targetIso) return;
    setNow(Date.now());

    const targetTime = new Date(targetIso).getTime();
    if (Number.isNaN(targetTime)) return;

    const intervalMs = targetTime - Date.now() <= DAY_MS ? 1000 : 30000;
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [targetIso]);

  if (!targetIso) return null;

  const targetDate = new Date(targetIso);
  const targetTime = targetDate.getTime();
  if (Number.isNaN(targetTime)) return null;

  const isDark = variant === "dark";

  // Before client hydration, render a timezone-independent placeholder
  if (now === null) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
          isDark
            ? "border-stone-700 bg-stone-900 text-[#FAF9F5]"
            : "border-[#E5E2DC] bg-white text-[#161614]"
        }`}
      >
        <Clock className="h-3.5 w-3.5 opacity-70" />
        <span>{label}</span>
      </span>
    );
  }

  const diffMs = targetTime - now;

  if (diffMs <= 0) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
          isDark
            ? "border-rose-500/40 bg-rose-500/15 text-rose-200"
            : "border-rose-200 bg-rose-50 text-rose-700"
        }`}
      >
        <Clock className="h-3.5 w-3.5" />
        <span>{expiredLabel ?? `${label} ended`}</span>
      </span>
    );
  }

  if (diffMs > DAY_MS) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
          isDark
            ? "border-stone-700 bg-stone-900 text-[#FAF9F5]"
            : "border-[#E5E2DC] bg-white text-[#161614]"
        }`}
      >
        <Clock className="h-3.5 w-3.5 opacity-70" />
        <span>
          {label}{" "}
          <span className="font-mono tabular-nums">
            {formatDateLabel(targetDate)}
          </span>
        </span>
      </span>
    );
  }

  const isUrgent = diffMs <= 5 * 60 * 1000;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
        isUrgent
          ? isDark
            ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
            : "border-amber-300 bg-amber-50 text-amber-900"
          : isDark
            ? "border-stone-700 bg-stone-900 text-[#FAF9F5]"
            : "border-[#E5E2DC] bg-white text-[#161614]"
      }`}
    >
      <Clock className="h-3.5 w-3.5 opacity-80" />
      <span>
        {label}{" "}
        <span className="font-mono tabular-nums">
          {formatCountdown(diffMs)}
        </span>
      </span>
    </span>
  );
}
