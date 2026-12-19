import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { test, expect, expectNotFound, pageAs } from "./support/test";
import { E2E_DOMAIN, fixtures } from "./support/env";
import { db } from "./support/db";

const newPassword = () => `${randomBytes(9).toString("base64url")}Aa1`;

test.describe("Account security", () => {
  test("changing the password signs out the other device and keeps this one", async ({ browser, baseURL }) => {
    const email = `devices-${randomBytes(3).toString("hex")}@${E2E_DOMAIN}`;
    const [first, second] = [newPassword(), newPassword()];
    await db.user.create({ data: { name: "Dora Devices", email, role: "BUYER", passwordHash: await bcrypt.hash(first, 10) } });
    const signIn = async (password: string) => {
      const context = await browser.newContext({ baseURL, extraHTTPHeaders: { "X-Forwarded-For": process.env.E2E_CLIENT_IP! } });
      const page = await context.newPage();
      await page.goto("/login");
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Sign in" }).click();
      await page.waitForURL("**/dashboard");
      return page;
    };
    const [here, other] = await Promise.all([signIn(first), signIn(first)]);

    await here.goto("/dashboard/security");
    await here.locator("#main").getByLabel("Current password").fill("not-my-password-1");
    await here.locator("#main").getByLabel("New password", { exact: true }).fill(second);
    await here.locator("#main").getByLabel("Confirm new password").fill(second);
    await here.locator("#main").getByRole("button", { name: "Change password" }).click();
    await expect(here.locator("#main").getByRole("alert").first()).toBeVisible();

    await here.locator("#main").getByLabel("Current password").fill(first);
    await here.locator("#main").getByRole("button", { name: "Change password" }).click();
    // This device gets a new session and stays on the page.
    await expect(here.locator("#main").getByRole("status")).toHaveText(/Password changed/);
    await expect(here.locator("#main").getByLabel("Current password")).toHaveValue("");
    expect(await bcrypt.compare(second, (await db.user.findUniqueOrThrow({ where: { email } })).passwordHash!)).toBe(true);

    await other.goto("/dashboard");
    await expect(other).toHaveURL(/\/login/);
    await here.goto("/dashboard/security");
    await expect(here.locator("#main").getByText(/Signed in as/)).toBeVisible();

    // "Sign out other devices" does the same without a new password.
    const third = await signIn(second);
    await here.locator("#main").getByLabel("Your password").fill(second);
    await here.locator("#main").getByRole("button", { name: "Sign out other devices" }).click();
    await expect(here.locator("#main").getByRole("status")).toHaveText(/Every other device has been signed out/);
    await expect.poll(async () => (await third.request.get("/api/v1/me")).json().then((j) => j.data.signedIn)).toBe(false);
    expect((await (await here.request.get("/api/v1/me")).json()).data.signedIn).toBe(true);
    await Promise.all([here, other, third].map((p) => p.context().close()));
  });

  test("the audit log and system pages are for staff only", async ({ browser, baseURL }) => {
    const [admin, seller] = await Promise.all([pageAs(browser, "admin", baseURL), pageAs(browser, "seller", baseURL)]);
    await admin.goto("/admin/audit");
    await expect(admin.getByRole("heading", { level: 1 })).toContainText(/audit/i);
    await expect(admin.locator("#main").getByText("Elena Testbuyer").first()).toBeVisible();
    await admin.goto("/admin/system");
    await expect(admin.locator("#main").getByText(/PostgreSQL/).first()).toBeVisible();
    for (const path of ["/admin/audit", "/admin/system"]) {
      await seller.goto(path);
      await expectNotFound(seller);
    }
    await Promise.all([admin.context().close(), seller.context().close()]);
  });
});

test.describe("HTTP", () => {
  test("no page breaks the content security policy", async ({ browser, baseURL }) => {
    const { items } = fixtures();
    const page = await pageAs(browser, "admin", baseURL);
    const problems: string[] = [];
    // Also catches attempts that a library swallows, which never reach the console.
    await page.addInitScript(() => document.addEventListener("securitypolicyviolation", (e) => console.error(`Content Security Policy: ${e.violatedDirective} ${e.blockedURI}`)));
    page.on("console", (m) => {
      if (/Content Security Policy|violates/i.test(m.text())) problems.push(`${page.url()}: ${m.text()}`);
    });
    page.on("pageerror", (e) => problems.push(`${page.url()}: ${e.message}`));
    const paths = ["/", "/horses-for-sale", `/equipment/${items.seller.slug}`, "/blog", "/contact", "/dashboard", "/dashboard/listings/new", "/dashboard/messages", "/admin/listings", "/admin/system"];
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    }
    expect(problems, problems.join("\n")).toEqual([]);
    await page.context().close();
  });

  test("health is public, metrics are not", async ({ request }) => {
    expect(await (await request.get("/api/health/live")).json()).toMatchObject({ status: "ok" });
    expect(await (await request.get("/api/health/ready")).json()).toMatchObject({ status: "ok", checks: { database: "ok" } });
    expect((await request.get("/api/metrics")).status()).toBe(404);
  });

  test("the API refuses another site's request and reports errors in one format", async ({ browser, baseURL, request }) => {
    const page = await pageAs(browser, "buyer", baseURL);
    const forged = await page.request.post("/api/v1/notifications/read", { data: {}, headers: { origin: "https://evil.test" } });
    expect(forged.status()).toBe(403);
    await page.context().close();
    const missing = await request.get("/api/v1/nothing-here");
    expect(missing.status()).toBe(404);
    expect((await missing.json()).error).toMatchObject({ code: "NOT_FOUND", requestId: missing.headers()["x-request-id"] });
    expect((await request.get("/api/v1/openapi.json")).ok()).toBe(true);
  });
});
