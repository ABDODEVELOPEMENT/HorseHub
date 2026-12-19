/**
 * Browser tests against throwaway everything: a fresh PostgreSQL with the sample
 * data and servers of their own. The database in .env is never touched.
 *
 *   npm run test:e2e                       # all tests
 *   npm run test:e2e -- --skip-build       # reuse the build of the last run
 *   npm run test:e2e -- --only=messages,auth   # some spec files, against the production build
 *
 * Nearly everything runs against the production build. Uploading photos needs
 * either Cloudinary or the development-only local storage, so the listing
 * workflow runs against `next dev` afterwards. One after the other: two servers
 * and their browsers at once are too much for a laptop.
 */
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { startLocalPostgres } from "./lib/local-postgres";

const DIST = ".next-e2e"; // keeps the normal build and a running `next dev` untouched
const NEXT = "node_modules/next/dist/bin/next";
const PORTS = { production: 3191, dev: 3192 };
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
const skipBuild = process.argv.includes("--skip-build");

const children = new Set<ChildProcess>();

function run(name: string, args: string[], env: NodeJS.ProcessEnv, quiet = false): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { env, stdio: ["ignore", "pipe", "pipe"] });
    children.add(child);
    let log = "";
    const onData = (d: Buffer) => {
      if (quiet) log += d;
      else process.stdout.write(String(d).replace(/^(?=.)/gm, `[${name}] `));
    };
    child.stdout!.on("data", onData);
    child.stderr!.on("data", onData);
    child.on("exit", (code) => {
      children.delete(child);
      if (quiet && code) console.error(log.slice(-4000));
      resolve(code ?? 1);
    });
  });
}

async function serve(name: string, args: string[], port: number, env: NodeJS.ProcessEnv) {
  if (await fetch(`http://localhost:${port}/`).then(() => true, () => false)) throw new Error(`Port ${port} is already in use.`);
  void run(`server:${name}`, [NEXT, ...args, "--port", String(port)], env);
  for (let i = 0; i < 240; i++) {
    if (await fetch(`http://localhost:${port}/api/health/ready`).then((r) => r.ok, () => false)) return `http://localhost:${port}`;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`The ${name} server did not become ready.`);
}

async function main() {
  const started = Date.now();
  const database = await startLocalPostgres("e2e");
  const base: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: database.url,
    AUTH_SECRET: randomBytes(32).toString("base64url"),
    AUTH_TRUST_HOST: "true",
    NEXT_DIST_DIR: DIST,
    NEXT_TELEMETRY_DISABLED: "1",
    LOG_LEVEL: "error",
    // Nothing here may reach a real service, even if the developer has keys in .env.
    CLOUDINARY_CLOUD_NAME: "", CLOUDINARY_API_KEY: "", CLOUDINARY_API_SECRET: "", STRIPE_SECRET_KEY: "", STRIPE_WEBHOOK_SECRET: "",
    RESEND_API_KEY: "", EMAIL_FROM: "", SENTRY_DSN: "", NEXT_PUBLIC_SENTRY_DSN: "", METRICS_TOKEN: "",
  };
  const playwright = (target: "production" | "dev", url: string, args: string[]) =>
    run(target, ["node_modules/@playwright/test/cli.js", "test", ...args], {
      ...base, E2E_BASE_URL: url, E2E_PRODUCTION: target === "production" ? "1" : "", E2E_WORKERS: process.env.E2E_WORKERS ?? (target === "production" ? "2" : "1"), FORCE_COLOR: "0",
    });

  try {
    execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "prisma/seed.ts"], { env: { ...base, NODE_ENV: "development" }, stdio: ["ignore", "ignore", "inherit"] });

    const production = async () => {
      if (!skipBuild || !existsSync(path.join(DIST, "BUILD_ID"))) {
        const code = await run("build", [NEXT, "build"], { ...base, NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: `http://localhost:${PORTS.production}` }, true);
        if (code) throw new Error("The production build failed.");
      }
      const url = await serve("production", ["start"], PORTS.production, { ...base, NODE_ENV: "production", REALTIME_DRIVER: "postgres", NEXT_PUBLIC_SITE_URL: `http://localhost:${PORTS.production}` });
      return playwright("production", url, only ? only.split(",") : []);
    };
    const dev = async () => playwright("dev", await serve("dev", ["dev"], PORTS.dev, { ...base, NODE_ENV: "development" }), ["listings"]);

    const codes: number[] = [];
    if (only !== "listings") codes.push(await production());
    for (const child of children) child.kill();
    if (!only || only === "listings") codes.push(await dev());
    console.log(`finished in ${Math.round((Date.now() - started) / 1000)} s`);
    return Math.max(...codes);
  } finally {
    for (const child of children) child.kill();
    await database.stop();
  }
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
