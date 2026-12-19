import fs from "node:fs";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import sharp from "sharp";
import { chromium, type FullConfig } from "@playwright/test";
import { cleanup, cleanupStale, db } from "./support/db";
import { ACCOUNTS_FILE, AUTH_DIR, E2E_DOMAIN, PHOTO_FILE, stateFile, type Account, type Fixtures, type Role } from "./support/env";

const PEOPLE: Record<Role, { name: string; role: "BUYER" | "SELLER" | "ADMIN" }> = {
  buyer: { name: "Elena Testbuyer", role: "BUYER" },
  buyer2: { name: "Marc Secondbuyer", role: "BUYER" },
  seller: { name: "Sophie Testseller", role: "SELLER" },
  target: { name: "Victor Reportedseller", role: "SELLER" },
  outsider: { name: "Olga Outsider", role: "SELLER" },
  admin: { name: "Ada Teststaff", role: "ADMIN" },
};

async function makeItem(sellerId: string, tag: string) {
  const country = await db.country.findFirstOrThrow({ where: { slug: "germany" }, select: { id: true } });
  const suffix = randomBytes(3).toString("hex");
  const title = `E2E ${tag} jumping saddle ${suffix}`;
  const item = await db.equipment.create({
    data: {
      slug: `e2e-${tag}-saddle-${suffix}`,
      title,
      description: "Test fixture created by the end-to-end suite. Close-contact jumping saddle, 17 inch seat, medium tree, light wear on the flaps.",
      category: "SADDLES",
      condition: "GOOD",
      brand: "Testbrand",
      size: "17 in",
      sellerId,
      countryId: country.id,
      city: "Vechta",
      priceAmount: 95000,
      currency: "EUR",
      priceEur: 95000,
      status: "ACTIVE",
      publishedAt: new Date(),
      media: { create: { url: "/images/equipment/jumping-saddle.jpg", alt: "Brown jumping saddle", width: 2720, height: 1530, position: 0 } },
    },
    select: { id: true, slug: true, title: true },
  });
  return item;
}

export default async function globalSetup(config: FullConfig) {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  await cleanupStale();
  await cleanup();

  const accounts = {} as Record<Role, Account>;
  for (const [key, p] of Object.entries(PEOPLE) as [Role, (typeof PEOPLE)[Role]][]) {
    const password = `${randomBytes(9).toString("base64url")}Aa1`;
    const email = `${key}-${randomBytes(3).toString("hex")}@${E2E_DOMAIN}`;
    const user = await db.user.create({
      data: {
        name: p.name,
        email,
        passwordHash: await bcrypt.hash(password, 10),
        role: p.role,
        ...(p.role !== "BUYER" ? { slug: `e2e-${key}-${randomBytes(3).toString("hex")}`, sellerType: "PRIVATE" as const } : {}),
      },
      select: { id: true },
    });
    accounts[key] = { id: user.id, email, password, name: p.name };
  }

  const items = { seller: await makeItem(accounts.seller.id, "seller"), target: await makeItem(accounts.target.id, "target") };
  const data: Fixtures = { accounts, items };
  fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(data, null, 2));

  // A real photo for upload tests, small enough to keep the run fast.
  await sharp("public/images/equipment/dressage-saddle.jpg").resize(1600).jpeg({ quality: 82 }).toFile(PHOTO_FILE);

  // Sign every account in once through the real form and keep the session cookies.
  const baseURL = config.projects[0].use.baseURL!;
  const browser = await chromium.launch({ channel: "chrome" });
  const signIn = async (role: Role) => {
    const page = await browser.newPage({ baseURL, extraHTTPHeaders: config.projects[0].use.extraHTTPHeaders });
    await page.goto("/login");
    await page.getByLabel("Email").fill(accounts[role].email);
    await page.getByLabel("Password", { exact: true }).fill(accounts[role].password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL("**/dashboard", { timeout: 60_000 });
    await page.context().storageState({ path: stateFile(role) });
    await page.close();
  };
  // The first sign-in warms the pages up; the others can then share the server.
  const [first, ...rest] = Object.keys(accounts) as Role[];
  await signIn(first);
  await Promise.all(rest.map(signIn));
  await browser.close();
  await db.$disconnect();
}
