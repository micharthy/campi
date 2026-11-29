# Campi

Open-source Barcamp topic voting and scheduling tool — live at **[campi.fyi](https://www.campi.fyi)** ([try the interactive demo](https://www.campi.fyi/demo)).

## Features

- **Host Console with Magic-Link Auth**: Create and manage multiple Barcamp events with sensible defaults and full configurability.
- **Weeks-Ahead or Live Proposals**: Send a shareable proposal link (`/e/[slug]?propose=1`) weeks ahead with a calendar deadline, or collect pitches live during opening remarks.
- **Flexible Voting & Identity**: Keep voting closed until submissions end, always open, or manually controlled; unlimited "Interested" votes or fixed vote budgets; zero-friction anonymous voting or email-verified magic links; optional room join PIN and topic moderation queue.
- **Single Persistent QR Code + Projector Display**: One URL (`/e/[slug]`) transitions smoothly from *Propose Topics* → *Vote* → *Live Schedule*, paired with a high-contrast `/e/[slug]/display` projector screen.
- **Smart Auto-Scheduler**: Places high-demand sessions in the largest rooms while spreading out overlapping voter interests and keeping speakers from being double-booked, with interactive click-to-swap and pin/unpin overrides before publishing.
- **Private Session Feedback & Speaker Links**: Attendees can rate published sessions (1–5 stars + optional private notes to the host), and speakers can attach a short role tagline and profile link.
- **Event Visibility & Auto-Retention**: Choose `draft`, `unlisted`, or `public` visibility per event (with an auto-activating homepage directory once ≥ 8 upcoming public events exist). Past events are automatically cleaned up 90 days after the event date via Vercel Cron.
- **White-Labeling (Pro)**: Custom accent colors, event logos, hidden Campi branding, and custom domain support via `PRO_HOST_EMAILS`.
- **Personal Agenda & Calendar Export**: Attendees can filter to sessions they voted for and download `.ics` calendar files.

## Quickstart (Local Dev)

No database server or email API key is required for local development—Campi runs embedded PostgreSQL via PGlite and shows clickable magic-link previews in dev mode.

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploying on Vercel + Neon

1. **Create a Neon PostgreSQL database** at [neon.tech](https://neon.tech) and copy the pooled `DATABASE_URL` (`postgresql://...?sslmode=require`).
2. **Import `micharthy/campi` into Vercel** and configure your custom domain (`campi.fyi`).
3. **Set Environment Variables** in Vercel:

| Variable | Value |
| --- | --- |
| `APP_URL` | `https://campi.fyi` |
| `DATABASE_URL` | Your Neon PostgreSQL connection string |
| `AUTH_SECRET` | Random 32+ character secret |
| `RESEND_API_KEY` | Your Resend API key (or use `SMTP_*` vars) |
| `EMAIL_FROM` | `Campi <noreply@mail.campi.fyi>` |
| `AUTH_DEV_PREVIEW` | `false` |
| `PRO_HOST_EMAILS` | *(optional)* Comma-separated host emails with Pro branding unlocked |
| `CRON_SECRET` | *(optional)* Secret for `/api/cron/cleanup` (daily 90-day retention) |
| `IMPRINT_NAME` / `IMPRINT_ADDRESS` / `IMPRINT_EMAIL` | *(optional)* Legal notice & privacy contact overrides |

Campi automatically bootstraps its PostgreSQL tables on first request, or you can run `pnpm db:push` against your Neon database.

## Self-Hosting with Docker

```bash
cp .env.example .env
# Edit AUTH_SECRET and email credentials in .env
docker compose up -d --build
```

## Scripts

- `pnpm dev` — Start development server
- `pnpm build` — Build for production
- `pnpm typecheck` — Run TypeScript type checking
- `pnpm test` — Run unit and API integration tests
- `pnpm db:push` — Push Drizzle schema to PostgreSQL

## Roadmap

See [ROADMAP.md](./ROADMAP.md) for what's shipped in v1 and our plans for self-serve Campi Pro (Stripe Event Passes, automated custom domains, printable room door signs, and more).

## Support

Campi is free and open-source under the MIT license. If it helped you run a smoother Barcamp, you can [buy me a coffee](https://buymeacoffee.com/micharthy).

## License

MIT
