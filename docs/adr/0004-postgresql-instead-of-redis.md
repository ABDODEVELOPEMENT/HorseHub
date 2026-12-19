# 0004: PostgreSQL for rate limits, jobs and events; no Redis

**Status:** accepted, 18 December 2026

## Situation

Redis is the usual answer for caching, rate limits, queues and pub/sub. HorseHub needs all four at a small scale.

## Decision

Use what is already running:

| Need | Solution | Why it is enough |
|---|---|---|
| Caching public pages | Next.js `"use cache"` with tags | Pages are served from a prerendered shell |
| Rate limits | One atomic upsert per check (`RateLimit`) | Only sign-ins, forms and API calls are counted, not page views |
| Background jobs | `Job` table with `FOR UPDATE SKIP LOCKED` | A job commits or rolls back together with the change that caused it. Redis can't do that |
| Events between processes | `LISTEN/NOTIFY` | Low volume, payloads are ids |

A second service would add cost, monitoring, backups and one more thing that can be down.

## Consequences

- Each counted request costs one small write.
- The Next.js cache belongs to one server process. With several servers, a change can take until the cache lifetime ends to appear on the others. A shared cache handler is needed before running more than one.

## Look again when

More than one server runs (shared cache), rate-limit writes show up among the slowest queries, or there are more than a few hundred jobs per second.
