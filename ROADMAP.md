# Campi Roadmap

This document tracks what is shipped today, what is planned for self-serve **Campi Pro** accounts, and future community-driven improvements.

> Campi’s core Barcamp workflow is—and will remain—**free and MIT open source** (both hosted on [campi.fyi](https://www.campi.fyi) and self-hostable via Docker).

---

## Shipped (v1)

- **Host Console & Magic-Link Auth**: Passwordless email sign-in, multi-event dashboard, sensible default rooms and daily time slots.
- **Flexible Event Lifecycle**: Weeks-ahead topic proposals (`?propose=1` + calendar deadlines) or live pitching during opening remarks; configurable voting timing (`after_submissions`, `always_open`, `manual`), vote limits (`unlimited` vs. `fixed`), optional approval queue, anonymous or email-verified voting, and optional room Join PIN.
- **Event Formats**: In-person, virtual (Zoom/Meet/Jitsi/Teams links per room with `"Join Room"` buttons and `.ics` embedding), and hybrid Barcamps.
- **Event Visibility**: `draft`, `unlisted` (`noindex`), and `public` (eligible for the homepage directory once ≥ 8 upcoming public events exist).
- **Room-Size Scheduling Engine**: Matches popular sessions to the largest rooms, spreads out overlapping voter interests across time slots, prevents speaker double-booking, and supports manual host pin/swap overrides before publishing.
- **Projector Display & Mobile Attendee App**: Single persistent QR code (`/e/[slug]`), high-contrast `/e/[slug]/display` big-screen view, personal `"My Agenda"` filter, `.ics` export, optional speaker bio/link, and private 1–5 star session feedback to hosts.
- **Production Hardening**: Venue-Wi-Fi-friendly Postgres rate limiting, 90-day automatic event retention cron (`/api/cron/cleanup`), GDPR Privacy & German Imprint pages, SEO (`robots.txt`, dynamic `sitemap.xml`, OpenGraph image, JSON-LD), and a stateless interactive demo (`/demo`).
- **Pro (Manual Allowlist)**: Custom accent color, custom event logo, hide Campi branding, and co-host invites (up to 10 co-hosts) currently unlocked via `PRO_HOST_EMAILS`.

---

## Next: Self-Serve Campi Pro (When Demand Validates It)

Currently, Pro access is unlocked manually via `PRO_HOST_EMAILS` on request (`contact@campi.fyi`). Once organizers regularly request Pro features, here is the implementation plan:

### 1. Pricing & Billing (Stripe)
- **One-Time Event Pass** *(primary)*: e.g. €29–€49 per event (fits annual Barcamps far better than a recurring subscription and is easy to expense on a company card).
- **Pro Host Annual Plan** *(optional)*: Unlimited Pro events per year for agencies, meetup networks, and companies running recurring internal unconferences.
- **Technical plan**:
  - Add `plan` (`free` | `pro`) and `stripeCustomerId` on `users`, plus `isProEvent` (`boolean`) and `stripeCheckoutSessionId` on `events`.
  - Add `POST /api/billing/checkout` (Stripe Checkout) and `POST /api/billing/webhook` (verifies signature and marks `events.isProEvent = true` or `users.plan = "pro"`).
  - Update `isProHostEmail` / event Pro check to accept **either** `PRO_HOST_EMAILS`, `user.plan === "pro"`, or `event.isProEvent === true`.

### 2. Automated Custom Domains (`schedule.yourbarcamp.org`)
- Allow Pro hosts to attach a custom domain to an event directly in Event Settings.
- **Technical plan**:
  - Add `customDomain` (unique nullable `text`) and `customDomainVerified` (`boolean`) on `events`.
  - Integrate **Vercel Domains API** (`POST /v10/projects/{id}/domains`) when a Pro host saves a domain, and display the required `CNAME` record + verification status in Settings.
  - Add Next.js `src/middleware.ts` to inspect incoming `Host` headers; when a request matches a verified `customDomain`, rewrite `/` → `/e/[slug]` and `/display` → `/e/[slug]/display`.

### 3. Pro Host Utilities
- **Printable Room Door Signs**: One-click print-friendly view / PDF per room showing the room’s full day schedule to tape onto venue doors.
- **CSV / JSON Post-Event Export**: Download all topics, final vote counts, room assignments, and private session feedback.
- **Duplicate Event Template**: Clone rooms, time slots, and settings from a previous Barcamp in one click.

---

## Backlog & Community Ideas

- **Formal Drizzle SQL Migrations**: Transition from boot-time `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE ADD COLUMN IF NOT EXISTS` to versioned `drizzle-kit` migrations once schema changes become more frequent.
- **Multi-Language Attendee UI (i18n)**: German (`de`) and English (`en`) attendee views (especially useful for DACH Barcamps).
- **Live Session Updates / Announcements**: Optional short host announcement banner on `/e/[slug]` and `/e/[slug]/display` (e.g., *"Lunch is served in the courtyard!"*).
- **Speaker Self-Check-In / Timekeeper View**: Optional room screen showing the current talk and remaining session minutes.

---

Have a feature request or organizing a Barcamp soon? Open an issue on [GitHub](https://github.com/micharthy/campi/issues) or email [contact@campi.fyi](mailto:contact@campi.fyi).
