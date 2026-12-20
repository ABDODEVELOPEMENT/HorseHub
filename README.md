# HorseHub

International marketplace for sport, breeding and leisure horses and for equestrian equipment. Buyers search and message sellers, sellers manage listings, and staff review everything before it goes live.

Built as an engineering project: typed end to end, tested on a real database and in real browsers, measured before and after every optimisation, and honest about what isn't connected yet.

![The HorseHub home page](docs/screenshots/home.jpg)

## At a glance

| | |
|---|---|
| Architecture | Service layer shared by server actions and a [versioned API](docs/API.md) with a generated OpenAPI document |
| Security | Role permissions, shared rate limits, CSP, append-only audit log. [Audit](docs/audits/security-audit.md) |
| Live updates | Messages, receipts, counters and notifications over Server-Sent Events and PostgreSQL `LISTEN/NOTIFY` |
| Search | PostgreSQL full-text search with ranking, accents ignored, and "did you mean" |
| Tests | 205 unit, integration and API tests on a real PostgreSQL, and 48 browser tests. [How](docs/TESTING.md) |
| Delivery | Container image, Compose file and GitHub Actions workflow |
| Operations | Structured logs, request ids, health checks, Prometheus metrics, optional Sentry |

Results and measurements: [engineering report](docs/audits/engineering-report.md).

## Architecture

```mermaid
flowchart LR
  Browser --> Pages["Pages<br/>static shell + streaming"]
  Browser --> Actions["Server actions"]
  Browser --> API["/api/v1"]
  Pages --> Reads["Cached reads"]
  Actions --> Services["Services<br/>rules, ownership, audit"]
  API --> Services
  API --> Reads
  Reads --> DB[("PostgreSQL")]
  Services --> DB
  DB --> Worker["Job worker"] --> Email["Resend"]
  DB -. "LISTEN / NOTIFY" .-> Events["Live events"] -.-> Browser
  Stripe --> Webhook["Signed webhook"] --> DB
  Browser -- "signed upload" --> Cloudinary
```

PostgreSQL also does the work of a search engine, a queue, a message channel and a rate-limit store. [Why not Redis](docs/adr/0004-postgresql-instead-of-redis.md) and [why not Meilisearch](docs/adr/0005-full-text-search.md) are written down, with the point at which that would change.

More: [Architecture](docs/ARCHITECTURE.md) · [Decision records](docs/adr)

## Stack

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL · Prisma 6 · Auth.js 5 · Zod · React Hook Form · Vitest · Playwright

## Features

- **Marketplace:** horses and equipment with full-text search, filters, sorting, and pages per breed, discipline and country.
- **Listings:** drafts, photo and video upload, highlights on the cover photo, plan limits, staff review.
- **Trust:** what the seller states and what staff checked are always shown apart.
- **Messages:** live conversations with sent, delivered and read status.
- **Members:** saved listings, notifications, account security, reports.
- **Staff:** review queue, reports, member management, audit log, system status.

| Marketplace | Horse page |
|---|---|
| ![Marketplace with filters](docs/screenshots/marketplace.jpg) | ![Horse page](docs/screenshots/horse.jpg) |
| **Messages** | **Staff system page** |
| ![A conversation](docs/screenshots/messages.jpg) | ![System status for staff](docs/screenshots/system.jpg) |

The full list, with product rules and what isn't built yet, is in [Features](docs/FEATURES.md).

## Getting started

You need Node.js 20.9 or newer (22 recommended).

1. Install the packages and create your settings file:

   ```bash
   npm install
   cp .env.example .env
   ```

2. Start a database, with one of these:

   ```bash
   docker compose up -d db     # PostgreSQL 18; the default DATABASE_URL fits
   npm run db:local            # without Docker; copy the address it prints
   ```

3. Put `DATABASE_URL` and an `AUTH_SECRET` (`openssl rand -base64 32`) into `.env`.
4. Create the tables, add the sample catalogue, and start:

   ```bash
   npm run db:deploy
   npm run db:seed
   npm run dev
   ```

Open http://localhost:3000. Sample sellers have no passwords and can't sign in. For an admin account, set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` before seeding.

With `npm run db:local`, add `pgbouncer=true` to the address and keep `REALTIME_DRIVER=memory`.

## Environment variables

| Variable | Needed for |
|---|---|
| `DATABASE_URL`, `AUTH_SECRET` | Running at all |
| `NEXT_PUBLIC_SITE_URL` | Production: links, canonical addresses |
| `CLOUDINARY_*` | Uploads in production |
| `STRIPE_*` | Paid plans |
| `RESEND_API_KEY`, `EMAIL_FROM` | Sending email |
| `SENTRY_DSN`, `METRICS_TOKEN` | Error reports, metrics |

Everything else is described in [`.env.example`](.env.example). The server checks its settings at start. A feature without keys is switched off and says so; nothing is simulated.

## Database

`npm run db:migrate` creates a migration, `npm run db:deploy` applies new ones, and `npm run db:check` proves that schema and migrations match. Tables, rules and search indexes: [Database](docs/DATABASE.md).

## Testing

```bash
npm run check           # lint, types, unit and integration tests
npm run test:coverage   # coverage report
npm run test:e2e        # browser tests on a fresh production build
```

Every command brings its own temporary PostgreSQL. Your data is never touched. Details: [Testing](docs/TESTING.md).

## Deployment

**Quick demo:** import the repository in Vercel and deploy. Without a `DATABASE_URL` the site ships with built-in sample data; accounts and forms are switched off.

**Full site:** any host that runs a container or Node.js and keeps connections open. Steps, proxy settings and scaling: [Deployment](docs/DEPLOYMENT.md).

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Database](docs/DATABASE.md) · [Testing](docs/TESTING.md) · [Deployment](docs/DEPLOYMENT.md) · [Features](docs/FEATURES.md) · [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Decisions](docs/adr) · [Engineering report](docs/audits/engineering-report.md)

## Sample content

The sample sellers, stables and horses are **fictional**, and the bundled photos are **AI-generated illustrations**, labelled as such on the site. Set `NEXT_PUBLIC_SAMPLE_CONTENT_NOTICE="false"` once real listings are live.
