# Features and product rules

## What members and staff can do

- Homepage: cinematic hero with interactive hotspots and search, featured horses, breeds, disciplines, trusted sellers, stables, how it works, membership, journal.
- Marketplace (`/horses-for-sale`) with every filter from the brief, four sort orders and pagination. Also SEO landing pages per breed, discipline and country.
- Horse detail: full-screen hotspot hero, photo lightbox, video gallery (when videos exist), pedigree, masked identification, verified vs declared, seller card, similar horses, inquiry and report forms.
- Breeds, disciplines and stables directories; seller profiles with reviews; journal and articles; about (verification, image credits); contact form (stored in `ContactMessage`); pricing.
- Accounts: register as buyer or seller, sign in and out, password reset (email via Resend). The overview shows counts (conversations, unread, saved, plan), recent conversations, seller listing stats (views and inquiries over 14 days) and the current plan.
- Favorites: a heart on every horse and equipment card and a Save button on listing pages (visitors are sent to sign in). `/dashboard/favorites` lists saved horses and items, and moves sold or withdrawn ones to "No longer available". Sellers see how many members saved each listing, never who.
- Messages (`/dashboard/messages`): inbox with All / Unread / Buying / Selling filters, unread counts in the header and account tabs, and a thread page per conversation (`/dashboard/messages/[id]`) with the listing, full history (latest 200), read receipts, reply form and "Report this member". Opening a thread marks it read; replies to suspended accounts are closed. New messages, receipts and counters appear live. Email notifications link straight to the thread.
- Reports: "Report this listing/item" on listing pages, "Report [member]" on seller profiles and in conversations; duplicate and daily limits.
- Listing management for sellers (`/dashboard/listings`): create and edit listings with validation (UELN and microchip normalised), upload photos and videos with progress, reorder, choose the cover, edit alt text, pin up to six photo highlights on the cover, submit for review, mark as sold, archive, restore and delete (stored files are removed too). Buyers can switch on selling from the same page. Featuring a live listing starts Stripe checkout when it is configured.
- Equipment marketplace (`/equipment`): saddles, bridles, boots and pads, rugs, rider wear, grooming and stable, trailers and other. Category chips with live counts, search, condition, discipline, country, price (any currency) and sort filters; item pages with gallery, seller-declared details, Product JSON-LD, related items and a contact form whose messages land in the dashboard inbox. Sellers manage items at `/dashboard/equipment` (create, photos, submit, sold, archive, delete); staff review them at `/admin/equipment`.
- Staff members area (`/admin/users`): search by name, email or profile address; filter by role, status and verification; per-account page with activity counts, listings, reports about them and staff history; change role (with guard rails: not your own, not to buyer while listings are live), suspend with a reason that is emailed, reactivate, send a password-reset link, verify the seller.
- Staff reports area (`/admin/reports`): open / in review / closed / all tabs with subject filters; a report page with the member's text, the listing, the reported account, related reports and history; start review, resolve or dismiss with a note, reopen.
- Listing review for staff (`/admin/listings`): queue with tabs (waiting, changes requested, live, all), search and report flags; a review page with every photo, highlight, seller-declared detail and buyer report; approve & publish, request changes or take offline with a note (preset notes available); verify or un-verify a seller; decision history. The seller is emailed on every decision.
- Notifications (`/dashboard/notifications`): review decisions, new messages and account changes, live and with an unread counter.
- Account security (`/dashboard/security`): change the password, sign out other devices, recent sign-ins and security events.
- Staff platform pages: audit log (`/admin/audit`) and system status (`/admin/system`).

## Product rules

- **Seller-declared vs verified.** Horse fields (pedigree, UELN, passport…) are seller-declared. `HorseVerification` rows record what staff checked, by whom and when. The listing page labels each item one way or the other.
- **Money** is stored in minor units, in the seller's currency. `priceEur` is a normalised copy using indicative rates in `src/lib/currency.ts`, used only for cross-currency filtering and sorting.
- **SEO.** Per-page canonical/OG/Twitter metadata, JSON-LD (Organization, WebSite, BreadcrumbList, Product/Offer, Article), `sitemap.xml` and `robots.txt`. Breed, discipline and country landing pages with no listings are `noindex` and left out of the sitemap. Sold horses and sold equipment are `noindex`. `/equipment` is `noindex` while empty or filtered; a category view is indexable from three items.
- **Listing workflow.** Draft → submit → `PENDING_REVIEW` (or straight to `ACTIVE` for verified sellers) → `SOLD` / `ARCHIVED`; archived listings restore as drafts. Submitting needs at least one photo and a free slot on the seller's plan. The public URL is fixed once a listing has been published.
- **Uploads go straight to storage.** The browser asks a server action for a signed Cloudinary upload, sends the file directly, then a second action checks the returned URL belongs to that horse's folder before saving it. Photo and video counts follow the plan. Without Cloudinary keys, development stores files in `public/uploads` (git-ignored) and production disables uploads with a clear message.
- **Equipment is a separate listing type** (`Equipment`, `EquipmentMedia`) with the same workflow, review queue and messaging as horses, but photos only, no pedigree and its own plan quota (`limits.equipmentListings`: Free 5, Professional 50, others unlimited). All equipment details are seller-declared; HorseHub does not inspect items and the page says so. `ListingReview` and `Conversation` point at either a horse or an item (database CHECKs enforce exactly one).
- **Moderation is recorded.** Every staff decision (approve, request changes, take offline) is a `ListingReview` row with reviewer, time and reason; a database CHECK refuses a rejection without a reason. Admin pages and actions re-read the role from the database, and non-admins get a plain 404.
- **Reports** can be about a horse, an item or a member; listing reports also name the seller, so staff see every report against an account in one place. Staff move them through open → in review → resolved/dismissed with a required note, and the reporter gets a generic thank-you (never the outcome). Database CHECKs require a target and a note on closed reports.
- **Status codes.** With Cache Components a page starts streaming with 200 before it can call `notFound()`. `src/proxy.ts` does one indexed lookup for detail and landing pages and answers unknown slugs with a real 404 (and the site's own 404 page); unknown paths hit a catch-all with a 404 too. Private pages (dashboard, admin) may still show their 404 inside a 200 response; they are `noindex` and disallowed in robots.txt.
- **Payments are never faked.** Without Stripe keys, paid plans show "Payments coming soon". Only the signature-verified webhook marks payments succeeded or subscriptions active.

## Not built or not connected yet

| Area | Status |
| --- | --- |
| Media storage | Built against Cloudinary signed uploads. Needs `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Until then uploads only work in development (local folder). |
| Account settings and subscription management pages | Not built yet: members can't edit their profile or cancel a plan in the UI (Stripe's customer portal is the intended route). |
| Admin: subscriptions, field-by-field horse verification, account deletion | Not built yet. `HorseVerification` rows can only be added in the database. |
| Buyer reviews of sellers | Reviews display, but there is no form to write one yet. |
| Stripe | Checkout action and webhook written. Needs `STRIPE_*` keys, price IDs and a webhook endpoint pointing at `/api/stripe/webhook`. The "Feature for $19" button on a live listing appears once the FEATURED price ID is set. |
| Email | Needs `RESEND_API_KEY` and `EMAIL_FROM`. In development, emails are printed to the server console. |
