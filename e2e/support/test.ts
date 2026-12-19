import { test as base, expect, type Browser, type Page } from "@playwright/test";
import { stateFile, type Role } from "./env";

export const blockViewCounter = (page: Page) => page.route(/\/api\/(horses|equipment)\/[^/]+\/view$/, (route) => route.fulfill({ status: 204 }));

/** Every page blocks the view counter so test runs don't inflate real listing statistics. */
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, provide) => {
    await blockViewCounter(page);
    await provide(page);
  },
});

/*
 * Specs look for text inside "#main": while a page streams in, React keeps a hidden copy of the
 * new content outside it for a moment, and a page-wide search can match both.
 */

/** A page signed in as one of the e2e accounts. */
export async function pageAs(browser: Browser, role: Role, baseURL: string | undefined) {
  const context = await browser.newContext({ storageState: stateFile(role), baseURL, extraHTTPHeaders: { "X-Forwarded-For": process.env.E2E_CLIENT_IP! } });
  const page = await context.newPage();
  await blockViewCounter(page);
  return page;
}

/**
 * Private pages decide "not found" while streaming, so the HTTP status can already be 200;
 * what matters is that the 404 page is shown instead of the content.
 */
export async function expectNotFound(page: Page) {
  await expect(page.getByRole("heading", { level: 1, name: /left the paddock/i })).toBeVisible();
}

/** Listings and profiles that test runs create come and go, so site-wide crawls leave them out. */
export const isFixturePath = (p: string) => /\/e2e-/i.test(p);

/** Runs `visit` for every item with a few workers at a time. */
export async function inParallel<T>(items: T[], limit: number, visit: (item: T, worker: number) => Promise<void>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(limit, queue.length) }, async (_, worker) => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await visit(item, worker);
    }),
  );
}

/** Opens extra tabs that load pages without photos, for crawls that only read the document. */
export async function documentTabs(page: Page, count: number) {
  const tabs = await Promise.all(Array.from({ length: count }, () => page.context().newPage()));
  for (const tab of tabs) {
    await blockViewCounter(tab);
    await tab.route(/\/_next\/image|\.(woff2?|jpe?g|png|avif|webp)(\?|$)/, (route) => route.abort());
  }
  return tabs;
}

export { expect };
