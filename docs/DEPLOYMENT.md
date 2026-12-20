# Deployment

HorseHub needs a Node.js server that can keep connections open (live updates) and a PostgreSQL database, version 14 or newer, that allows the `unaccent` and `pg_trgm` extensions. It is tested with version 18.

> The container image and the CI workflow were written on a machine without Docker. Treat their first run as their first test.

## Release steps

1. **Back up** the database.
2. **Migrate:** `npm run db:deploy`. It only applies new migrations and never resets anything.
3. **Build:** `npm run build`, with the production variables. The build reads the database, because public pages are prerendered.
4. **Start:** `npm start`, or the container.
5. **Check:** `/api/health/ready` must answer 200.

First release only: `npm run db:seed:reference` adds countries, breeds, disciplines and, if `SEED_ADMIN_*` are set, one admin. It never changes existing rows.

## With Docker

```bash
docker build --target migrate -t horsehub:migrate .
docker run --rm -e DATABASE_URL horsehub:migrate

docker build --secret id=database_url,env=DATABASE_URL \
  --build-arg NEXT_PUBLIC_SITE_URL=https://example.com -t horsehub .
docker run -p 3000:3000 --env-file production.env horsehub
```

The image runs as a normal user, contains no development packages, and has a health check. `NEXT_PUBLIC_*` values are fixed when the image is built.

For local development, `docker compose up -d db` starts only PostgreSQL. `docker compose up` also runs the migrations and the development server.

## On Vercel

**Without a database (demo).** Import the repository and deploy; no settings are needed. When `DATABASE_URL` is missing, a Vercel build creates a sample database and ships it with the site. Pages, search and filters work. Accounts, messages and forms are switched off and say so, because nothing could be saved.

To try it locally: `HORSEHUB_DEMO=1 npm run build`, then `npm start`. It doesn't touch the database in `.env`.

**With a database.** Run the migrations, set the variables below for Production, and redeploy. With several server processes, live updates also need `REALTIME_DRIVER=postgres` and `DIRECT_DATABASE_URL`. Vercel stops idle servers, so background jobs can run late and live connections reconnect more often. This setup has not been tested yet.

The mode is fixed when the site is built. Outside Vercel a missing `DATABASE_URL` is always an error.

## Variables

[`.env.example`](../.env.example) describes every variable. A production server needs:

| Variable | Why |
|---|---|
| `DATABASE_URL` | Everything |
| `AUTH_SECRET` | Signs sessions; at least 32 characters |
| `NEXT_PUBLIC_SITE_URL` | Links in emails, canonical addresses; must be `https://` |

A production server with a missing or wrong value stops at once and lists every problem. Integrations that are left out are reported as warnings, and the matching features are switched off.

## Behind a proxy

- The proxy must set `X-Forwarded-For`, `X-Forwarded-Host` and `X-Forwarded-Proto`. Set `TRUSTED_PROXY_HOPS` to the number of your own proxies.
- The server must only be reachable through it. Otherwise a visitor can invent an address and get around the per-address limits.
- Don't buffer `/api/v1/events`, and allow idle connections of at least 60 seconds. The stream sends something every 25 seconds.

## More than one server

| Part | What to do |
|---|---|
| Live updates | `REALTIME_DRIVER=postgres`; with a transaction pooler also `DIRECT_DATABASE_URL` |
| Rate limits, jobs | Nothing: they are shared through the database |
| Cached public pages | Add a shared Next.js cache handler. Without one, each server keeps its own copy until the cache lifetime ends |

## Watching it

- **Logs:** one JSON object per line, with a request id. Slow queries are logged.
- **Metrics:** set `METRICS_TOKEN` and let Prometheus read `/api/metrics` with it as a bearer token.
- **Errors:** set `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN`.
- **Staff view:** `/admin/system` shows the database, jobs and integrations.

Useful alerts: readiness fails for two minutes; failed jobs above zero; errors rising.

## Integrations

| Service | To switch it on |
|---|---|
| Cloudinary | Three `CLOUDINARY_*` values. Without them, uploads are off in production |
| Stripe | `STRIPE_*` values, price ids, and a webhook to `/api/stripe/webhook` for `checkout.session.completed`, `checkout.session.async_payment_succeeded` and `customer.subscription.*` |
| Resend | `RESEND_API_KEY` and `EMAIL_FROM` with a verified domain |

None of them has been tested with a real account yet. Use their test modes first.

## Going back

Deploy the previous version. Migrations so far only add things, so older code keeps running on the newer database. To undo data changes, restore the backup.
