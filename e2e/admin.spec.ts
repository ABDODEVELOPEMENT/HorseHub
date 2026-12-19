import { test, expect, pageAs } from "./support/test";
import { fixtures } from "./support/env";
import { db } from "./support/db";

test.describe.configure({ mode: "serial" });

test.describe("Reports", () => {
  test("a member reports an item, staff review and resolve it", async ({ browser, baseURL }) => {
    const { items, accounts } = fixtures();
    const buyer = await pageAs(browser, "buyer2", baseURL);
    await buyer.goto(`/equipment/${items.target.slug}`);
    await buyer.locator("#main").getByText("Report this item").click();
    await buyer.locator("#main").getByLabel("Reason").selectOption({ label: "Suspected fraud or scam" });
    await buyer.getByRole("textbox", { name: "Details" }).fill("short");
    await buyer.getByRole("button", { name: "Send report" }).click();
    await expect(buyer.locator("#main").getByText("at least 10 characters")).toBeVisible();
    await buyer.getByRole("textbox", { name: "Details" }).fill("The seller asked me to pay by bank transfer before I could see the saddle.");
    await buyer.getByRole("button", { name: "Send report" }).click();
    await expect(buyer.locator("#main").getByText("Our moderation team will review your report.")).toBeVisible();
    const report = await db.report.findFirstOrThrow({ where: { reporterId: accounts.buyer2.id }, select: { id: true, equipmentId: true, reportedUserId: true } });
    expect(report.equipmentId).toBe(items.target.id);
    expect(report.reportedUserId).toBe(accounts.target.id);
    await buyer.context().close();

    const admin = await pageAs(browser, "admin", baseURL);
    await admin.goto("/admin/reports?tab=open&type=equipment");
    await admin.getByRole("link", { name: new RegExp(items.target.title) }).click();
    await admin.waitForURL(`**/admin/reports/${report.id}`);
    await expect(admin.locator("#main").getByText("pay by bank transfer").filter({ visible: true })).toBeVisible();
    await admin.getByRole("button", { name: "Start review" }).click();
    await expect(admin.locator("#main").getByText("Marked as in review.")).toBeVisible();
    await admin.getByRole("button", { name: "Resolve…" }).click();
    await admin.locator("#main").getByLabel("What was done").fill("Seller warned; asked to use the HorseHub inbox only.");
    await admin.getByRole("button", { name: "Resolve report" }).click();
    await expect(admin.locator("#main").getByText(/Report resolved/)).toBeVisible();
    await expect(admin.locator("#main").getByText("Staff decision")).toBeVisible();
    const done = await db.report.findUniqueOrThrow({ where: { id: report.id }, select: { status: true, resolvedById: true } });
    expect(done).toEqual({ status: "RESOLVED", resolvedById: accounts.admin.id });
    expect(await db.adminAction.count({ where: { reportId: report.id } })).toBe(2);

    await admin.getByRole("button", { name: "Reopen report" }).click();
    await expect(admin.locator("#main").getByText("Report reopened.")).toBeVisible();
    await admin.context().close();
  });

  test("members can report another member from a conversation or profile", async ({ browser, baseURL }) => {
    const { accounts } = fixtures();
    const page = await pageAs(browser, "buyer", baseURL);
    const convo = await db.conversation.create({ data: { buyerId: accounts.buyer.id, sellerId: accounts.target.id, messages: { create: { senderId: accounts.target.id, body: "Pay me first by wire transfer." } } } });
    await page.goto(`/dashboard/messages/${convo.id}`);
    await page.locator("#main").getByText(`Report ${accounts.target.name}`).click();
    await page.getByRole("textbox", { name: "Details" }).fill("Asked me to pay by wire transfer before viewing.");
    await page.getByRole("button", { name: "Send report" }).click();
    await expect(page.locator("#main").getByText("Our moderation team will review your report.")).toBeVisible();
    expect(await db.report.count({ where: { reporterId: accounts.buyer.id, reportedUserId: accounts.target.id, horseId: null, equipmentId: null } })).toBe(1);
    await page.context().close();
  });
});

test.describe("Member management", () => {
  test("staff find a member, suspend them, and everything they had goes offline", async ({ browser, baseURL }) => {
    const { accounts, items } = fixtures();
    const admin = await pageAs(browser, "admin", baseURL);
    await admin.goto("/admin/users");
    await admin.locator("#main").getByLabel("Search by name, email or profile address").fill(accounts.target.email);
    await admin.getByRole("button", { name: "Filter" }).click();
    await admin.getByRole("link", { name: accounts.target.name }).click();
    await expect(admin.getByRole("heading", { level: 1, name: accounts.target.name })).toBeVisible();
    await expect(admin.locator("#main").getByText("Reports about this member")).toBeVisible();

    await admin.getByRole("button", { name: "Suspend…" }).click();
    await admin.locator("#main").getByLabel(/Reason \(sent to/).fill("Repeatedly asked buyers to pay outside HorseHub.");
    await admin.getByRole("button", { name: "Suspend account" }).click();
    await expect(admin.locator("#main").getByText(/Account suspended/)).toBeVisible();
    expect((await db.user.findUniqueOrThrow({ where: { id: accounts.target.id } })).status).toBe("SUSPENDED");

    // Listing is hidden from the public.
    const visitor = await browser.newPage({ baseURL });
    const res = await visitor.goto(`/equipment/${items.target.slug}`);
    expect(res?.status()).toBe(404);

    // The member is signed out in practice and can't sign back in.
    const target = await pageAs(browser, "target", baseURL);
    await target.goto("/dashboard");
    await expect(target).toHaveURL(/\/login/);
    await target.goto("/login");
    await target.locator("#main").getByLabel("Email").fill(accounts.target.email);
    await target.locator("#main").getByLabel("Password", { exact: true }).fill(accounts.target.password);
    await target.getByRole("button", { name: "Sign in" }).click();
    await expect(target.locator("#main").getByText("This account has been suspended.", { exact: false })).toBeVisible();

    // Messaging the suspended member is closed.
    const buyer = await pageAs(browser, "buyer", baseURL);
    const convo = await db.conversation.findFirstOrThrow({ where: { buyerId: accounts.buyer.id, sellerId: accounts.target.id } });
    await buyer.goto(`/dashboard/messages/${convo.id}`);
    await expect(buyer.locator("#main").getByText("replies are closed")).toBeVisible();

    await admin.getByRole("button", { name: "Reactivate account" }).click();
    await expect(admin.locator("#main").getByText("Account reactivated.")).toBeVisible();
    await expect(admin.locator("#main").getByText("Suspended", { exact: true }).first()).toBeVisible(); // in the history
    const back = await visitor.goto(`/equipment/${items.target.slug}`);
    expect(back?.status()).toBe(200);

    for (const p of [admin, visitor, target, buyer]) await p.context().close();
  });

  test("staff change a member's role, with guard rails", async ({ browser, baseURL }) => {
    const { accounts } = fixtures();
    const admin = await pageAs(browser, "admin", baseURL);
    await admin.goto(`/admin/users/${accounts.buyer2.id}`);
    await admin.getByRole("combobox", { name: "Role" }).selectOption("SELLER");
    await admin.getByRole("button", { name: "Change role…" }).click();
    await admin.getByRole("button", { name: "Confirm" }).click();
    await expect(admin.locator("#main").getByText("Role changed to seller.")).toBeVisible();
    const promoted = await db.user.findUniqueOrThrow({ where: { id: accounts.buyer2.id }, select: { role: true, slug: true } });
    expect(promoted.role).toBe("SELLER");
    expect(promoted.slug).toBeTruthy();

    // A seller with live listings can't be turned back into a buyer.
    await admin.goto(`/admin/users/${accounts.seller.id}`);
    await admin.getByRole("combobox", { name: "Role" }).selectOption("BUYER");
    await admin.getByRole("button", { name: "Change role…" }).click();
    await admin.getByRole("button", { name: "Confirm" }).click();
    await expect(admin.locator("#main").getByText(/Archive them first/)).toBeVisible();

    // Staff can't edit their own account here.
    await admin.goto(`/admin/users/${accounts.admin.id}`);
    await expect(admin.locator("#main").getByText("This is your own account.")).toBeVisible();
    await admin.context().close();
  });

  test("staff can send a password reset link", async ({ browser, baseURL }) => {
    const { accounts } = fixtures();
    const admin = await pageAs(browser, "admin", baseURL);
    await admin.goto(`/admin/users/${accounts.buyer.id}`);
    await admin.getByRole("button", { name: "Send reset link" }).click();
    // In development without an email provider the message is logged by the server; in production it says email is not configured.
    await expect(admin.locator("#main").getByText(/A reset link was sent|Email is not configured/)).toBeVisible();
    await admin.context().close();
  });
});
