# Engineering audit (before the upgrade)

Date: 18 December 2026. Scope: the whole repository as it stood before the engineering upgrade.
This document records what was found. What was done about it is in [the final report](engineering-report.md).

## What was already good

- Next.js 16 App Router with Cache Components. Public pages are static shells with cached data (`"use cache"`, tags).
- Every server action re-reads the account from the database, so suspensions and role changes apply at once.
- Ownership is part of the query (`where: { id, sellerId }`), so another seller's listing id behaves like a missing one.
- Reset tokens are stored hashed. A password change signs out every device.
- Stripe state is only written by the signature-checked webhook. Nothing pretends to take payments.
- 40 Playwright tests cover the main workflows.

## Findings, most important first

| # | Area | Finding | Impact | Phase |
|---|------|---------|--------|-------|
| 1 | Testing | No unit, integration or API tests. Rules can only be checked through a browser. | Slow feedback, untested edge cases | 6 |
| 2 | Delivery | No CI, container image or environment validation. A missing variable appears as a runtime error. | Unsafe deployments | 7 |
| 3 | Architecture | Business rules live inside server actions together with sessions, cache tags and redirects. `requireSeller`, `fieldErrors` and the result types are copied between files. | Rules cannot be reused by an API or tested alone | 1 |
| 4 | Security | Sign-in limit is kept in process memory and per email only. Trying one password against many accounts is unlimited, as are sign-ups and view counts. | Credential stuffing, spam, fake statistics | 2 |
| 5 | Security | No Content-Security-Policy. | No second line of defence against injected content | 2 |
| 6 | Security | No record of sign-ins, failed sign-ins, password changes or refused actions. | Incidents cannot be investigated | 2 |
| 7 | Security | Several action arguments (`horseId`, `mediaId`, `change`, `alt`) are used without a runtime type check. Server actions are public endpoints, so a caller can send an object where an id is expected. The ownership filter limits this to the caller's own rows. | 500 errors, unintended Prisma filters | 2 |
| 8 | Security | Upload types are taken from the browser's claim. The stored bytes are not checked. | Wrongly labelled files (development storage only) | 2 |
| 9 | Performance | Text search uses `ILIKE '%…%'` with `OR` across five columns and a join. No index can serve it. | Cost grows with the table: 393 ms median for a search without a match at 50,000 horses | 4 |
| 10 | Performance | `auth()` and the account query run again for each component: header, mobile menu, layout and page. | Repeated identical queries per page | 5 |
| 11 | Performance | Mobile Lighthouse performance is 52–62 on public pages, with long main-thread work. | Slow on mid-range phones | 5 |
| 12 | Reliability | Emails are sent inside the request. A provider outage slows the user down and the message is lost. | Lost notifications | 5 |
| 13 | Product | New messages only appear after a reload. Sellers learn about review decisions only by email. | Slow conversations | 3 |
| 14 | Observability | `console.error` only: no structure, request id, health endpoint, metrics or error tracking. | Failures are found by users | 8 |
| 15 | Accessibility | Lighthouse reports low contrast, links that differ only by colour and labels that don't match the visible text. | Harder to use | 10 |

## Baseline measurements

Production build on this development machine. Raw files: [`docs/performance`](../performance).

| Page (generated data: 50,000 horses, 20,000 items) | Median | p95 |
|---|---|---|
| Home page (static shell) | 81 ms | 347 ms |
| Marketplace, no filter | 129 ms | 160 ms |
| Text search, common word | 215 ms | 278 ms |
| Text search, no match | 393 ms | 608 ms |
| Text search, filters and price sort | 99 ms | 133 ms |
| Equipment search | 83 ms | 103 ms |

| Lighthouse, mobile | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| `/` | 62 | 96 | 100 | 100 |
| `/horses-for-sale` | 52 | 96 | 100 | 92 |
| `/horses/[slug]` | 55 | 93 | 100 | 92 |
| `/login` (not indexed on purpose) | 82 | 100 | 100 | 66 |

## What could not be checked on this machine

Docker, Redis, `psql` and `gh` are not installed and the repository has no remote. Container builds and CI runs can therefore be written and checked statically, but not executed here.
