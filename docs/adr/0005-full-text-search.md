# 0005: PostgreSQL full-text search, not Meilisearch

**Status:** accepted, 19 December 2026

## Situation

Search compared text with `ILIKE '%…%'` across five columns. No index can serve that, so its cost grew with the number of horses. It also ignored word forms ("jumper" didn't find "jumping"), accents and relevance.

## Options

| | PostgreSQL full-text search | Meilisearch |
|---|---|---|
| Extra infrastructure | None | One more server, with its own storage, backups and secrets |
| Freshness | Same transaction as the listing | Copied after the fact; suspended sellers and sold horses need syncing too |
| Filters by price, age, breed | The existing SQL | Every filter field must be copied |
| Typing mistakes | Suggestion only when nothing is found | Corrected while typing |
| Languages | One configuration, English word forms | Many, detected automatically |

## Decision

PostgreSQL, with a weighted `tsvector` per listing kept up to date by triggers, a GIN index over live listings, word beginnings (`:*`), `unaccent`, and `ts_rank`. When nothing matches, trigram similarity proposes a close name that does have listings.

## Measured

Whole page, production build, 50,000 horses and 20,000 items, on a development laptop. Each request is a different search, so none comes from the cache.

| | `ILIKE`, median | Full-text, median | `ILIKE`, p95 | Full-text, p95 |
|---|---|---|---|---|
| Common word | 215 ms | 85 ms | 278 ms | 113 ms |
| No match | 393 ms | 70 ms | 608 ms | 96 ms |
| Word, filters, price sort | 99 ms | 76 ms | 133 ms | 92 ms |
| No text, any page | 129 ms | 83 ms | 160 ms | 100 ms |

The database needs about 25 ms of a common-word search. The rest is rendering the page.

## Consequences

- Results differ from before: they are ranked, and a word in the middle of another word is no longer found.
- Renaming a breed, discipline or country needs a rebuild of the affected listings ([how](../DATABASE.md#search)).
- Ranking reads every match, so a word that fits hundreds of thousands of listings would be slow.

## Look again when

Search-as-you-type with typo correction becomes a requirement, listings are written in several languages, or a common search takes the database more than 100 ms. `src/lib/data/search.ts` is the only file that would change.
