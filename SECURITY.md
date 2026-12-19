# Security

## Reporting a problem

Please don't open a public issue. Use "Report a vulnerability" on the repository's Security tab, and include the steps to reproduce it. If the repository has no such tab, contact the owner privately.

## How HorseHub protects its members

| Area | Measure | Where |
|---|---|---|
| Permissions | Roles map to permissions in one file. The account is read from the database on every request, so a suspension or role change applies at once | `src/server/authz.ts`, `actor.ts` |
| Other people's data | Ownership is part of each query. Someone else's record answers like one that doesn't exist | `src/server/services` |
| Passwords | bcrypt with cost 12; at least 10 characters with a letter and a number | `services/accounts.ts` |
| Sessions | Encrypted, HTTP-only cookie for 30 days. A new password, a suspension or "Sign out other devices" ends the other sessions | `src/auth.ts` |
| Guessing passwords | Limits per account and address, per account, and per address. An unknown email behaves like a known one | `services/rate-limit.ts` |
| Password reset | One-time link, stored only as a hash, three per hour. The answer is the same for every email | `services/accounts.ts` |
| Requests from other sites | Same-site cookies, an origin check on every changing API call, and Next.js' own check for server actions | `http/route.ts` |
| Input | Zod on every server action argument and API field, ids included. SQL values are always parameters | `validate.ts`, `api/contract.ts` |
| Uploads | Type, size and first bytes are checked, file names are ours, and only addresses issued for that listing can be attached | `services/uploads.ts`, `file-signature.ts` |
| Browser | CSP, `nosniff`, no framing, strict referrer, HSTS, opener isolation | `next.config.ts` |
| Payments | Only a correctly signed Stripe event changes payment data, and a repeated event counts once | `api/stripe/webhook` |
| Evidence | Append-only audit log for sign-ins, passwords, refused access and staff decisions, kept for one year | `services/audit.ts` |

Visitor addresses are stored only as keyed hashes. Logs and error reports contain no passwords, message texts, cookies or request bodies.

The detailed review, with findings and remaining risks, is in [docs/audits/security-audit.md](docs/audits/security-audit.md).

## For operators

- Keep `AUTH_SECRET` secret. Changing it signs everyone out.
- Make the server reachable only through your proxy, and set `TRUSTED_PROXY_HOPS`.
- Give the application a database user that owns only its own database.
- Watch the failed and blocked sign-ins on `/admin/audit`.
