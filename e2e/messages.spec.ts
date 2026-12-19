import { test, expect, expectNotFound, pageAs } from "./support/test";
import { fixtures } from "./support/env";
import { db } from "./support/db";

test.describe.configure({ mode: "serial" });

test.describe("Messages", () => {
  let conversationId = "";

  test("a buyer contacts the seller and is linked to the conversation", async ({ browser, baseURL }) => {
    const { items } = fixtures();
    const page = await pageAs(browser, "buyer", baseURL);
    await page.goto(`/equipment/${items.seller.slug}`);
    const box = page.locator("#main").getByLabel(/Message to/);
    await box.fill("Hello! Is the saddle still available, and does it come with a girth? Thanks, Elena");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.locator("#main").getByText(/Your message has been sent/)).toBeVisible();
    await page.getByRole("link", { name: "Open the conversation" }).click();
    await page.waitForURL(/\/dashboard\/messages\/[a-z0-9]+$/);
    conversationId = page.url().split("/").pop()!;
    await expect(page.getByRole("heading", { level: 1, name: items.seller.title })).toBeVisible();
    await expect(page.locator("ol[aria-label='Messages'] li", { hasText: "does it come with a girth?" })).toBeVisible();
    await page.context().close();
  });

  test("the seller sees it as unread, opens it and replies", async ({ browser, baseURL }) => {
    const page = await pageAs(browser, "seller", baseURL);
    await page.goto("/dashboard/messages");
    await expect(page.getByRole("navigation", { name: "Account" }).getByText("unread", { exact: false })).toBeAttached();
    await expect(page.locator("#main").getByText("1 unread message.")).toBeVisible();
    await page.getByRole("link", { name: /Elena Testbuyer/ }).first().click();
    await expect(page.locator("ol[aria-label='Messages'] li", { hasText: "does it come with a girth?" })).toBeVisible();
    await expect.poll(() => db.message.count({ where: { conversationId, readAt: null } })).toBe(0);

    await page.locator("#main").getByLabel("Your reply").fill("Yes, it's available and a matching girth is included.");
    await page.getByRole("button", { name: "Send reply" }).click();
    await expect(page.locator("ol[aria-label='Messages'] li", { hasText: "matching girth is included" })).toBeVisible();

    // Leaving at once must not lose the message.
    await page.goto("/dashboard/messages?filter=unread");
    await expect.poll(() => db.message.count({ where: { conversationId } })).toBe(2);
    await expect(page.locator("#main").getByText("No conversations match this filter.")).toBeVisible();
    await page.context().close();
  });

  test("the buyer sees the reply, marked as read once opened", async ({ browser, baseURL }) => {
    const page = await pageAs(browser, "buyer", baseURL);
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Recent messages" })).toBeVisible();
    await page.goto(`/dashboard/messages/${conversationId}`);
    await expect(page.locator("ol[aria-label='Messages'] li", { hasText: "matching girth is included" })).toBeVisible();
    await expect(page.locator("ol[aria-label='Messages'] li", { hasText: "does it come with a girth?" }).getByText("Read")).toBeVisible();
    await page.context().close();
  });

  test("nobody else can open the conversation", async ({ browser, baseURL }) => {
    for (const role of ["buyer2", "outsider"] as const) {
      const page = await pageAs(browser, role, baseURL);
      await page.goto(`/dashboard/messages/${conversationId}`);
      await expectNotFound(page);
      await expect(page.getByText("does it come with a girth?")).toHaveCount(0);
      await page.context().close();
    }
  });

  test("sellers cannot message themselves", async ({ browser, baseURL }) => {
    const { items } = fixtures();
    const page = await pageAs(browser, "seller", baseURL);
    await page.goto(`/equipment/${items.seller.slug}`);
    await expect(page.locator("#main").getByText("This is your item.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Send message" })).toHaveCount(0);
    await page.context().close();
  });
});
