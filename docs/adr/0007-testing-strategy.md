# 0007: Integration tests on a real, throwaway PostgreSQL

**Status:** accepted, 18 December 2026

## Situation

Most rules depend on the database: CHECK constraints, triggers, full-text search, locks, unique indexes under simultaneous requests. A mocked database would test none of them.

## Decision

- **Unit tests** for pure rules: permissions, listing states, parsing, file signatures.
- **Integration and API tests** against PostgreSQL 18. `embedded-postgres` downloads the server as an npm package, so Docker isn't needed. Each test file works on its own copy of a prepared database, and files run side by side.
- **Browser tests** for what only a browser shows: whole workflows, two people online at once, the security policy, layout. They run on their own database, build and servers, never on the developer's data.

Coverage is a map of what nobody has tested, not a target. There is no threshold in CI.

## Consequences

- The first run downloads about 100 MB and creates a data folder in the temp directory.
- In CI, the same tests use a PostgreSQL service container through `TEST_DATABASE_URL`.
