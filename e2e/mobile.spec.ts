import { test, expect, blockViewCounter, inParallel, isFixturePath, pageAs } from "./support/test";
import { fixtures } from "./support/env";

test.describe.configure({ mode: "parallel" });

/** The 404 page has to fit the screen too. */
const MISSING = "/this-page-does-not-exist";

/** Fails when anything makes the page wider than the phone screen. */
async function overflow(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const wide = [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.right <= vw + 1) return false;
        // Content inside a horizontally scrolling container is fine.
        for (let p = el.parentElement; p; p = p.parentElement) {
          const o = getComputedStyle(p).overflowX;
          if (o === "auto" || o === "scroll" || o === "hidden" || o === "clip") return false;
        }
        return true;
      })
      .slice(0, 3)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 3).join(".")} → ${Math.round(el.getBoundingClientRect().right)}px`);
    return { scroll: document.documentElement.scrollWidth, vw, wide };
  });
}

async function check(page: import("@playwright/test").Page, path: string, problems: string[]) {
  const res = await page.goto(path, { waitUntil: "domcontentloaded" });
  if ((res?.status() ?? 0) >= 400 && path !== MISSING) { problems.push(`${path}: HTTP ${res?.status()}`); return; }
  await page.waitForTimeout(300);
  const o = await overflow(page);
  if (o.scroll > o.vw + 1 || o.wide.length) problems.push(`${path}: page ${o.scroll}px wide on a ${o.vw}px screen ${o.wide.join("; ")}`);
}

test("public pages fit a phone screen", async ({ page, request }) => {
  test.setTimeout(600_000);
  const xml = await (await request.get("/sitemap.xml")).text();
  const paths = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname).concat(["/login", "/register", "/forgot-password", MISSING]))].filter((p) => !isFixturePath(p));
  const problems: string[] = [];
  expect(paths.length).toBeGreaterThan(20);
  const tabs = [page, await page.context().newPage(), await page.context().newPage()];
  for (const tab of tabs.slice(1)) await blockViewCounter(tab);
  await inParallel(paths, tabs.length, (p, n) => check(tabs[n], p, problems));
  expect(problems, problems.join("\n")).toEqual([]);
});

test("account and staff pages fit a phone screen", async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  const { accounts, items } = fixtures();
  const problems: string[] = [];
  const seller = await pageAs(browser, "seller", baseURL);
  await seller.setViewportSize({ width: 412, height: 915 });
  for (const p of ["/dashboard", "/dashboard/messages", "/dashboard/favorites", "/dashboard/listings", "/dashboard/listings/new", "/dashboard/equipment", "/dashboard/equipment/new", `/dashboard/equipment/${items.seller.id}/edit`]) {
    await check(seller, p, problems);
  }
  const admin = await pageAs(browser, "admin", baseURL);
  await admin.setViewportSize({ width: 412, height: 915 });
  for (const p of ["/admin/listings", "/admin/equipment", "/admin/reports", "/admin/reports?tab=all", "/admin/users", `/admin/users/${accounts.target.id}`]) {
    await check(admin, p, problems);
  }
  expect(problems, problems.join("\n")).toEqual([]);
  await seller.context().close();
  await admin.context().close();
});

test("the mobile menu opens and leads to the main sections", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("navigation", { name: "Mobile" });
  for (const name of ["Horses", "Equipment", "Breeds", "Disciplines", "Stables", "Journal"]) await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
  await menu.getByRole("link", { name: "Equipment", exact: true }).click();
  await expect(page).toHaveURL(/\/equipment$/);
  await expect(page.getByRole("heading", { level: 1, name: "Equipment for sale" })).toBeVisible();
  await expect(menu).toBeHidden();
});
