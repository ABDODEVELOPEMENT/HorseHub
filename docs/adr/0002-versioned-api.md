# 0002: A versioned API whose contract is code

**Status:** accepted, 18 December 2026

## Situation

The browser needs JSON endpoints for live messages, counters and favourites. Documentation written by hand drifts away from the code.

## Decision

- All endpoints live under `/api/v1`. Each has one entry in `src/server/api/contract.ts`: path, access rule, and Zod schemas for input and output.
- The route wrapper reads that entry for sign-in, permission, rate limit and validation. `/api/v1/openapi.json` is generated from the same entry.
- Tests fail when a route has no contract, or when a response contains a field the contract doesn't name. That also catches private fields that slip into a response.
- Version 1 may gain fields and endpoints. Removing or changing one means `/api/v2`.
- Forms keep using server actions. They work without a public contract and refresh the page's cached data.

Health checks, metrics, sign-in and the Stripe webhook are outside the version, because other systems define their shape.

## Consequences

- Responses are not validated in production, only in tests. That saves time on each request.
- The API uses the session cookie. Access for other applications would need tokens, which don't exist yet.
