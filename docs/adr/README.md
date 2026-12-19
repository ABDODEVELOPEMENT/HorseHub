# Architecture decision records

Each record states the situation, what was decided, what speaks against it, and when to look at it again.

| # | Decision |
|---|---|
| [0001](0001-service-layer.md) | One application, with business rules in a framework-free service layer |
| [0002](0002-versioned-api.md) | A versioned API whose contract is code |
| [0003](0003-server-sent-events.md) | Server-Sent Events instead of WebSockets |
| [0004](0004-postgresql-instead-of-redis.md) | PostgreSQL for rate limits, jobs and events; no Redis |
| [0005](0005-full-text-search.md) | PostgreSQL full-text search instead of Meilisearch |
| [0006](0006-content-security-policy.md) | A Content Security Policy that allows inline scripts |
| [0007](0007-testing-strategy.md) | Integration tests on a real, throwaway PostgreSQL |
