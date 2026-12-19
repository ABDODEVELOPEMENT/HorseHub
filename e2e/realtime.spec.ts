import { test, expect, pageAs } from "./support/test";
import { fixtures } from "./support/env";
import { db } from "./support/db";

test.describe.configure({ mode: "serial" });

/** Two people with their pages open at the same time. Nobody reloads anything. */
test.describe("Live updates", () => {
  let conversationId = "";

  test.beforeAll(async () => {
    const { accounts, items } = fixtures();
    const c = await db.conversation.create({ data: { equipmentId: items.target.id, buyerId: accounts.buyer2.id, sellerId: accounts.outsider.id } });
    await db.message.create({ data: { conversationId: c.id, senderId: accounts.buyer2.id, body: "Opening question from the buyer.", readAt: new Date(), deliveredAt: new Date() } });
    conversationId = c.id;
  });

  test("messages, receipts and counters travel between open pages", async ({ browser, baseURL }) => {
    const [buyer, seller] = await Promise.all([pageAs(browser, "buyer2", baseURL), pageAs(browser, "outsider", baseURL)]);
    const connected = seller.waitForResponse((r) => r.url().endsWith("/api/v1/events") && r.ok());
    await Promise.all([buyer.goto(`/dashboard/messages/${conversationId}`), seller.goto("/dashboard/security")]);
    await connected;

    const bubble = (page: typeof buyer, text: string) => page.locator("ol[aria-label='Messages'] li", { hasText: text });
    const reply = async (page: typeof buyer, text: string) => {
      await page.locator("#main").getByLabel("Your reply").fill(text);
      await page.getByRole("button", { name: "Send reply" }).click();
    };

    // The seller is online but on another page: delivered, not read.
    await reply(buyer, "Could I visit this Saturday?");
    await expect(bubble(buyer, "this Saturday").getByText("Delivered")).toBeVisible();
    await expect(seller.locator("header").getByText("1 unread message", { exact: false })).toBeAttached();

    // Opening the conversation marks it read on the buyer's screen.
    await seller.goto(`/dashboard/messages/${conversationId}`);
    await expect(bubble(seller, "this Saturday")).toBeVisible();
    await expect(bubble(buyer, "this Saturday").getByText("Read")).toBeVisible();
    await expect(seller.locator("header").getByText("unread message", { exact: false })).toHaveCount(0);

    // The answer appears in front of the buyer.
    await reply(seller, "Saturday at ten suits us well.");
    await expect(bubble(buyer, "Saturday at ten")).toBeVisible();
    await expect(bubble(seller, "Saturday at ten").getByText("Read")).toBeVisible();
    await Promise.all([buyer.context().close(), seller.context().close()]);
  });

  test("a message that failed can be sent again and is stored once", async ({ browser, baseURL }) => {
    const page = await pageAs(browser, "buyer2", baseURL);
    await page.goto(`/dashboard/messages/${conversationId}`);
    // The server stores the message, but the answer never reaches the browser.
    let lost = false;
    await page.route(/\/messages$/, async (route) => {
      if (route.request().method() !== "POST" || lost) return route.fallback();
      lost = true;
      await route.fetch();
      await route.abort("connectionreset");
    });
    await page.locator("#main").getByLabel("Your reply").fill("Hello over a bad connection.");
    await page.getByRole("button", { name: "Send reply" }).click();
    const bubble = page.locator("ol[aria-label='Messages'] li", { hasText: "bad connection" });
    await expect(bubble).toHaveCount(1);
    const again = bubble.getByRole("button", { name: "Try again" });
    if (await again.isVisible().catch(() => false)) await again.click({ timeout: 2000 }).catch(() => {}); // the live copy may replace it first
    await expect(bubble.getByText(/Sent|Delivered|Read/)).toBeVisible();
    await expect(bubble).toHaveCount(1);
    expect(await db.message.count({ where: { conversationId, body: "Hello over a bad connection." } })).toBe(1);
    await page.context().close();
  });

  test("a decision by staff shows up in the seller's notifications while they are open", async ({ browser, baseURL }) => {
    const { accounts } = fixtures();
    const [seller, admin] = await Promise.all([pageAs(browser, "outsider", baseURL), pageAs(browser, "admin", baseURL)]);
    const connected = seller.waitForResponse((r) => r.url().endsWith("/api/v1/events") && r.ok());
    await seller.goto("/dashboard/notifications");
    await connected;
    await expect(seller.getByRole("heading", { name: "Nothing yet" })).toBeVisible();

    await admin.goto(`/admin/users/${accounts.outsider.id}`);
    await admin.getByRole("button", { name: /Verify this seller/ }).click();
    await admin.getByRole("button", { name: "Verify seller", exact: true }).click();

    const item = seller.locator("#main li", { hasText: /verified/i }).first();
    await expect(item).toContainText("(new)");
    await seller.getByRole("button", { name: "Mark all as read" }).click();
    await expect(item).not.toContainText("(new)");
    expect(await db.notification.count({ where: { userId: accounts.outsider.id, readAt: null } })).toBe(0);
    await db.user.update({ where: { id: accounts.outsider.id }, data: { verificationStatus: "UNVERIFIED", verifiedAt: null } });
    await Promise.all([seller.context().close(), admin.context().close()]);
  });
});
