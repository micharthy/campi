import Link from "next/link";
import { ArrowRight, ArrowUpRight, Coffee } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#161614]">
      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#E5E2DC] bg-[#FAF9F5]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="focus:outline-none">
            <BrandLogo size="md" />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-stone-600 md:flex">
            <a
              href="#how-it-works"
              className="transition hover:text-[#161614]"
            >
              How it works
            </a>
            <a
              href="https://github.com/micharthy/campi"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 transition hover:text-[#161614]"
            >
              GitHub
              <ArrowUpRight className="h-3.5 w-3.5 text-stone-400" />
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/auth/signin"
              className="rounded-lg px-3 py-2 text-sm font-medium text-stone-600 transition hover:bg-stone-200/60 hover:text-[#161614]"
            >
              Sign in
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#161614] px-4 py-2 text-sm font-medium text-[#FAF9F5] transition hover:bg-stone-800"
            >
              Create a Barcamp
            </Link>
          </div>
        </div>
      </header>

      {/* Asymmetric Editorial Hero */}
      <section className="border-b border-[#E5E2DC]">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-10 lg:py-24">
          <div className="lg:col-span-6">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#D94E28]">
              OPEN-SOURCE UNCONFERENCE TOOL · MIT
            </p>

            <h1 className="mt-4 text-4xl font-bold tracking-tight text-[#161614] sm:text-5xl lg:leading-[1.08]">
              Unconference scheduling without the sticky-note chaos.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-600 sm:text-[17px]">
              Collect session proposals weeks ahead or live during your opening
              circle, and let attendees vote on their phones by scanning a QR
              code. Campi builds the agenda from attendee votes, matches popular
              talks to room sizes, and publishes a clean grid for phones and
              hallway projectors.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-[#161614] px-5 py-3 text-sm font-medium text-[#FAF9F5] transition hover:bg-stone-800"
              >
                Create a Barcamp
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-4 py-3 text-sm font-medium text-stone-700 transition hover:border-stone-400 hover:text-[#161614]"
              >
                How it works
              </a>
            </div>
          </div>

          {/* Tactile Session Board Mockup */}
          <div className="lg:col-span-6">
            <div className="rounded-xl border border-[#E5E2DC] bg-[#F2EFE8] p-4 sm:p-5">
              {/* Board Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E0DCD3] pb-3">
                <div>
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#D94E28]">
                    SESSION BOARD
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[#161614]">
                    Civic Tech Barcamp · Day 1
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE5D8] bg-[#F2F6F0] px-2 py-1 font-mono text-[11px] tabular-nums text-[#264E36]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#2E7D4F]" />
                  6 sessions · 3 rooms
                </span>
              </div>

              {/* Room Columns */}
              <div className="mt-3.5 grid grid-cols-3 gap-2 font-mono text-[10px] uppercase tracking-wider text-stone-500 tabular-nums">
                <div className="truncate px-0.5">MAIN HALL · 80</div>
                <div className="truncate px-0.5">WORKSHOP A · 35</div>
                <div className="truncate px-0.5">BREAKOUT B · 20</div>
              </div>

              {/* Slot 1 */}
              <div className="mt-2">
                <p className="mb-1.5 font-mono text-[11px] tabular-nums text-stone-500">
                  10:00–10:45
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <div className="flex flex-col justify-between rounded-lg border border-[#E5DFD2] bg-[#FFFDF8] p-2.5">
                    <div>
                      <p className="text-xs font-semibold leading-snug text-[#161614]">
                        Local-First Apps in Practice
                      </p>
                      <p className="mt-1 text-[11px] text-stone-500">
                        Maya Chen
                      </p>
                    </div>
                    <p className="mt-2.5 font-mono text-[11px] font-medium tabular-nums text-[#D94E28]">
                      68 votes
                    </p>
                  </div>

                  <div className="flex flex-col justify-between rounded-lg border border-[#D8E2D4] bg-[#F3F7F1] p-2.5">
                    <div>
                      <p className="text-xs font-semibold leading-snug text-[#161614]">
                        Hands-On Design Systems
                      </p>
                      <p className="mt-1 text-[11px] text-stone-500">
                        Jonas K.
                      </p>
                    </div>
                    <p className="mt-2.5 font-mono text-[11px] tabular-nums text-stone-600">
                      31 votes
                    </p>
                  </div>

                  <div className="flex flex-col justify-between rounded-lg border border-[#EAE0BF] bg-[#FDF8E7] p-2.5">
                    <div>
                      <p className="text-xs font-semibold leading-snug text-[#161614]">
                        Open Data Roundtable
                      </p>
                      <p className="mt-1 text-[11px] text-stone-500">
                        Priya S.
                      </p>
                    </div>
                    <p className="mt-2.5 font-mono text-[11px] tabular-nums text-stone-600">
                      18 votes
                    </p>
                  </div>
                </div>
              </div>

              {/* Coffee Divider */}
              <div className="my-3 border-y border-dashed border-[#D6D1C7] py-1.5 text-center font-mono text-[11px] tabular-nums text-stone-500">
                11:00–11:15 · Coffee
              </div>

              {/* Slot 2 */}
              <div>
                <p className="mb-1.5 font-mono text-[11px] tabular-nums text-stone-500">
                  11:15–12:00
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <div className="flex flex-col justify-between rounded-lg border border-[#EAE0BF] bg-[#FDF8E7] p-2.5">
                    <div>
                      <p className="text-xs font-semibold leading-snug text-[#161614]">
                        AI Agents Without the Hype
                      </p>
                      <p className="mt-1 text-[11px] text-stone-500">
                        Alex Rivera
                      </p>
                    </div>
                    <p className="mt-2.5 font-mono text-[11px] font-medium tabular-nums text-[#D94E28]">
                      74 votes
                    </p>
                  </div>

                  <div className="flex flex-col justify-between rounded-lg border border-[#E5DFD2] bg-[#FFFDF8] p-2.5">
                    <div>
                      <p className="text-xs font-semibold leading-snug text-[#161614]">
                        Lightning Demos (5 min)
                      </p>
                      <p className="mt-1 text-[11px] text-stone-500">
                        Community
                      </p>
                    </div>
                    <p className="mt-2.5 font-mono text-[11px] tabular-nums text-stone-600">
                      29 votes
                    </p>
                  </div>

                  <div className="flex flex-col justify-between rounded-lg border border-[#E6CFC7] bg-[#FBF2EE] p-2.5">
                    <div>
                      <p className="text-xs font-semibold leading-snug text-[#161614]">
                        Postgres Performance Clinic
                      </p>
                      <p className="mt-1 text-[11px] text-stone-500">
                        Samir Patel
                      </p>
                    </div>
                    <p className="mt-2.5 font-mono text-[11px] font-medium tabular-nums text-[#D94E28]">
                      22 / 20 · swap?
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Column Typographic Workflow */}
      <section
        id="how-it-works"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20"
      >
        <div className="max-w-xl">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#D94E28]">
            HOW IT WORKS
          </p>
          <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#161614] sm:text-3xl">
            From opening circle to published grid in three steps.
          </h2>
        </div>

        <div className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
          {[
            {
              step: "01",
              title: "Set up rooms & share the QR",
              body: "Enter your rooms, seat counts, and daily time slots. Share a link weeks ahead or put the QR code on the main screen when doors open.",
            },
            {
              step: "02",
              title: "Collect pitches & vote live",
              body: "Attendees propose topics and cast votes from their phones without creating an account. Run a countdown timer and moderate if needed.",
            },
            {
              step: "03",
              title: "Match rooms & publish",
              body: "Auto-assign talks to rooms by vote demand and ballot overlap, pin keynotes, swap slots with two clicks, and publish to phones and projectors.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="border-t border-[#E5E2DC] pt-5"
            >
              <span className="font-mono text-xs font-semibold tabular-nums text-[#D94E28]">
                {item.step}
              </span>
              <h3 className="mt-3 text-base font-semibold text-[#161614]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 2x2 Utility List */}
      <section
        id="features"
        className="border-y border-[#E5E2DC] bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-xl">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-stone-500">
              BUILT FOR REAL ROOMS
            </p>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#161614] sm:text-3xl">
              Practical controls, zero bloat.
            </h2>
          </div>

          <div className="mt-10 grid border-t border-[#E5E2DC] sm:grid-cols-2">
            {[
              {
                title: "Weeks-ahead or live pitches",
                description:
                  "Open topic submissions ahead of time with a calendar deadline, or keep everything spontaneous on the morning of the event.",
              },
              {
                title: "Room-size matching",
                description:
                  "Popular sessions automatically land in your largest rooms, and overlapping interests are spread across time slots.",
              },
              {
                title: "Zero-signup mobile voting",
                description:
                  "Scan the QR code and vote immediately. Need tighter guardrails? Turn on email magic-link verification, vote caps, or a venue join code.",
              },
              {
                title: "White-label & projector mode",
                description:
                  "Set your event accent color, add your own logo, hide Campi attribution, and run a high-contrast display view for hallway TVs.",
              },
            ].map((item, idx) => (
              <div
                key={item.title}
                className={`border-b border-[#E5E2DC] py-6 sm:py-8 ${
                  idx % 2 === 0 ? "sm:border-r sm:pr-10" : "sm:pl-10"
                }`}
              >
                <h3 className="text-base font-semibold text-[#161614]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Open-Source Strip */}
      <section
        id="open-source"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20"
      >
        <div className="flex flex-col items-start justify-between gap-8 rounded-xl border border-[#E5E2DC] bg-[#F2EFE8]/70 p-7 sm:p-10 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#D94E28]">
              MIT LICENSE · FREE TO SELF-HOST
            </p>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#161614] sm:text-3xl">
              Ready to run your next Barcamp?
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-stone-600 sm:text-base">
              Sign in with a magic link and spin up an event in under a minute.
              Rooms and time slots come pre-filled so you can start collecting
              topics right away.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg bg-[#161614] px-5 py-2.5 text-sm font-medium text-[#FAF9F5] transition hover:bg-stone-800"
            >
              Create a Barcamp
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="https://github.com/micharthy/campi"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-4 py-2.5 text-sm font-medium text-[#161614] transition hover:border-stone-400"
            >
              View source on GitHub
              <ArrowUpRight className="h-3.5 w-3.5 text-stone-400" />
            </a>
            <a
              href="https://buymeacoffee.com/micharthy"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-4 py-2.5 text-sm font-medium text-stone-700 transition hover:border-stone-400 hover:text-[#161614]"
            >
              <Coffee className="h-3.5 w-3.5 text-[#D94E28]" />
              Buy me a coffee
            </a>
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-[#E5E2DC] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-stone-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" />
            <span className="text-stone-300">·</span>
            <span className="font-mono text-[11px] text-stone-500">
              campi.fyi
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <a
              href="https://github.com/micharthy/campi"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-stone-600 transition hover:text-[#161614]"
            >
              GitHub
            </a>
            <a
              href="https://buymeacoffee.com/micharthy"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-stone-600 transition hover:text-[#D94E28]"
            >
              <Coffee className="h-3.5 w-3.5 text-[#D94E28]" />
              Buy me a coffee
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
