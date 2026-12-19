/**
 * Page response times of the production build on a large generated dataset.
 *
 *   npm run build && npm run perf:http -- --label after
 *
 * Starts a throwaway PostgreSQL, fills it, runs `next start` against it and
 * times full page responses (time to last byte). Each request uses a different
 * query, so every one is a cache miss and really reaches the database.
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { startLocalPostgres } from "../lib/local-postgres";
import { generateDataset } from "./dataset";

const labelArg = process.argv.indexOf("--label");
const label = labelArg > 0 ? process.argv[labelArg + 1] : "run";
const HORSES = Number(process.env.PERF_HORSES ?? 50_000);
const PORT = 3190;
const base = `http://127.0.0.1:${PORT}`;

const NAMES = ["Nour", "Atlas", "Saphir", "Luna", "Orion", "Bella", "Cassini", "Dante", "Falcon", "Havana", "Indigo", "Jasmin", "Kaiser", "Mistral", "Opal", "Perla"];

/** Distinct URLs per scenario; the first is a warm-up and not counted. */
const SCENARIOS: Record<string, string[]> = {
  "Home page (static shell)": Array.from({ length: 16 }, () => "/"),
  "Marketplace, no filter (by page)": NAMES.map((_, i) => `/horses-for-sale?page=${i + 2}`),
  "Text search, common word": NAMES.map((n) => `/horses-for-sale?q=${n}`),
  "Text search, no match": NAMES.map((n) => `/horses-for-sale?q=${n}qzx`),
  "Text search + filters + price sort": NAMES.map((n, i) => `/horses-for-sale?q=${n}&gender=MARE&priceMax=${60000 + i}&sort=price-asc`),
  "Equipment search": NAMES.map((_, i) => `/equipment?q=${["saddle", "bridle", "rug", "Passier", "CWD", "boots", "jacket", "trailer"][i % 8]}${i > 7 ? `&page=2` : ""}`),
};

const pct = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1)];

async function main() {
  const pgServer = await startLocalPostgres("perf");
  const db = new PrismaClient({ datasourceUrl: pgServer.url });
  let server: ReturnType<typeof spawn> | undefined;
  try {
    process.env.DATABASE_URL = pgServer.url;
    const { seedReference } = await import("../../prisma/reference");
    await seedReference(db);
    await generateDataset(db, { sellers: 2000, horses: HORSES, equipment: 20_000 });
    console.log(`dataset ready: ${HORSES} horses, 20000 items`);

    server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", String(PORT)], {
      env: { ...process.env, DATABASE_URL: pgServer.url, NODE_ENV: "production", AUTH_SECRET: "perf-run-only-not-a-real-secret-000000", LOG_LEVEL: "error" },
      stdio: ["ignore", "ignore", "inherit"],
    });
    for (let i = 0; ; i++) {
      if (await fetch(base).then((r) => r.ok, () => false)) break;
      if (i > 60) throw new Error("server did not start");
      await new Promise((r) => setTimeout(r, 500));
    }

    const results: Record<string, { median: number; p95: number; max: number; samples: number }> = {};
    for (const [name, urls] of Object.entries(SCENARIOS)) {
      const times: number[] = [];
      for (const [i, url] of urls.entries()) {
        const t = performance.now();
        const res = await fetch(base + url);
        const html = await res.text();
        if (!res.ok || html.length < 1000) throw new Error(`${url} answered ${res.status}`);
        if (i > 0) times.push(performance.now() - t);
      }
      times.sort((a, b) => a - b);
      results[name] = { median: Math.round(pct(times, 0.5)), p95: Math.round(pct(times, 0.95)), max: Math.round(times.at(-1)!), samples: times.length };
    }
    console.table(results);
    const out = path.join("docs", "performance", `http-${label}.json`);
    mkdirSync(path.dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify({ label, horses: HORSES, equipment: 20_000, node: process.version, unit: "ms to last byte", results }, null, 2) + "\n");
    console.log(`written to ${out}`);
  } finally {
    server?.kill();
    await db.$disconnect();
    await pgServer.stop();
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
