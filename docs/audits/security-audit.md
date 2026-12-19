# Security audit

Date: 19 December 2026. A review of HorseHub's own code and configuration against the OWASP Top 10 (2021), done together with the engineering upgrade.

**What this is not:** an independent penetration test. Nothing was tested on a public server, and the hosting, DNS and the accounts at Cloudinary, Stripe and Resend were not part of it.

## Findings

| # | Severity | Finding | Status |
|---|---|---|---|
| 1 | High | Password guessing was limited per email only, in process memory. One password could be tried against any number of accounts, and a restart cleared the count | Fixed: three shared limits. Tested |
| 2 | Medium | A repeated Stripe event gave another 30 days of promotion each time, because only the payment row was protected | Fixed: the first delivery decides, also when copies arrive together. Tested |
| 3 | Medium | No Content Security Policy | Fixed, with inline scripts still allowed ([why](../adr/0006-content-security-policy.md)). Browser test finds no violation |
| 4 | Medium | No record of sign-ins, password changes or refused access | Fixed: append-only audit log. Tested |
| 5 | Medium | Sign-ups and view counts were unlimited | Fixed: limits per address. The sign-up limit is tested |
| 6 | Medium | Some server actions used arguments without a runtime check. A caller could send a query object in place of an id, limited to their own rows | Fixed: every id is parsed. Tested with objects, arrays and SQL fragments |
| 7 | Low | The new audit log could still be emptied with `TRUNCATE`. Found by its own test | Fixed in the migration. Tested |
| 8 | Low | Uploads trusted the type claimed by the browser (development storage only) | Fixed: first bytes are checked; `/uploads` is served sandboxed. Cloudinary uploads sign the allowed formats |
| 9 | Low | No way to end sessions on a lost device without changing the password | Fixed: "Sign out other devices", which asks for the password. Tested in two browsers |
| 10 | Low | Saving the same favourite twice at once caused a server error | Fixed. Tested |

## OWASP Top 10

| Category | Assessment |
|---|---|
| A01 Broken access control | Permissions in one file, ownership in queries. Tests try 18 seller operations on another seller's listing, read conversations as an outsider and as staff, and call every protected endpoint signed out and suspended |
| A02 Cryptographic failures | bcrypt, encrypted session cookie, hashed reset links, keyed address hashes, HSTS. TLS is the proxy's job |
| A03 Injection | Prisma and bound parameters. Search text is reduced to letters and digits before it becomes a search expression. React escapes output. JSON-LD escapes `<` |
| A04 Insecure design | Limits on messages, reports, sign-ups and resets. Simultaneous requests are tested where money, moderation or one-time links are involved |
| A05 Misconfiguration | Security headers on every page, environment check at start, no version header, generic error messages with a request id |
| A06 Vulnerable components | See "Dependencies" |
| A07 Authentication failures | Findings 1 and 9. No second factor yet |
| A08 Integrity failures | Signed webhooks, locked dependency versions, CI without write permission |
| A09 Logging failures | Finding 4, structured logs, optional Sentry |
| A10 Server-side request forgery | The server fetches no address given by a user. Image optimisation is limited to this site and Cloudinary |

## Dependencies

`npm audit` found 4 high-severity entries, all in two packages used only by Prisma's command-line tool (`deepmerge-ts`, `effect`). Fixed versions are forced through `overrides` in `package.json`, and the tool was tested with them. Now: 0 known vulnerabilities, development packages included (19 December 2026). CI repeats the check, and Dependabot proposes updates.

## Remaining risks

| Risk | Why it stays | What would change it |
|---|---|---|
| Signing up reveals whether an email has an account | Hiding it needs confirmation by email, and no email provider is connected. Limited to 10 per address and hour | Connect Resend, add email confirmation |
| Email addresses are not confirmed | Same reason | Same |
| No second factor, also for staff | Not built | Add passkeys or one-time codes, staff first |
| An injected inline script would run | The policy allows inline scripts | See ADR 0006 |
| Passwords are cut at 72 bytes | A property of bcrypt. Longer passwords work, but only the first 72 bytes count | Move to Argon2id |
| The database owner can alter the audit log | The protection is a trigger | Copy logs to a separate system |
| Per-address limits depend on the proxy | A server reachable directly accepts an invented address | Block direct access |

## How it was tested

`npm test` covers the rules above on a real PostgreSQL database; `npm run test:e2e` covers sessions, headers and the policy in a browser. See [TESTING.md](../TESTING.md).
