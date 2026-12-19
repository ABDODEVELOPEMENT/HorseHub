# Architecture

One Next.js application and one PostgreSQL database. Decisions and their reasons: [docs/adr](adr).

## Overview

```mermaid
flowchart TB
  Browser["Browser"]
  Stripe["Stripe"]

  subgraph App["Next.js server"]
    Proxy["proxy.ts<br/>404 for unknown addresses"]
    Pages["Pages<br/>static shell + streamed parts"]
    Actions["Server actions<br/>forms"]
    API["/api/v1<br/>contract checks"]
    Events["/api/v1/events<br/>live updates"]
    Webhook["Stripe webhook"]
    Reads["Cached reads<br/>src/lib/data"]
    Services["Services<br/>src/server/services"]
    Worker["Job worker"]
  end

  DB[("PostgreSQL<br/>data, search, limits,<br/>jobs, audit log")]
  Resend["Resend<br/>email"]
  Cloudinary["Cloudinary<br/>photos, videos"]

  Browser --> Proxy --> Pages --> Reads --> DB
  Browser --> Actions --> Services
  Browser --> API --> Services --> DB
  API --> Reads
  DB -. "LISTEN / NOTIFY" .-> Events -. "event ids" .-> Browser
  Stripe --> Webhook --> DB
  DB --> Worker --> Resend
  Browser -- "signed upload" --> Cloudinary
```

Stripe, Resend and Cloudinary are connected in code but have not been tested with real accounts. Without keys, their features are switched off.

## Layers

| Layer | Folder | Job | May use |
|---|---|---|---|
| Pages and components | `src/app`, `src/components` | Show data, collect input | Reads, actions, API |
| Entry points | `src/app/**/actions.ts`, `src/app/api` | Identify the actor, call a service, shape the answer | Services, reads |
| Services | `src/server/services` | Business rules, ownership, transactions, audit | Prisma, other services |
| Cached reads | `src/lib/data` | Queries for public pages, with cache tags | Prisma |
| Platform | `src/server` | Errors, permissions, logging, metrics, jobs, events, limits | Prisma |
| Integrations | `src/lib/integrations` | Stripe, Resend, Cloudinary | Their SDKs |

## A change, step by step

A seller submits a listing:

1. The form calls the server action `submitListing`. Next.js checks that the request came from this site.
2. The wrapper in `action.ts` reads the account from the database and checks the permission `listing:manage`.
3. The service parses the id, loads the listing with `sellerId: actor.id`, and applies the rules: state, photo, plan.
4. In one transaction it changes the status and writes the audit event.
5. The action updates the cache tags. An `AppError` would become a message in the form; anything else is logged, reported, and shown as a general error with a request id.

An API call takes the same path, with `route.ts` in place of `action.ts`.

## Live updates

```mermaid
sequenceDiagram
  participant B as Buyer's page
  participant S as Server
  participant P as PostgreSQL
  participant T as Seller's page
  T->>S: GET /api/v1/events
  S-->>T: resync
  B->>S: POST message (clientId)
  S->>P: store message, queue email
  S->>P: NOTIFY (ids only)
  P-->>S: event
  S-->>T: message.created
  S->>P: mark delivered
  S-->>B: message.receipt
  T->>S: GET messages
  T->>S: POST read
  S-->>B: message.receipt
```

Losing an event is harmless, because the page loads its data again on every connect. Sending twice is harmless, because the `clientId` is unique per sender.

## Caching

- Public pages are prerendered. Their data uses `"use cache"` with the tags `horses`, `equipment`, `taxonomy`, `sellers`, `stables` and `blog`. A change by a member or by staff refreshes the tags it touches.
- Searches go to the database each time.
- Everything about a signed-in member streams inside `<Suspense>` and is never cached.

## Search

Triggers keep a weighted `searchVector` per listing: name first, then breed and disciplines, then place and pedigree, then the description. Search finds word forms and word beginnings, ignores accents, and ranks by weight. When nothing matches, trigram similarity suggests the closest name that has live listings. See [ADR 0005](adr/0005-full-text-search.md).

## Background jobs

A row in `Job`, written in the same transaction as the change that needs it. The worker inside each server claims rows with `FOR UPDATE SKIP LOCKED`, retries with growing pauses, and clears the content of finished jobs. `npm run jobs` runs them from cron instead.

## Observability

- A request id connects the response header, the log lines, the audit event and the error report.
- `/api/health/live`: the process runs. `/api/health/ready`: the database answers.
- `/api/metrics`: request times, errors, slow queries, open streams, jobs.
- `/admin/system`: connections, cache hit rate, table sizes, jobs and integrations.

## Limits of this design

- The page cache belongs to one server. Running several needs a shared cache handler.
- Live updates need a server that keeps connections open.
- The production build needs a database, because pages are prerendered from it.
