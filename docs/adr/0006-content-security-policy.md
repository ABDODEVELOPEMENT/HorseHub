# 0006: A Content Security Policy that allows inline scripts

**Status:** accepted, 18 December 2026

## Situation

The site had no Content Security Policy (CSP). The strictest form gives each response a random nonce. Next.js then has to render every page per request, which removes the prerendered shells that make public pages fast.

## Decision

One static policy for all pages, set in `next.config.ts`. Scripts, styles, fonts and connections may only come from this site (plus Cloudinary and Sentry where used). Inline scripts are allowed, because Next.js puts page data into them.

**It stops:** scripts loaded from other hosts, data sent to unknown hosts through `fetch`, plugins, framing by other sites, changed `<base>` addresses, and forms that post elsewhere.

**It does not stop:** an injected inline script. The defence there is that React escapes all text, and members have no field in which they can enter HTML or a link. Forms that add one later must check it.

## Look again when

Next.js supports hashes for prerendered pages with this setup, or the site starts to show HTML written by members. A nonce only on `/dashboard` and `/admin` would be a possible middle way.
