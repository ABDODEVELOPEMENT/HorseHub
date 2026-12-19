import { defineConfig, devices } from "@playwright/test";
import { randomBytes } from "node:crypto";
import dotenv from "dotenv";

dotenv.config({ quiet: true });

/**
 * `npm run test:e2e` (scripts/e2e.ts) starts a throwaway database and servers, then this.
 *
 * `npx playwright test` on its own uses a running server and the database in .env:
 *   npx playwright test                                                       # `next dev` on :3027, started if needed
 *   E2E_BASE_URL=http://localhost:3100 E2E_PRODUCTION=1 npx playwright test   # against `next start`
 *
 * Tests create their own accounts under @e2e.horsehub.test and remove them afterwards.
 * They use the locally installed Chrome (`channel: "chrome"`), so no browser download is needed.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3027";

/** Names this run's accounts and output, so a dev run and a production run can go at the same time. */
process.env.E2E_RUN ??= `r${randomBytes(5).toString("hex")}`;
process.env.E2E_CLIENT_IP ??= `10.${[...randomBytes(3)].join(".")}`;
const target = process.env.E2E_PRODUCTION === "1" ? "production" : "dev";

export default defineConfig({
  testDir: "./e2e",
  outputDir: `./e2e/.results/${target}`,
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  fullyParallel: false,
  // Spec files run side by side; tests inside a workflow file stay in order.
  workers: Number(process.env.E2E_WORKERS ?? 2),
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { outputFolder: `e2e/.report/${target}`, open: "never" }]],
  use: {
    baseURL,
    channel: "chrome",
    // Every run looks like its own visitor to the rate limiter.
    extraHTTPHeaders: { "X-Forwarded-For": process.env.E2E_CLIENT_IP },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    navigationTimeout: 60_000,
  },
  projects: [
    { name: "desktop", testIgnore: /mobile\.spec\.ts/, use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1440, height: 900 } } },
    { name: "mobile", testMatch: /mobile\.spec\.ts/, use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npx next dev --port 3027", url: baseURL, reuseExistingServer: true, timeout: 180_000 },
});
