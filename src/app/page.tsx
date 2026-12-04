import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CalendarClock,
  Check,
  Coffee,
  GitBranch,
  LayoutGrid,
  MapPin,
  MessageSquareText,
  Monitor,
  Palette,
  QrCode,
  UserCheck,
  UserPlus,
  Users,
  Video,
  Vote,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { loadUpcomingPublicEvents } from "@/lib/event-queries";

export const revalidate = 300;

function formatDirectoryDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

// One attendee's day, planned two ways (illustrates how votes reduce clashes)
const CLASH_EXAMPLE = [
  {
    title: "Planned without votes",
    withCampi: false,
    slots: [
      { time: "10:00", attending: "Local-First Apps", missed: "Postgres Clinic" },
      { time: "11:15", attending: "AI Agents", missed: null },
      { time: "13:30", attending: null, missed: null },
    ],
    result: "Lena sees 2 of 3",
  },
  {
    title: "Planned with Campi",
    withCampi: true,
    slots: [
      { time: "10:00", attending: "Local-First Apps", missed: null },
      { time: "11:15", attending: "AI Agents", missed: null },
      { time: "13:30", attending: "Postgres Clinic", missed: null },
    ],
    result: "Lena sees all 3",
  },
];

export default async function HomePage() {
  const upcomingDirectory = await loadUpcomingPublicEvents(8);
  const baseUrl = (process.env.APP_URL || "https://www.campi.fyi").replace(/\/+$/, "");

  const softwareJsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Campi",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: baseUrl,
    description:
      "Open-source Barcamp topic voting and scheduling platform. Collect session proposals, let attendees vote via QR code, and match popular sessions to room capacities.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "EUR",
    },
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareJsonLd) }}
      />
      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="focus:outline-none">
            <BrandLogo size="md" />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-zinc-600 md:flex">
            <a href="#how-it-works" className="transition hover:text-zinc-950">
              How it works
            </a>
            <a href="#features" className="transition hover:text-zinc-950">
              Features
            </a>
            <a
              href="https://github.com/micharthy/campi"
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-zinc-950"
            >
              GitHub
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/auth/signin"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-950"
            >
              Sign in
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-zinc-800"
            >
              Host a Barcamp
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-zinc-200/80 bg-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "radial-gradient(#d4d4d8 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
          aria-hidden="true"
        />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-24">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
              Open-source Barcamp &amp; unconference tool
            </div>

            <h1 className="mt-5 text-4xl font-bold tracking-tight text-zinc-950 sm:text-5xl lg:leading-[1.08]">
              Barcamp scheduling, sorted by your crowd.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-600 sm:text-lg">
              Collect session proposals weeks ahead or live during opening remarks,
              let attendees vote by scanning a QR code, and match the most requested
              sessions to your largest rooms.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
              >
                Create a Barcamp
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/demo"
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-5 py-3 text-sm font-semibold text-zinc-700 shadow-xs transition hover:bg-zinc-50"
              >
                Try live demo
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-blue-600" />
                No app download for attendees
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-blue-600" />
                Automatic room-size matching
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-blue-600" />
                MIT licensed &amp; self-hostable
              </span>
            </div>
          </div>

          {/* Live Schedule Preview Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50/90 p-4 shadow-xl shadow-zinc-200/60 sm:p-5">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-3.5">
                <div>
                  <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-blue-600">
                    campi.fyi/e/berlin-2026
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-zinc-950">
                    Civic Tech Barcamp
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Schedule live
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 font-mono text-[11px] font-semibold text-zinc-500">
                <div className="flex items-center justify-between px-1">
                  <span>Main Hall</span>
                  <span className="text-zinc-400">80</span>
                </div>
                <div className="flex items-center justify-between px-1">
                  <span>Room A</span>
                  <span className="text-zinc-400">35</span>
                </div>
                <div className="flex items-center justify-between px-1">
                  <span>Room B</span>
                  <span className="text-zinc-400">20</span>
                </div>
              </div>

              <div className="mt-2 space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-blue-200 bg-white p-3 shadow-xs">
                    <p className="text-xs font-semibold leading-snug text-zinc-950">
                      Local-First Apps in Practice
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-500">Maya Chen</p>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div className="h-full w-[85%] rounded-full bg-blue-600" />
                    </div>
                    <p className="mt-1 font-mono text-[10px] font-medium text-blue-700">
                      68 / 80 votes
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-xs">
                    <p className="text-xs font-semibold leading-snug text-zinc-950">
                      Hands-On Design Systems
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-500">Jonas K.</p>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div className="h-full w-[88%] rounded-full bg-emerald-500" />
                    </div>
                    <p className="mt-1 font-mono text-[10px] font-medium text-zinc-600">
                      31 / 35 votes
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-xs">
                    <p className="text-xs font-semibold leading-snug text-zinc-950">
                      Open Data Roundtable
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-500">Priya S.</p>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div className="h-full w-[90%] rounded-full bg-emerald-500" />
                    </div>
                    <p className="mt-1 font-mono text-[10px] font-medium text-zinc-600">
                      18 / 20 votes
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-100/80 px-3 py-1.5 text-center font-mono text-[11px] text-zinc-500">
                  11:00 – 11:15 · Coffee Break
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-xs">
                    <p className="text-xs font-semibold leading-snug text-zinc-950">
                      AI Agents in Production
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-500">Alex Rivera</p>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div className="h-full w-[92%] rounded-full bg-blue-600" />
                    </div>
                    <p className="mt-1 font-mono text-[10px] font-medium text-blue-700">
                      74 / 80 votes
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-xs">
                    <p className="text-xs font-semibold leading-snug text-zinc-950">
                      5-Min Lightning Demos
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-500">Community</p>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div className="h-full w-[82%] rounded-full bg-emerald-500" />
                    </div>
                    <p className="mt-1 font-mono text-[10px] font-medium text-zinc-600">
                      29 / 35 votes
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 shadow-xs">
                    <p className="text-xs font-semibold leading-snug text-zinc-950">
                      Postgres Query Clinic
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-500">Samir Patel</p>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-amber-100">
                      <div className="h-full w-full rounded-full bg-amber-500" />
                    </div>
                    <p className="mt-1 font-mono text-[10px] font-medium text-amber-800">
                      22 / 20 · Swap?
                    </p>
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
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-blue-600">
            How it works
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950">
            From opening remarks to live agenda in three steps
          </h2>
        </div>

        {/* 28-second Walkthrough Video */}
        <div className="mx-auto mt-10 max-w-4xl">
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-lg shadow-zinc-200/60">
            <video
              src="/campi-demo.mp4"
              poster="/campi-demo-poster.png"
              autoPlay
              loop
              muted
              playsInline
              controls
              preload="metadata"
              aria-label="Campi 28-second walkthrough: QR code voting, room-size scheduling, projector display, virtual rooms, and session feedback"
              className="aspect-video w-full bg-zinc-50 object-cover"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-zinc-50/80 px-4 py-3 text-xs text-zinc-500 sm:px-5">
              <span className="font-mono">
                28s walkthrough · QR voting → room matching → projector &amp; feedback
              </span>
              <Link
                href="/demo"
                className="font-semibold text-blue-600 transition hover:text-blue-700"
              >
                Try the interactive demo &rarr;
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              step: "01",
              icon: QrCode,
              title: "Set up & share one QR code",
              description:
                "Configure your rooms, capacities, and daily time slots in seconds. Send a proposal link weeks ahead or project the QR code during opening remarks.",
            },
            {
              step: "02",
              icon: Vote,
              title: "Pitch topics & vote live",
              description:
                "Attendees propose sessions and tap what they want to attend right from their phone. Run a countdown timer, moderate topics if needed, and watch interest build.",
            },
            {
              step: "03",
              icon: LayoutGrid,
              title: "Match rooms & publish",
              description:
                "Generate a draft grid with popular sessions in your largest rooms. Pin key talks, swap any slot in two clicks, and publish to attendee phones and venue screens.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs transition hover:border-zinc-300 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900">
                  <item.icon className="h-5 w-5" />
                </span>
                <span className="font-mono text-xs font-semibold text-zinc-400">
                  {item.step}
                </span>
              </div>
              <h3 className="mt-5 text-lg font-bold text-zinc-950">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Fewer Session Clashes */}
      <section
        id="fewer-clashes"
        className="mx-auto grid max-w-6xl scroll-mt-24 gap-10 px-4 pb-16 sm:px-6 sm:pb-20 lg:grid-cols-12 lg:items-center lg:gap-12"
      >
        <div className="lg:col-span-5">
          <h2 className="text-balance text-3xl font-bold tracking-tight text-zinc-950">
            Attendees see more of the talks they want
          </h2>
          <p className="mt-4 text-base leading-relaxed text-zinc-600">
            Nobody likes choosing between two great sessions. Campi looks at
            everyone&rsquo;s votes and spreads the sessions people want across the
            day, so clashes don&rsquo;t pile up on the same few attendees.
          </p>
          <p className="mt-3 text-base leading-relaxed text-zinc-600">
            Before you publish, you can see how many attendees have no avoidable
            clashes.
          </p>
        </div>

        <div className="lg:col-span-7">
          <p className="text-sm font-semibold text-zinc-950">
            Lena voted for 3 sessions
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {CLASH_EXAMPLE.map((day) => (
              <div
                key={day.title}
                className={`rounded-2xl border bg-white p-5 ${
                  day.withCampi
                    ? "border-blue-600 shadow-lg shadow-zinc-200/60"
                    : "border-zinc-200"
                }`}
              >
                <h3
                  className={`text-sm font-bold ${
                    day.withCampi ? "text-blue-600" : "text-zinc-600"
                  }`}
                >
                  {day.title}
                </h3>
                {day.slots.map((slot) => (
                  <div key={slot.time} className="mt-3">
                    <p className="font-mono text-xs text-zinc-500">{slot.time}</p>
                    <div className="mt-1 grid auto-cols-fr grid-flow-col gap-2 text-sm font-semibold leading-tight">
                      {slot.attending ? (
                        <div className="flex h-16 items-center rounded-xl border border-blue-200 bg-blue-50 px-3 text-zinc-950">
                          {slot.attending}
                        </div>
                      ) : (
                        <div className="flex h-16 items-center rounded-xl border border-dashed border-zinc-300 px-3 font-normal text-zinc-500">
                          Nothing Lena picked
                        </div>
                      )}
                      {slot.missed && (
                        <div className="flex h-16 flex-col justify-center rounded-xl border border-amber-200 bg-amber-50 px-3 text-amber-800">
                          {slot.missed}
                          <span className="text-xs font-medium">Missed</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                <p
                  className={`mt-4 text-base font-bold ${
                    day.withCampi ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {day.result}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Upcoming Public Barcamps Directory (auto-shown once >= 8 upcoming public events exist) */}
      {upcomingDirectory.meetsThreshold && (
        <section
          id="upcoming"
          className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-20"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-blue-600">
                Upcoming Barcamps
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950">
                Happening soon on Campi
              </h2>
            </div>
            <span className="font-mono text-xs text-zinc-500">
              {upcomingDirectory.totalCount} upcoming public events
            </span>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {upcomingDirectory.events.slice(0, 12).map((ev) => (
              <Link
                key={ev.id}
                href={`/e/${ev.slug}`}
                className="group flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs transition hover:border-blue-300 hover:shadow-sm"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-blue-600">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDirectoryDate(ev.eventDate)}
                  </span>
                  <h3 className="mt-2.5 text-base font-bold text-zinc-950 transition group-hover:text-blue-600">
                    {ev.title}
                  </h3>
                  {ev.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-600">
                      {ev.description}
                    </p>
                  )}
                </div>
                {ev.location && (
                  <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-zinc-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    <span className="truncate">{ev.location}</span>
                  </p>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Features */}
      <section
        id="features"
        className="border-y border-zinc-200/80 bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-blue-600">
              Built for real unconferences
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950">
              Sensible defaults, configurable when you need it
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Video,
                title: "In-person, virtual, or hybrid",
                description:
                  "Switch between physical venues, online meeting rooms (Zoom, Meet, Jitsi, Teams), or hybrid setups—with one-click Join Room buttons and .ics links.",
                badge: "NEW" as "NEW" | "Pro" | null,
              },
              {
                icon: CalendarClock,
                title: "Weeks-ahead or live proposals",
                description:
                  "Share a direct proposal link with a calendar deadline before the event, or keep pitching spontaneous in the room.",
                badge: null,
              },
              {
                icon: Users,
                title: "Zero-friction mobile voting",
                description:
                  "Attendees scan and vote with one tap. Want tighter controls? Enable email magic-link verification, vote budgets, or a join PIN.",
                badge: null,
              },
              {
                icon: Monitor,
                title: "Big-screen projector mode",
                description:
                  "High-contrast display view shows your QR code, live countdown, and topics—then switches to the full room schedule once published.",
                badge: null,
              },
              {
                icon: MessageSquareText,
                title: "Private session feedback",
                description:
                  "Once the schedule is live, attendees can rate sessions (1–5 stars) and send short private notes straight to the host dashboard.",
                badge: null,
              },
              {
                icon: UserCheck,
                title: "Speaker links & personal agendas",
                description:
                  "Speakers can add a short tagline and LinkedIn, GitHub, or site link. Attendees filter to their voted sessions and export to .ics.",
                badge: null,
              },
              {
                icon: Palette,
                title: "Custom branding & white-labeling",
                description:
                  "Match your Barcamp with a custom accent color, your own logo, hidden Campi attribution, and custom domain support via contact@campi.fyi.",
                badge: "Pro",
              },
              {
                icon: UserPlus,
                title: "Co-host collaboration",
                description:
                  "Invite co-organizers by email to moderate incoming topics, run voting timers, and tweak the schedule together on event day.",
                badge: "Pro",
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="flex flex-col rounded-2xl border border-zinc-200 bg-zinc-50/60 p-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-blue-600 shadow-xs">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  {feature.badge && (
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide ${
                        feature.badge === "NEW"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-blue-200 bg-blue-50 text-blue-700"
                      }`}
                    >
                      {feature.badge}
                    </span>
                  )}
                </div>
                <h3 className="mt-4 text-base font-bold text-zinc-950">
                  {feature.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Open Source & CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-8 rounded-2xl bg-zinc-950 p-8 text-white shadow-lg sm:p-12 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 font-mono text-xs text-zinc-300">
              <GitBranch className="h-3.5 w-3.5 text-blue-400" />
              Open Source · MIT License
            </div>
            <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to run your next Barcamp?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">
              Sign in with a magic link and spin up your event in under a minute.
              Default rooms and time slots are ready to go out of the box.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500"
            >
              Create a Barcamp
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="https://github.com/micharthy/campi"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-5 py-3 text-sm font-semibold text-zinc-200 transition hover:bg-zinc-800"
            >
              <GitBranch className="h-4 w-4" />
              View on GitHub
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-200 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-zinc-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" />
            <span className="text-zinc-300">·</span>
            <span className="font-mono">campi.fyi</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link
              href="/privacy"
              className="font-medium text-zinc-600 transition hover:text-blue-600"
            >
              Privacy
            </Link>
            <Link
              href="/imprint"
              className="font-medium text-zinc-600 transition hover:text-blue-600"
            >
              Imprint
            </Link>
            <a
              href="https://github.com/micharthy/campi"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-zinc-700 transition hover:text-blue-600"
            >
              GitHub
            </a>
            <a
              href="https://buymeacoffee.com/micharthy"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-zinc-700 transition hover:text-blue-600"
            >
              <Coffee className="h-3.5 w-3.5" />
              Buy me a coffee
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
