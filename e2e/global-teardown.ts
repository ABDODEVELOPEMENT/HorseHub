import fs from "node:fs";
import { cleanup, db } from "./support/db";
import { AUTH_DIR } from "./support/env";

export default async function globalTeardown() {
  const removed = await cleanup();
  await db.$disconnect();
  fs.rmSync(AUTH_DIR, { recursive: true, force: true });
  console.log(`[e2e] removed ${removed} test accounts and their data`);
}
