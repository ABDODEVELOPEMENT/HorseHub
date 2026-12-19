import { test, expect, documentTabs, inParallel, isFixturePath } from "./support/test";

// Nothing here changes data, so the tests can run side by side.
test.describe.configure({ mode: "parallel" });

/** Sitemap URLs carry the configured site origin; tests visit them on the server under test. */
async function sitemapPaths(request: import("@playwright/test").APIRequestContext) {
  const xml = await (await request.get("/sitemap.xml")).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname + new URL(m[1]).search).filter((p) => !isFixturePath(p));
}

test.describe("SEO and crawlability", () => {
  test("robots.txt keeps private areas out of search and points to the sitemap", async ({ request }) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    const body = await res.text();
    for (const path of ["/dashboard", "/admin", "/api/", "/login", "/register"]) expect(body).toContain(`Disallow: ${path}`);
    expect(body).toMatch(/Sitemap: https?:\/\/[^\s]+\/sitemap\.xml/);
  });

  test("every sitemap page is complete: status, title, description, canonical, one h1, valid JSON-LD, alt text", async ({ page, request }) => {
    test.setTimeout(600_000);
    const paths = await sitemapPaths(request);
    expect(paths.length).toBeGreaterThan(20);
    const titles = new Map<string, string>();
    const problems: string[] = [];

    const tabs = await documentTabs(page, 3);
    await inParallel(paths, tabs.length, async (path, n) => {
      const tab = tabs[n];
      const res = await tab.goto(path, { waitUntil: "domcontentloaded" });
      if (res?.status() !== 200) { problems.push(`${path}: HTTP ${res?.status()}`); return; }
      const info = await tab.evaluate(() => ({
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "",
        robots: document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "",
        h1: document.querySelectorAll("h1").length,
        jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent ?? ""),
        missingAlt: [...document.querySelectorAll("img")].filter((i) => !i.hasAttribute("alt")).map((i) => i.getAttribute("src")),
      }));
      if (!info.title || info.title.length > 75) problems.push(`${path}: title "${info.title}" (${info.title.length} chars)`);
      if (info.description.length < 50 || info.description.length > 170) problems.push(`${path}: description is ${info.description.length} chars`);
      if (!/^https?:\/\//.test(info.canonical)) problems.push(`${path}: canonical "${info.canonical}"`);
      if (/noindex/.test(info.robots)) problems.push(`${path}: listed in the sitemap but noindex`);
      if (info.h1 !== 1) problems.push(`${path}: ${info.h1} h1 elements`);
      for (const block of info.jsonLd) {
        try { JSON.parse(block); } catch { problems.push(`${path}: JSON-LD does not parse`); }
      }
      if (info.missingAlt.length) problems.push(`${path}: images without alt: ${info.missingAlt.join(", ")}`);
      const seen = titles.get(info.title);
      if (seen) problems.push(`${path}: same title as ${seen}`);
      titles.set(info.title, path);
    });
    expect(problems, problems.join("\n")).toEqual([]);
  });

  test("no internal link on the public pages is broken", async ({ page, request }) => {
    test.setTimeout(600_000);
    const pages = [...new Set(["/", "/horses-for-sale", "/equipment", "/stables", "/breeds", "/disciplines", "/blog", "/pricing", "/about", "/contact", "/login", "/register", ...(await sitemapPaths(request))])];
    const links = new Map<string, string>();
    const tabs = await documentTabs(page, 3);
    await inParallel(pages, tabs.length, async (path, n) => {
      await tabs[n].goto(path, { waitUntil: "domcontentloaded" });
      const hrefs = await tabs[n].$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href") ?? ""));
      for (const href of hrefs) {
        if (!href.startsWith("/") || href.startsWith("//")) continue;
        const clean = href.split("#")[0];
        if (clean && !isFixturePath(clean) && !links.has(clean)) links.set(clean, path);
      }
    });
    const broken: string[] = [];
    await inParallel([...links], 5, async ([href, from]) => {
      const res = await request.get(href, { maxRedirects: 5 });
      if (res.status() >= 400) broken.push(`${href} (linked from ${from}) → ${res.status()}`);
    });
    expect(links.size).toBeGreaterThan(50);
    expect(broken, broken.join("\n")).toEqual([]);
  });

  test("filtered and private pages are not indexable", async ({ page }) => {
    for (const path of ["/horses-for-sale?sort=price-asc", "/horses-for-sale?page=2"]) {
      expect((await page.request.get(path)).headers()["x-robots-tag"]).toContain("noindex");
    }
    expect((await page.request.get("/horses-for-sale")).headers()["x-robots-tag"]).toBeUndefined();
    for (const path of ["/equipment?q=saddle", "/login", "/register", "/forgot-password"]) {
      await page.goto(path);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    }
  });

  test("an unknown address shows the 404 page", async ({ page }) => {
    const res = await page.goto("/this-page-does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: /left the paddock/i })).toBeVisible();
  });

  test("structured data describes horses and equipment", async ({ page }) => {
    await page.goto("/horses-for-sale");
    // Load the page itself (as a crawler would): after a client-side navigation Next keeps the previous page mounted, hidden.
    await page.goto((await page.locator("article a[href^='/horses/']:not([href*='/e2e-'])").first().getAttribute("href"))!);
    await expect.poll(() => page.$$eval('script[type="application/ld+json"]', (s) => s.filter((x) => x.textContent?.includes('"Product"')).length)).toBe(1);
    const horseLd = await page.$$eval('script[type="application/ld+json"]', (s) => s.map((x) => JSON.parse(x.textContent ?? "{}")));
    expect(JSON.stringify(horseLd)).toContain('"BreadcrumbList"');
    expect(JSON.stringify(horseLd)).toMatch(/"Product"|"Offer"/);

    await page.goto("/equipment");
    await page.goto((await page.locator("article a[href^='/equipment/']:not([href*='/e2e-'])").first().getAttribute("href"))!);
    await expect.poll(() => page.$$eval('script[type="application/ld+json"]', (s) => s.filter((x) => x.textContent?.includes('"Product"')).length)).toBe(1);
    const itemLd = await page.$$eval('script[type="application/ld+json"]', (s) => s.map((x) => JSON.parse(x.textContent ?? "{}")));
    expect(JSON.stringify(itemLd)).toContain('"Product"');
    expect(JSON.stringify(itemLd).match(/"BreadcrumbList"/g)?.length).toBe(1);
  });
});

test.describe("Images and loading", () => {
  test("photos are served through the image optimizer in modern formats", async ({ page }) => {
    const formats = new Set<string>();
    page.on("response", (r) => { if (r.url().includes("/_next/image")) formats.add(r.headers()["content-type"] ?? ""); });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const unoptimized = await page.$$eval("main img", (imgs) => (imgs as HTMLImageElement[]).map((i) => i.getAttribute("src") ?? "").filter((src) => !src.includes("/_next/image") && !src.startsWith("data:") && !src.endsWith(".svg")));
    expect(unoptimized).toEqual([]);
    expect([...formats].some((f) => /avif|webp/.test(f))).toBe(true);
  });

  test("the hero photo is loaded eagerly and later photos lazily", async ({ page }) => {
    await page.goto("/");
    const first = page.locator("main img").first();
    await expect(first).toHaveAttribute("fetchpriority", "high");
    const lazy = await page.$$eval("main img", (imgs) => (imgs as HTMLImageElement[]).filter((i) => i.loading === "lazy").length);
    expect(lazy).toBeGreaterThan(5);
  });
});
