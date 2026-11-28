import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Campi handles host accounts, attendee voting cookies, and event data under GDPR.",
};

export default function PrivacyPage() {
  const name = process.env.IMPRINT_NAME || "Michael McCarthy";
  const address =
    process.env.IMPRINT_ADDRESS || "Pfarrstr. 130, 10317 Berlin, Germany";
  const email = process.env.IMPRINT_EMAIL || "contact@campi.fyi";

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="focus:outline-none">
            <BrandLogo size="sm" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 transition hover:text-zinc-950"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Campi
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs sm:p-10">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-blue-600">
            Data Privacy · Datenschutzerklärung
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950">
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-zinc-500">
            Campi is built to be minimal and privacy-respecting: no ads, no
            third-party analytics, and no tracking cookies.
          </p>

          <div className="mt-8 space-y-7 text-sm leading-relaxed text-zinc-700">
            <section>
              <h2 className="text-base font-bold text-zinc-950">
                1. Data Controller
              </h2>
              <p className="mt-2 whitespace-pre-line">
                {name}
                {"\n"}
                {address}
                {"\n"}
                Email:{" "}
                <a
                  href={`mailto:${email}`}
                  className="font-medium text-blue-600 hover:underline"
                >
                  {email}
                </a>
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-zinc-950">
                2. What Data We Process &amp; Why
              </h2>
              <ul className="mt-2 list-disc space-y-2 pl-5">
                <li>
                  <strong>Host sign-in (Art. 6(1)(b) GDPR):</strong> When you
                  sign in to create or manage a Barcamp, we store your email
                  address, optional display name, and hashed session/magic-link
                  tokens solely to authenticate you and associate your events.
                </li>
                <li>
                  <strong>Topic proposals &amp; session feedback (Art. 6(1)(b) &amp; (f) GDPR):</strong>{" "}
                  When an attendee submits a session proposal, we store the
                  topic title, description, speaker name, optional speaker
                  tagline, link, email, and tags so the host can moderate,
                  collect votes, and publish the schedule. When an attendee
                  submits optional session feedback, the rating and comment are
                  visible only to the event host.
                </li>
                <li>
                  <strong>Attendee voting (Art. 6(1)(f) GDPR):</strong> By
                  default, voting is anonymous and uses a random hashed token
                  stored in a strictly necessary HTTP-only cookie to prevent
                  duplicate votes and highlight your chosen sessions. If an
                  event host enables email-verified voting, your email is used
                  solely to deliver a one-time verification link for that event.
                </li>
                <li>
                  <strong>Server logs (Art. 6(1)(f) GDPR):</strong> Standard
                  HTTP request metadata (IP address, user agent, timestamp) is
                  processed temporarily by our hosting and DNS providers to
                  deliver the service and protect against abuse.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold text-zinc-950">
                3. Cookies
              </h2>
              <p className="mt-2">
                Campi only sets strictly necessary, HTTP-only functional cookies
                (<code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-xs">campi_host_session</code>{" "}
                for host authentication and{" "}
                <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-xs">campi_voter_*</code>{" "}
                for per-event voting state). We do not use advertising,
                analytics, or cross-site tracking cookies.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-zinc-950">
                4. Infrastructure &amp; Sub-Processors
              </h2>
              <p className="mt-2">
                To operate <span className="font-mono">campi.fyi</span>, we rely
                on the following service providers:
              </p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  <strong>Vercel Inc.</strong> — Application hosting &amp; edge
                  delivery
                </li>
                <li>
                  <strong>Neon Inc.</strong> — Managed PostgreSQL database
                </li>
                <li>
                  <strong>Resend Inc.</strong> — Transactional magic-link email
                  delivery
                </li>
                <li>
                  <strong>Cloudflare Inc.</strong> — DNS resolution &amp;
                  network routing
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold text-zinc-950">
                5. Data Retention &amp; Your Rights (GDPR)
              </h2>
              <p className="mt-2">
                Magic-link tokens expire after 15 minutes. Past events—together
                with all associated rooms, topics, votes, schedule entries, and
                session feedback—are automatically deleted{" "}
                <strong>90 days after the event date</strong> (or after 90 days
                of inactivity if no event date is set), which also releases the
                event URL slug for future use. Hosts can also delete an event at
                any time from the event Settings tab.
              </p>
              <p className="mt-2">
                Under the GDPR (Articles 15–21), you have the right to request
                access to, correction of, export of, or deletion of your
                personal data, as well as the right to lodge a complaint with a
                supervisory authority. To exercise any of these rights, email{" "}
                <a
                  href={`mailto:${email}`}
                  className="font-medium text-blue-600 hover:underline"
                >
                  {email}
                </a>
                .
              </p>
            </section>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between text-xs text-zinc-500">
          <span>campi.fyi</span>
          <Link href="/imprint" className="font-medium text-zinc-700 hover:text-blue-600">
            Imprint →
          </Link>
        </div>
      </main>
    </div>
  );
}
