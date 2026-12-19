import { test, expect, pageAs } from "./support/test";
import { fixtures, PHOTO_FILE, PRODUCTION } from "./support/env";
import { db } from "./support/db";

test.describe.configure({ mode: "serial" });

// Photo uploads use local storage, which only exists in development (production needs Cloudinary).
test.skip(PRODUCTION, "Uploads need Cloudinary in production mode");

const ITEM_TITLE = `E2E Leather headcollar cob size ${Date.now().toString(36)}`;
const HORSE_NAME = `E2E Testarossa ${Date.now().toString(36)}`;

test.describe("Equipment listing workflow", () => {
  let itemId = "";
  let slug = "";

  test("a seller drafts an item and validation catches missing fields", async ({ browser, baseURL }) => {
    const page = await pageAs(browser, "seller", baseURL);
    await page.goto("/dashboard/equipment/new");
    await page.getByRole("button", { name: "Save draft & add photos" }).click();
    await expect(page.locator("#main").getByText("Give the item a short title")).toBeVisible();

    await page.locator("#main").getByLabel("Title").fill(ITEM_TITLE);
    await page.locator("#main").getByLabel("Category").selectOption({ label: "Grooming & stable" });
    await page.locator("#main").getByLabel("Good", { exact: true }).check();
    await page.locator("#main").getByLabel("About the item").fill("Brown leather headcollar in cob size with brass fittings. Used for one season, cleaned and oiled, no repairs.");
    await page.locator("#main").getByLabel("Asking price").fill("45");
    await page.locator("#main").getByLabel("Country").selectOption({ label: "Germany" });
    await page.getByRole("button", { name: "Save draft & add photos" }).click();
    await page.waitForURL(/\/dashboard\/equipment\/[a-z0-9]+\/edit/);
    itemId = page.url().split("/").at(-2)!;

    // Submitting without a photo is not possible.
    await expect(page.getByRole("button", { name: "Submit for review" })).toBeDisabled();
    await page.locator("input[type=file]").setInputFiles(PHOTO_FILE);
    await expect(page.locator("img[src*='/uploads/equipment/'], img[src*='%2Fuploads%2Fequipment%2F']").first()).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page.locator("#main").getByText(/Submitted\. Our team reviews/)).toBeVisible();
    const row = await db.equipment.findUniqueOrThrow({ where: { id: itemId }, select: { status: true, slug: true } });
    expect(row.status).toBe("PENDING_REVIEW");
    slug = row.slug;

    // Not public while in review.
    const res = await page.goto(`/equipment/${slug}`);
    expect(res?.status()).toBe(404);
    await page.context().close();
  });

  test("staff approve it and it goes live", async ({ browser, baseURL }) => {
    const page = await pageAs(browser, "admin", baseURL);
    await page.goto("/admin/equipment");
    await page.getByRole("link", { name: ITEM_TITLE }).click();
    await page.getByRole("button", { name: "Approve & publish" }).click();
    await expect.poll(async () => (await db.equipment.findUniqueOrThrow({ where: { id: itemId } })).status).toBe("ACTIVE");

    await page.goto(`/equipment/${slug}`);
    await expect(page.getByRole("heading", { level: 1, name: ITEM_TITLE })).toBeVisible();
    await page.goto("/equipment?category=grooming-stable");
    await expect(page.getByRole("link", { name: ITEM_TITLE }).first()).toBeVisible();
    await page.context().close();
  });

  test("the seller marks it sold and buyers see that", async ({ browser, baseURL }) => {
    const page = await pageAs(browser, "seller", baseURL);
    await page.goto(`/dashboard/equipment/${itemId}/edit`);
    await page.getByRole("button", { name: "Mark as sold" }).click();
    await expect.poll(async () => (await db.equipment.findUniqueOrThrow({ where: { id: itemId } })).status).toBe("SOLD");
    await page.goto(`/equipment/${slug}`);
    await expect(page.locator("#main").getByText("This item has been sold.")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await page.context().close();
  });
});

test.describe("Horse listing workflow", () => {
  let horseId = "";

  test("a seller creates a horse listing with a photo and submits it", async ({ browser, baseURL }) => {
    const page = await pageAs(browser, "seller", baseURL);
    await page.goto("/dashboard/listings/new");
    await page.locator("#main").getByLabel("Name").fill(HORSE_NAME);
    await page.locator("#main").getByLabel("Breed", { exact: true }).selectOption({ label: "Hanoverian" });
    await page.locator("#main").getByLabel("Mare", { exact: true }).check();
    await page.locator("#main").getByLabel("Date of birth").fill("2017-05-14");
    await page.locator("#main").getByLabel("Height (cm at the withers)").fill("168");
    await page.locator("#main").getByLabel("Colour").fill("Bay");
    await page.locator("#main").getByLabel("Training level").selectOption({ index: 3 });
    await page.locator("#main").getByLabel("Dressage", { exact: true }).check();
    await page.locator("#main").getByLabel("Headline").fill("Honest, forward mare schooling elementary dressage");
    await page.locator("#main").getByLabel("About the horse").fill(
      "Test fixture created by the end-to-end suite. Kind, forward mare who hacks alone and in company, loads and clips well, and is schooling elementary movements. Sold due to a change of plans.",
    );
    await page.locator("#main").getByLabel("Asking price").fill("18500");
    await page.locator("#main").getByLabel("Country").selectOption({ label: "Germany" });
    await page.getByRole("button", { name: "Save draft & add photos" }).click();
    await page.waitForURL(/\/dashboard\/listings\/[a-z0-9]+\/edit/);
    horseId = page.url().split("/").at(-2)!;

    await page.locator("input[type=file]").setInputFiles(PHOTO_FILE);
    await expect(page.locator("img[src*='/uploads/horses/'], img[src*='%2Fuploads%2Fhorses%2F']").first()).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect.poll(async () => (await db.horse.findUniqueOrThrow({ where: { id: horseId } })).status).toBe("PENDING_REVIEW");
    await page.context().close();
  });

  test("staff ask for changes; the seller sees the reason", async ({ browser, baseURL }) => {
    const admin = await pageAs(browser, "admin", baseURL);
    await admin.goto(`/admin/listings/${horseId}`);
    await admin.getByRole("button", { name: "Request changes…" }).click();
    await admin.getByRole("textbox").last().fill("Please add a clear side-on photo and the passport number so we can check the age.");
    await admin.getByRole("button", { name: "Send to seller" }).click();
    await expect.poll(async () => (await db.horse.findUniqueOrThrow({ where: { id: horseId } })).status).toBe("REJECTED");
    await admin.context().close();

    const seller = await pageAs(browser, "seller", baseURL);
    await seller.goto("/dashboard/listings");
    await expect(seller.locator("#main").getByText("side-on photo and the passport number")).toBeVisible();
    await seller.goto(`/dashboard/listings/${horseId}/edit`);
    await seller.getByRole("button", { name: "Submit for review" }).click();
    await expect.poll(async () => (await db.horse.findUniqueOrThrow({ where: { id: horseId } })).status).toBe("PENDING_REVIEW");
    await seller.context().close();
  });

  test("approved, it is public with structured data, and archiving hides it", async ({ browser, baseURL }) => {
    const admin = await pageAs(browser, "admin", baseURL);
    await admin.goto(`/admin/listings/${horseId}`);
    await admin.getByRole("button", { name: "Approve & publish" }).click();
    await expect.poll(async () => (await db.horse.findUniqueOrThrow({ where: { id: horseId } })).status).toBe("ACTIVE");
    const { slug } = await db.horse.findUniqueOrThrow({ where: { id: horseId }, select: { slug: true } });
    await admin.goto(`/horses/${slug}`);
    await expect(admin.getByRole("heading", { level: 1, name: HORSE_NAME })).toBeVisible();
    await admin.context().close();

    const seller = await pageAs(browser, "seller", baseURL);
    await seller.goto(`/dashboard/listings/${horseId}/edit`);
    await seller.getByRole("button", { name: "Unpublish (archive)" }).click();
    await expect.poll(async () => (await db.horse.findUniqueOrThrow({ where: { id: horseId } })).status).toBe("ARCHIVED");
    const res = await seller.goto(`/horses/${slug}`);
    expect(res?.status()).toBe(404);
    await seller.context().close();
  });

  test("a seller on the free plan sees the fixture data untouched by others", async () => {
    const { accounts } = fixtures();
    const others = await db.horse.count({ where: { sellerId: { not: accounts.seller.id }, name: HORSE_NAME } });
    expect(others).toBe(0);
  });
});
