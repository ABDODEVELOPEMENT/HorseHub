# syntax=docker/dockerfile:1
#
# Targets
#   dev      `next dev` for docker compose
#   migrate  applies the database migrations, run once per release
#   runner   the production server (default)
#
# The production build prerenders pages from the database, so it needs one:
#   docker build --secret id=database_url,env=DATABASE_URL --network host -t horsehub .
# The secret is mounted for one step and is not stored in the image.

FROM node:25-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma/schema.prisma prisma/
RUN npm ci

FROM deps AS dev
ENV NODE_ENV=development
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev"]

FROM deps AS migrate
COPY prisma prisma
USER node
CMD ["node_modules/.bin/prisma", "migrate", "deploy"]

FROM deps AS build
COPY . .
# Values that end up in the browser bundle or in prerendered pages. None of them is secret.
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_SAMPLE_CONTENT_NOTICE=true
ARG NEXT_PUBLIC_SENTRY_DSN
ENV NEXT_OUTPUT=standalone
RUN --mount=type=secret,id=database_url \
    test -s /run/secrets/database_url || (echo "Pass --secret id=database_url (see the top of the Dockerfile)" && exit 1); \
    DATABASE_URL="$(cat /run/secrets/database_url)" npm run build

FROM base AS runner
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health/live').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
# Node runs as process 1, so it receives SIGTERM and finishes open requests.
CMD ["node", "server.js"]
