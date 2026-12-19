# HorseHub: completion and audit report

18 December 2026. An earlier report, kept for reference. For the current state, see the [engineering report](docs/audits/engineering-report.md) and [TESTING.md](docs/TESTING.md).

## Summary

The four unfinished areas (favorites, messages, member management, reports) are built, and every existing page has been audited. Typecheck, lint and the production build pass.

The site is **not ready to take real customers yet**. Photo storage, payments and email need your own accounts, and the terms of use and privacy policy have not been written. See [Before you go live](#before-you-go-live).

## Test results

| Check | Result |
| --- | --- |
| TypeScript | Passes |
| ESLint | Passes, no warnings |
| Production build | Passes |
| End-to-end tests, production build | 33 passed, 7 skipped |
| End-to-end tests, development server | 15 passed (listing workflows and sign-in) |

The 7 skipped tests are the horse and equipment listing workflows. They upload photos, which production only allows through Cloudinary, so they run on the development server instead.

The tests use temporary accounts and delete them afterwards. Run them with `npm run test:e2e`; the README explains how to run them against a production build.

## Completed features

### Favorites
- A heart on every horse and equipment card, and a Save button on listing pages. Visitors are asked to sign in.
- **Saved** page in the account. Sold or withdrawn listings move to "No longer available".
- Sellers see how many members saved a listing, never who.

### Messages
- Inbox with All, Unread, Buying and Selling filters, and unread counts in the header.
- One page per conversation, with the listing, the latest 200 messages, read receipts, a reply form and a way to report the other member.
- Only the two participants can open a conversation.
- Replies close when the other account is suspended.

### Member management (`/admin/users`)
- Search and filter members; see their listings, the reports about them and all staff actions.
- Change a role, suspend with a reason, reactivate, send a password reset link, verify a seller.
- Staff can't change their own account or suspend another admin, and can't turn a seller with live listings into a buyer.

### Reports (`/admin/reports`)
- Members can report a horse, an item or another member, with limits on duplicates and on reports per day.
- Staff move a report from open to in review to resolved or dismissed. Closing needs a written note, and reports can be reopened.
- Every staff action on a member or report is recorded with who, when and why.

## Problems found and fixed

### Security
- **Suspended members kept access** until their session expired. The account is now re-read on every private page and action, and a suspended seller's listings disappear at once.
- **Resetting a password left old sessions signed in** for up to 30 days. A reset now signs out every device.
- **Password guessing was unlimited.** Sign-in now blocks after 10 failures in 15 minutes per email address.
- **The reset form could reveal which emails have accounts** in production when email isn't set up. It no longer does.

### Search engines
- **Missing pages answered "200 OK"** instead of 404, for listings, sellers, articles, breeds, countries and disciplines.
- **Sorted, filtered and paged horse lists could be indexed** as duplicates of the main page.
- Many page descriptions and some titles were too long and would have been cut off in results.

### Pages and performance
- **The production build was broken** by the new favorites code. The development server did not show this.
- Tapping a heart while the page was loading could undo the save.
- Main photos used an option that Next.js 16 has deprecated. They now load first, using the current one.
- There was no way to set up a live database without the sample listings. `npm run db:seed:reference` now does that.
- The text about seller reviews described a feature that doesn't exist. It has been corrected.

### Checked, nothing to fix
- Every page in the sitemap has a title, description, canonical address, one main heading, valid structured data and image descriptions.
- No broken internal links, dead buttons or placeholder text on public pages.
- Public, account and staff pages fit a phone-width screen (412 px).
- Photos are served resized, in modern formats.
- On this computer, the production build starts answering in 5 to 20 ms and finishes a page in 35 to 250 ms. Expect slower times over the internet.

## Remaining limitations

### Not connected, so not tested
The code is written, but none of these has run against the real service.

| Service | What happens today |
| --- | --- |
| Cloudinary (photos, videos) | Uploads work in development only. Production shows that uploads are unavailable. |
| Stripe (payments) | Paid plans show "Payments coming soon". No payment is simulated. |
| Resend (email) | Development prints emails in the server console. Production says email is unavailable, so **members can't reset a password themselves**. |

### Not built
- Terms of use and privacy policy. Registration asks members to accept terms that **no page shows yet**.
- Account settings: editing a profile, changing email, deleting an account or exporting data.
- Email address confirmation at sign-up.
- Writing seller reviews. Existing reviews are sample data.
- Managing or cancelling a subscription on the site.
- Staff screens for subscriptions and for checking individual horse documents.

### Technical
- The sign-in and reset-email limits are kept in each server's memory. With more than one server they need a shared store such as Redis.
- Private pages may show "not found" with a 200 status. They are hidden from search engines.
- There is no Content Security Policy header yet.
- Auth.js v5 is still a beta release.
- `npm audit` lists 4 high-severity warnings in Prisma's command-line tools. The suggested fix is a downgrade to Prisma 6.12, so I left it. Check again when Prisma updates.
- All sellers, horses and equipment are fictional, and the images are AI-generated. The site says so in the footer and on the About page.
- On phones, full-screen photos use a narrow strip of a wide image and can look slightly soft. Portrait versions would fix that.

## Before you go live

1. **Commit the project.** Nothing has been committed to git since the initial template.
2. **Database:** create a hosted PostgreSQL database with backups, set `DATABASE_URL`, then run `npm run db:deploy`.
3. **Start without sample data:** run `npm run db:seed:reference`. It adds the countries, breeds and disciplines, without sample sellers or listings. Don't run `npm run db:seed` on the live database.
4. **Sign-in secret:** set a new `AUTH_SECRET` for production.
5. **Site address:** set `NEXT_PUBLIC_SITE_URL` to the real https address **before building**. It is used in canonical links, the sitemap and emails.
6. **Cloudinary:** set the three `CLOUDINARY_*` keys, then test an upload and a deletion.
7. **Resend:** verify your domain, set `RESEND_API_KEY` and `EMAIL_FROM`, then test a password reset.
8. **Stripe:** in test mode first, set the `STRIPE_*` keys and the three price IDs. Point the webhook at `/api/stripe/webhook` and test a purchase and a cancellation before switching to live keys.
9. **Legal pages:** have terms of use and a privacy policy written. You are addressing buyers in the EU and UK, so data protection law applies, including account deletion and data export.
10. **First admin:** set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` for step 3, then remove them from the environment.
11. **Sample notice:** set `NEXT_PUBLIC_SAMPLE_CONTENT_NOTICE="false"` once only real listings are online.
12. **Final check:** build, run the tests against a staging copy with its own database, and add error monitoring.
