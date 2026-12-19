import fs from "node:fs";
import path from "node:path";

export const E2E_BASE_DOMAIN = "e2e.horsehub.test";
/** Set by playwright.config.ts. Each run has its own accounts, so two runs can share the database. */
export const E2E_RUN = process.env.E2E_RUN ?? "local";
export const E2E_DOMAIN = `${E2E_RUN}.${E2E_BASE_DOMAIN}`;
export const AUTH_DIR = path.join(__dirname, "..", ".auth", E2E_RUN);
export const ACCOUNTS_FILE = path.join(AUTH_DIR, "accounts.json");
export const PHOTO_FILE = path.join(AUTH_DIR, "photo.jpg");
export const PRODUCTION = process.env.E2E_PRODUCTION === "1";

export type Role = "buyer" | "buyer2" | "seller" | "target" | "outsider" | "admin";
export type Account = { id: string; email: string; password: string; name: string };
export type Fixtures = { accounts: Record<Role, Account>; items: { seller: { id: string; slug: string; title: string }; target: { id: string; slug: string; title: string } } };

export function fixtures(): Fixtures {
  return JSON.parse(fs.readFileSync(ACCOUNTS_FILE, "utf8")) as Fixtures;
}

export const stateFile = (role: Role) => path.join(AUTH_DIR, `${role}.json`);
