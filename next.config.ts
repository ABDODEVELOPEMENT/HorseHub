import type { NextConfig } from "next";
import { DEMO_DATA_FILE, isDemoBuild } from "./src/lib/demo";

const dev = process.env.NODE_ENV !== "production";
const demo = isDemoBuild(process.env);
// A demo on Vercel needs no settings at all, so it takes its address from Vercel.
if (demo && !process.env.NEXT_PUBLIC_SITE_URL && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  process.env.NEXT_PUBLIC_SITE_URL = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
}
const https = process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ?? false;
const sentry = process.env.NEXT_PUBLIC_SENTRY_DSN ? [new URL(process.env.NEXT_PUBLIC_SENTRY_DSN).origin] : [];

/**
 * Content Security Policy. Scripts may only come from this site, but inline ones
 * are allowed: a nonce per request would switch off the prerendered page shells.
 * See docs/adr/0006-content-security-policy.md for what this does and doesn't stop.
 */
const csp: Record<string, string[]> = {
  "default-src": ["'self'"],
  // Development needs eval for fast refresh.
  "script-src": ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])],
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "data:", "blob:", "https://res.cloudinary.com"],
  "media-src": ["'self'", "blob:", "https://res.cloudinary.com"],
  "font-src": ["'self'", "data:"],
  "connect-src": ["'self'", "https://api.cloudinary.com", ...sentry, ...(dev ? ["ws:"] : [])],
  "form-action": ["'self'", "https://checkout.stripe.com"],
  "base-uri": ["'self'"],
  "object-src": ["'none'"],
  "frame-src": ["'none'"],
  "frame-ancestors": ["'none'"],
  ...(https ? { "upgrade-insecure-requests": [] } : {}),
};

const securityHeaders = [
  { key: "Content-Security-Policy", value: Object.entries(csp).map(([name, sources]) => [name, ...sources].join(" ")).join("; ") },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // The browser tests build next to the normal build, so they never disturb it.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // The Docker image needs the self-contained server; `next start` needs the normal build.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Fixed at build time, so a site built for a real database can never start as a demo.
  env: demo ? { NEXT_PUBLIC_DEMO_MODE: "1" } : {},
  serverExternalPackages: ["@electric-sql/pglite", "pglite-prisma-adapter"],
  outputFileTracingIncludes: demo ? { "/**": [DEMO_DATA_FILE, "node_modules/@electric-sql/pglite/dist/**/*.{js,cjs,wasm,data}", "node_modules/@electric-sql/pglite/dist/{unaccent,pg_trgm}.tar.gz"] } : undefined,
  // Pictures are served as static files. The development-only upload folder would otherwise pull all of them into every function.
  outputFileTracingExcludes: { "/**": ["public/**/*", "images/**/*"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [70, 80, 90],
    deviceSizes: [640, 828, 1080, 1280, 1600, 1920, 2560, 3840],
    remotePatterns: [
      // Seller uploads are served from Cloudinary
      { protocol: "https", hostname: "res.cloudinary.com" },
    ],
  },
  async redirects() {
    return [{ source: "/admin", destination: "/admin/listings", permanent: false }];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Uploaded files are data: even if one slipped through, a browser must not run it.
      { source: "/uploads/:path*", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; sandbox" }] },
    ];
  },
};

export default nextConfig;
