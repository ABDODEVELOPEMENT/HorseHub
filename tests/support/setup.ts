import { randomBytes } from "node:crypto";
import { afterAll, afterEach, inject, vi } from "vitest";
import { admin } from "./database";

/** Each test file works on its own copy of the prepared database. */
const template = inject("templateUrl");
const name = `horsehub_t${randomBytes(6).toString("hex")}`;
const url = new URL(template);
await admin(template, `CREATE DATABASE ${name} TEMPLATE ${url.pathname.slice(1)}`);
url.pathname = `/${name}`;

Object.assign(process.env, {
  DATABASE_URL: url.toString(),
  AUTH_SECRET: "integration-tests-only-not-a-real-secret",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  LOG_LEVEL: "silent",
});
for (const key of ["CLOUDINARY_CLOUD_NAME", "STRIPE_SECRET_KEY", "RESEND_API_KEY", "SENTRY_DSN", "REALTIME_DRIVER", "CONTACT_INBOX"]) delete process.env[key];

// The parts of Next.js that only work inside its server.
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {}, updateTag: vi.fn(), revalidateTag: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("@/auth", async () => ({ auth: async () => (await import("./session")).testSession(), signIn: vi.fn(), signOut: vi.fn() }));

afterEach(async () => (await import("./session")).signInAs(null));

afterAll(async () => {
  const { closeBus } = await import("@/server/realtime/bus");
  const { db } = await import("@/lib/db");
  await closeBus();
  await db.$disconnect();
  await admin(template, `DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
});
