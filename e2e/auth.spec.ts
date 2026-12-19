import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { test, expect, expectNotFound, pageAs } from "./support/test";
import { fixtures, E2E_DOMAIN } from "./support/env";
import { db } from "./support/db";

test.describe("Authentication", () => {
  test("private areas send visitors to sign in and back", async ({ page }) => {
    for (const path of ["/dashboard", "/dashboard/messages", "/dashboard/favorites", "/dashboard/listings", "/dashboard/equipment/new"]) {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/login\\?callbackUrl=${encodeURIComponent(path).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
    }
  });

  test("admin pages look like they don't exist to visitors and members", async ({ page, browser, baseURL }) => {
    for (const path of ["/admin/users", "/admin/reports", "/admin/listings"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login/);
    }
    const buyer = await pageAs(browser, "buyer", baseURL);
    for (const path of ["/admin/users", "/admin/reports", "/admin/listings", "/admin/equipment"]) {
      await buyer.goto(path);
      await expectNotFound(buyer);
      await expect(buyer.getByText("HorseHub staff")).toHaveCount(0);
    }
    await buyer.context().close();
  });

  test("a wrong password is rejected with a clear message", async ({ page }) => {
    const { accounts } = fixtures();
    await page.goto("/login");
    await page.locator("#main").getByLabel("Email").fill(accounts.buyer.email);
    await page.locator("#main").getByLabel("Password", { exact: true }).fill("not-the-password-123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator("#main").getByText("Incorrect email or password.")).toBeVisible();
  });

  test("a new member can register and lands in their account", async ({ page }) => {
    const email = `newbuyer-${Date.now()}@${E2E_DOMAIN}`;
    await page.goto("/register");
    await page.locator("#main").getByLabel("Full name").fill("Nina Newmember");
    await page.locator("#main").getByLabel("Email").fill(email);
    await page.locator("#main").getByLabel("Password", { exact: true }).fill("Correct-horse-42");
    await page.locator("#main").getByLabel("Confirm password").fill("Correct-horse-42");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL("**/dashboard");
    await expect(page.getByRole("heading", { name: /Hello, Nina/i })).toBeVisible();
    const user = await db.user.findUnique({ where: { email }, select: { role: true, passwordHash: true } });
    expect(user?.role).toBe("BUYER");
    expect(user?.passwordHash).not.toContain("Correct-horse-42");
  });

  test("resetting the password signs out every device that was signed in", async ({ browser, baseURL }) => {
    const email = `reset-${Date.now()}@${E2E_DOMAIN}`;
    const [oldPassword, newPassword] = [0, 1].map(() => `${randomBytes(9).toString("base64url")}Aa1`);
    const user = await db.user.create({ data: { name: "Rita Resetter", email, role: "BUYER", passwordHash: await bcrypt.hash(oldPassword, 10) }, select: { id: true } });
    const signIn = async (password: string) => {
      const page = await browser.newPage({ baseURL });
      await page.goto("/login");
      await page.locator("#main").getByLabel("Email").fill(email);
      await page.locator("#main").getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Sign in" }).click();
      return page;
    };
    const devices = [await signIn(oldPassword), await signIn(oldPassword)];
    for (const d of devices) await d.waitForURL("**/dashboard");

    // Same record the emailed link is made from: only the token's hash is stored.
    const token = randomBytes(32).toString("hex");
    await db.passwordResetToken.create({ data: { userId: user.id, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 600_000) } });
    const visitor = await browser.newPage({ baseURL });
    await visitor.goto(`/reset-password?token=${token}`);
    await visitor.locator("#main").getByLabel("New password", { exact: true }).fill(newPassword);
    await visitor.locator("#main").getByLabel("Confirm new password").fill(newPassword);
    await visitor.locator("form button[type=submit]").click();
    await expect(visitor.locator("#main").getByText("Your password has been updated.")).toBeVisible();

    for (const d of devices) {
      await d.goto("/dashboard");
      await expect(d).toHaveURL(/\/login/);
    }
    const again = await signIn(newPassword);
    await again.waitForURL("**/dashboard");
    for (const p of [...devices, visitor, again]) await p.close();
  });

  test("members cannot open another seller's listing editor", async ({ browser, baseURL }) => {
    const { items } = fixtures();
    const buyer = await pageAs(browser, "buyer", baseURL);
    await buyer.goto(`/dashboard/equipment/${items.target.id}/edit`);
    await expect(buyer.getByLabel("Title")).toHaveCount(0);
    const seller = await pageAs(browser, "seller", baseURL);
    await seller.goto(`/dashboard/equipment/${items.target.id}/edit`);
    await expectNotFound(seller);
    await expect(seller.getByLabel("Title")).toHaveCount(0);
    await buyer.context().close();
    await seller.context().close();
  });

  test("the saved-ids endpoint reveals nothing to visitors", async ({ request }) => {
    const res = await request.get("/api/v1/me");
    expect(await res.json()).toEqual({ data: { signedIn: false, favorites: { horses: [], equipment: [] }, unread: { messages: 0, notifications: 0 } } });
    expect(res.headers()["cache-control"]).toContain("no-store");
  });

  test("security headers are sent", async ({ request }) => {
    const res = await request.get("/");
    const h = res.headers();
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["content-security-policy"]).toContain("default-src 'self'");
    expect(h["cross-origin-opener-policy"]).toBe("same-origin");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["x-powered-by"]).toBeUndefined();
  });
});
