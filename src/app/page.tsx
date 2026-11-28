import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  GitBranch,
  LayoutGrid,
  Monitor,
  QrCode,
  SlidersHorizontal,
  Sparkles,
  Users,
  Vote,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="focus:outline-none">
            <BrandLogo size="md" />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#how-it-works" className="transition hover:text-slate-900">
              How it works
            </a>
            <a href="#features" className="transition hover:text-slate-900">
              Highlights
            </a>
            <a href="#open-source" className="transition hover:text-slate-900">
              Open source
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/auth/signin"
              className="rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Sign in
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Host a Barcamp
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
        <div
          className="pointer-events-none absolute inset-x-0 -top-24 h-72 bg-gradient-to-b from-indigo-50/80 via-rose-50/30 to-transparent"
          aria-hidden="true"
        />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-24">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              Open-Source Barcamp &amp; Unconference Platform
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:leading-[1.1]">
              Turn session pitches into a{" "}
              <span className="bg-gradient-to-r from-indigo-600 to-rose-500 bg-clip-text text-transparent">
                conflict-free schedule
              </span>{" "}
              in minutes.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Campi replaces sticky-note walls and manual spreadsheets. Collect
              proposals weeks ahead or live in the room, let attendees vote by
              scanning a QR code, and auto-assign sessions to the right rooms.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                Host a Barcamp
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                See the 3-step flow
              </a>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Zero app download for attendees
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Conflict-aware room solver
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                MIT Licensed &amp; self-hostable
              </span>
            </div>
          </div>

          {/* Interactive-looking Schedule Preview */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-lg shadow-slate-200/60 sm:p-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                    Live Schedule Builder
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    Civic Tech Barcamp 2026
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  0 speaker conflicts
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <div className="px-1">Main Hall (80)</div>
                <div className="px-1">Workshop A (35)</div>
                <div className="px-1">Breakout B (20)</div>
              </div>

              <div className="mt-2 space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-indigo-200 bg-white p-2.5 shadow-xs">
                    <p className="text-xs font-semibold text-slate-900 line-clamp-2">
                      Local-First Apps in Practice
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">Maya Chen</p>
                    <span className="mt-2 inline-flex rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                      68 / 80 votes
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs">
                    <p className="text-xs font-semibold text-slate-900 line-clamp-2">
                      Hands-On Design Systems
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">Jonas K.</p>
                    <span className="mt-2 inline-flex rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                      31 / 35 votes
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs">
                    <p className="text-xs font-semibold text-slate-900 line-clamp-2">
                      Open Data Roundtable
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">Priya S.</p>
                    <span className="mt-2 inline-flex rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                      18 / 20 votes
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-dashed border-slate-300 bg-slate-100/80 px-3 py-1.5 text-center text-[11px] font-medium text-slate-500">
                  11:00 – 11:15 · Coffee Break
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs">
                    <p className="text-xs font-semibold text-slate-900 line-clamp-2">
                      AI Agents Without the Hype
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">Alex Rivera</p>
                    <span className="mt-2 inline-flex rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                      74 / 80 votes
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs">
                    <p className="text-xs font-semibold text-slate-900 line-clamp-2">
                      Lightning Demos (5 min)
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">Community</p>
                    <span className="mt-2 inline-flex rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                      29 / 35 votes
                    </span>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-2.5 shadow-xs">
                    <p className="text-xs font-semibold text-slate-900 line-clamp-2">
                      Postgres Performance Clinic
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">Samir Patel</p>
                    <span className="mt-2 inline-flex rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                      22 / 20 · Swap?
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Barcamp Flow */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            How Campi Works
          </p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
            From opening circle to published agenda in three steps
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              step: "01",
              icon: QrCode,
              title: "Configure & share QR",
              description:
                "Define your rooms, capacities, and daily time slots in seconds. Share a proposal link weeks ahead or project the event QR code on the morning of your Barcamp.",
            },
            {
              step: "02",
              icon: Vote,
              title: "Propose & vote live",
              description:
                "Attendees submit session ideas and vote on their phones—no account required. Start a live countdown timer, moderate proposals if needed, and watch votes roll in.",
            },
            {
              step: "03",
              icon: LayoutGrid,
              title: "Auto-schedule & publish",
              description:
                "Generate a conflict-aware grid with one click. Pin keynotes, swap rooms with two clicks, and publish instantly to attendee phones and venue projector screens.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-indigo-200 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <item.icon className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold tracking-widest text-slate-400">
                  STEP {item.step}
                </span>
              </div>
              <h3 className="mt-5 text-lg font-bold text-slate-900">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Highlights */}
      <section
        id="features"
        className="border-y border-slate-200/80 bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Built for Real Unconferences
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              Every host control you need, none of the clutter
            </h2>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {[
              {
                icon: CalendarClock,
                title: "Weeks-ahead or live proposals",
                description:
                  "Open submissions ahead of the event with a calendar deadline and shareable proposal link—or keep everything spontaneous on the day.",
              },
              {
                icon: SlidersHorizontal,
                title: "Conflict-aware room matching",
                description:
                  "Automatically matches popular talks to larger rooms, avoids double-booking speakers, and minimizes attendee schedule overlaps based on voting ballots.",
              },
              {
                icon: Users,
                title: "Zero-signup mobile voting",
                description:
                  "Attendees scan the QR code and vote immediately. Need stricter rules? Enable email magic-link verification, vote caps, or a venue join code.",
              },
              {
                icon: Monitor,
                title: "Projector display mode",
                description:
                  "Dedicated high-contrast display view shows live countdowns, the join QR code, and the full room-by-time-slot schedule for hallway TVs and main stage screens.",
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="flex gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-6"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-xs ring-1 ring-slate-200">
                  <feature.icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {feature.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Open Source & CTA */}
      <section id="open-source" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-8 rounded-3xl bg-slate-900 p-8 text-white shadow-xl sm:p-12 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-200">
              <GitBranch className="h-3.5 w-3.5" />
              Open Source · MIT License
            </div>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Ready to run your next Barcamp?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
              Sign in with a magic link and create your event in under a minute.
              Default rooms and time slots are pre-filled so you can start
              collecting topics right away.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-400"
            >
              Host a Barcamp
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="https://github.com/micharthy/campi"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              <GitBranch className="h-4 w-4" />
              View on GitHub
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" />
            <span className="text-slate-300">·</span>
            <span>campi.fyi</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span>Open-source Barcamp topic voting &amp; conflict-aware scheduling.</span>
            <a
              href="https://github.com/micharthy/campi"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-slate-700 transition hover:text-indigo-600"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
