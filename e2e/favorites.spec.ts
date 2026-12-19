import { test, expect, pageAs } from "./support/test";
import { fixtures } from "./support/env";
import { db } from "./support/db";

test.describe("Favorites", () => {
  test("visitors are asked to sign in when they tap the heart", async ({ page }) => {
    const { items } = fixtures();
    await page.goto(`/equipment/${items.seller.slug}`);
    const save = page.getByRole("button", { name: `Save ${items.seller.title}` });
    await expect(save).toBeEnabled();
    await save.click();
    await expect(page).toHaveURL(/\/login\?callbackUrl=/);
  });

  test("a member saves an item, finds it under Saved, and removes it", async ({ browser, baseURL }) => {
    const { items, accounts } = fixtures();
    const page = await pageAs(browser, "buyer", baseURL);
    await page.goto(`/equipment/${items.seller.slug}`);

    await page.getByRole("button", { name: `Save ${items.seller.title}` }).first().click();
    await expect(page.getByRole("button", { name: `Remove ${items.seller.title} from saved` }).first()).toBeVisible();
    await expect.poll(() => db.equipmentFavorite.count({ where: { userId: accounts.buyer.id, equipmentId: items.seller.id } })).toBe(1);

    // Saving twice is harmless.
    await page.reload();
    await expect(page.getByRole("button", { name: `Remove ${items.seller.title} from saved` }).first()).toHaveAttribute("aria-pressed", "true");

    await page.goto("/dashboard/favorites");
    await expect(page.getByRole("heading", { name: "Saved", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: items.seller.title }).first()).toBeVisible();

    await page.getByRole("button", { name: `Remove ${items.seller.title} from saved` }).click();
    await expect.poll(() => db.equipmentFavorite.count({ where: { userId: accounts.buyer.id } })).toBe(0);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Nothing saved yet" })).toBeVisible();
    await page.context().close();
  });

  test("a horse can be saved from the marketplace card", async ({ browser, baseURL }) => {
    const { accounts } = fixtures();
    const page = await pageAs(browser, "buyer2", baseURL);
    await page.goto("/horses-for-sale");
    const first = page.locator("article").filter({ hasNotText: "E2E" }).first();
    const heart = first.getByRole("button", { name: /^Save / });
    await expect(heart).toBeEnabled();
    await heart.click();
    await expect(first.getByRole("button", { name: /from saved$/ })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => db.favorite.count({ where: { userId: accounts.buyer2.id } })).toBe(1);

    await page.goto("/dashboard");
    await expect(page.locator("#main").getByText("Saved listings").locator("..").locator("..")).toContainText("1");
    await db.favorite.deleteMany({ where: { userId: accounts.buyer2.id } });
    await page.context().close();
  });

  test("sellers see how many members saved their item", async ({ browser, baseURL }) => {
    const { items, accounts } = fixtures();
    await db.equipmentFavorite.create({ data: { userId: accounts.buyer.id, equipmentId: items.seller.id } });
    const page = await pageAs(browser, "seller", baseURL);
    await page.goto("/dashboard/equipment");
    await expect(page.locator("#main li", { hasText: items.seller.title }).getByText("1 saved")).toBeVisible();
    await db.equipmentFavorite.deleteMany({ where: { userId: accounts.buyer.id } });
    await page.context().close();
  });
});
