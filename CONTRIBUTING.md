# Contributing

## Set up

Follow "Getting started" in the [README](README.md). You need Node.js 20.9 or newer and Google Chrome for the browser tests. Docker is optional.

## Before you open a pull request

```bash
npm run check        # lint, types, unit and integration tests
npm run test:e2e     # browser tests, when you changed pages or workflows
```

CI runs the same commands, plus the container build.

## Where things go

| You are adding | Put it in |
|---|---|
| A business rule or anything that writes data | `src/server/services/` |
| A cached read for a public page | `src/lib/data/` |
| A form submission | A server action next to its route, calling a service |
| A JSON endpoint | An entry in `src/server/api/contract.ts` and a route file |
| A shared input schema | `src/lib/validation/` |
| A colour, font or spacing decision | `src/app/globals.css` |

## Rules

- **Never trust input.** Server actions are public endpoints. Parse every argument with Zod, ids included.
- **Put ownership in the query:** `where: { id, sellerId: actor.id }`. Another member's record must look like one that doesn't exist.
- **Throw `AppError`** for problems the user can act on. Let everything else throw: it is logged and reported.
- **Record security events** with `audit()`, in the same transaction as the change.
- **Never imitate an integration.** Without keys, a feature is switched off and says so.
- **No secrets in the repository.** New variables go into `.env.example` and `src/server/env.ts`.
- This Next.js version differs from older ones. Read the guide in `node_modules/next/dist/docs/` first.

## Database changes

1. Change `prisma/schema.prisma`.
2. Run `npm run db:migrate -- --name what_changed`. Add CHECK constraints, triggers and partial indexes to the SQL by hand.
3. Run `npm run db:check`. It fails when schema and migrations differ.

Never edit a migration that has been deployed. Release destructive changes in two steps: stop using the column first, drop it in a later release.

## Tests

Test a rule at the lowest level that can show it is broken. See [TESTING.md](docs/TESTING.md).

## Decisions

A choice that is expensive to reverse gets a short record in [`docs/adr`](docs/adr).
