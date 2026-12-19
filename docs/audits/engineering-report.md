# Engineering report (after the upgrade)

Date: 19 December 2026. The starting point is described in the [engineering audit](engineering-audit.md).

## Result in short

HorseHub now has a service layer, a versioned API, live messaging, full-text search, an audit log, monitoring and automated tests at every level. All checks that can run on this machine pass. Docker, CI and the external services have not been run yet; see [Remaining limitations](#remaining-limitations).

## Architecture

The diagrams are in [ARCHITECTURE.md](../ARCHITECTURE.md). What changed:

| Before | After |
|---|---|
| Rules inside server actions | Services that know nothing about pages; actions and API routes only call them |
| JSON endpoints in different shapes | `/api/v1` with one contract per endpoint, one error format, and an OpenAPI document made from the same code |
| New messages after a reload | Server-Sent Events, shared between servers through PostgreSQL |
| `ILIKE` over five columns | Weighted full-text search with its own indexes |
| Emails sent inside the request | Jobs stored in the same transaction, with retries |
| `console.error` | Structured logs, request ids, metrics, health checks, optional Sentry |

## Improvements by area

| Area | Implemented |
|---|---|
| Architecture | Service layer, shared Zod schemas, one error type, versioned API, seven decision records |
| Security | Permissions in one file, shared rate limits, CSP and other headers, audit log, session revocation, checked uploads and action arguments |
| Real time | Live messages, sent/delivered/read status, unread counters, notifications, safe re-sending |
| Search | Word forms, word beginnings, accents, ranking, suggestions, partial indexes |
| Performance | Cached account lookups per request, indexes for live listings, fewer preloaded fonts, background jobs, slow query log |
| Testing | Unit, integration, API and browser tests, each with its own database |
| Delivery | Dockerfile, Compose file, CI workflow, Dependabot, settings check at start |
| Observability | `/api/health/*`, `/api/metrics`, `/admin/system`, `/admin/audit`, Sentry |

## Test results

| Check | Result, 19 December 2026 |
|---|---|
| TypeScript, ESLint | No errors, no warnings |
| Unit, integration and API tests | 205 passed. Before: none existed |
| Browser tests | 48 passed in one run: 41 on the production build, 7 listing tests on the development server |
| Coverage of server code | 74% of lines, 61% of branches. Pages are covered by the browser tests and not counted |
| Schema and migrations | Match |
| Production build, and the self-contained server used by the image | Build and start. The server refuses to start without `AUTH_SECRET` |

The tests found real bugs, all fixed:

- A repeated Stripe event extended a promotion each time.
- The audit log could be emptied with `TRUNCATE`.
- Saving a favourite twice at once failed.
- A message could be lost when the sender left the page right after sending it.
- Changing the password, or signing out other devices, sent the member to the sign-in page although they were still signed in.
- The form library triggered the security policy on every form.

## Security

Ten findings, all fixed, plus a list of risks that remain: [security audit](security-audit.md). Known vulnerabilities in dependencies: none (`npm audit`, 19 December 2026).

## Performance

All numbers come from one development laptop (Windows 11, Node.js 20.18). Compare them with each other, not with a real server.

**Server, 50,000 horses and 20,000 items, whole page, nothing cached:**

| Page | Before, median / p95 | After, median / p95 |
|---|---|---|
| Home | 81 / 347 ms | 70 / 175 ms |
| Marketplace, any page | 129 / 160 ms | 83 / 100 ms |
| Search, common word | 215 / 278 ms | 85 / 113 ms |
| Search, no match | 393 / 608 ms | 70 / 96 ms |
| Search, filters, price sort | 99 / 133 ms | 76 / 92 ms |
| Equipment search | 83 / 103 ms | 72 / 130 ms |

15 requests per row, so the p95 is in fact the slowest one.

**Lighthouse, mobile:**

| Page | Performance before → after | Main thread blocked before → after | Accessibility before → after |
|---|---|---|---|
| `/` | 62 → 76 | 1,153 → 399 ms | 96 → 100 |
| `/horses-for-sale` | 52 → 72 | 6,790 → 442 ms | 96 → 100 |
| `/horses/[slug]` | 55 → 74 | 2,362 → 399 ms | 93 → 100 |
| `/login` | 82 → 83 | 260 → 335 ms | 100 → 100 |

Best practices: 100 on every page. SEO: 100, except for the horse page (92, see "Remaining limitations") and `/login` (66, because it is kept out of search engines on purpose).

"After" is the median of three runs. "Before" was a single run, and single runs differed by up to 30 points, so only the direction is certain. The estimated largest paint did not improve: about 4 to 5 seconds on Lighthouse's simulated phone, before and after. In a real recording of the home page it came at the same moment as the first paint. The large photos are a deliberate choice.

## CI/CD status

The workflow runs lint, types, unit tests, integration tests with coverage, browser tests on a production build, a dependency check and the container build. **It has never run**: the repository has no remote yet. The npm commands it calls pass on this machine, with an external PostgreSQL for the integration tests as in CI. The Docker steps could not be tried.

## Remaining limitations

| Limitation | Consequence |
|---|---|
| Docker isn't installed here | Image and Compose file are unproven. The self-contained server they use was built and started directly |
| Stripe, Cloudinary and Resend have no keys | Payments, production uploads and emails are switched off. Our side is tested, their side isn't |
| Sentry was tested with a local stand-in | Reports were received there. A real project has not been tried |
| Page cache per server | A second server needs a shared cache handler |
| Tested with Node.js 20.18 and Chrome only | CI and the image use Node.js 22. Safari and Firefox are untested |
| No load test | Nothing is known about many visitors at once |
| Horse pages send title and description after the shell | Crawlers on Next.js' list get them in the head. Lighthouse isn't on it and reports a missing description |
| No email confirmation, second factor, terms of use or privacy policy | Needed before real customers sign up |
