# 0001: One application, with business rules in a service layer

**Status:** accepted, 18 December 2026

## Situation

Business rules lived inside server actions, mixed with sessions, cache tags and redirects. An API would have needed a second copy of them, and they could only be tested through a browser.

## Decision

HorseHub stays one Next.js application. Rules move to `src/server/services`:

- A service function receives the `Actor` (who is acting) and unknown input. It validates, checks ownership inside the query, writes, and records the audit event.
- It throws an `AppError` with a code. It knows nothing about cookies, HTTP or cache tags.
- Server actions and API routes are thin callers. `src/server/action.ts` and `src/server/http/route.ts` turn errors into a form result or an HTTP response.

Services call Prisma directly. There is no repository layer: it would wrap every query once more, and the integration tests run against a real database anyway.

## Consequences

- A rule exists once, for the website and the API.
- Cached reads for public pages stay in `src/lib/data`, because `"use cache"` belongs to Next.js.
- Services depend on Prisma. Changing the ORM would mean changing them.

## Look again when

A part needs to scale or be released on its own, or several teams work on the code.
