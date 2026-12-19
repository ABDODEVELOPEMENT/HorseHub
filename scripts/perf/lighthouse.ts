/**
 * Lighthouse scores of a running production server, saved as a small summary.
 *
 *   npm run start -- --port 3100
 *   npm run perf:lighthouse -- --label after        # mobile preset, Lighthouse 12 (fetched by npx)
 *
 * The view-counter endpoint is blocked so a run never changes listing statistics.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const base = arg("base", "http://localhost:3100");
const label = arg("label", "run");

type Audit = { numericValue?: number };
type Report = { categories: Record<string, { score: number | null }>; audits: Record<string, Audit & { score: number | null; title: string }> };

const RUNS = 3;
const bin = process.env.LIGHTHOUSE_BIN; // a local install, to skip npx
const file = path.join(os.tmpdir(), `lh-${process.pid}.json`);

/** One report, or null when Lighthouse could not record the page. */
function measure(url: string, attempt = 1): Report | null {
  rmSync(file, { force: true });
  const args = [url, "--quiet", "--output=json", `--output-path=${file}`, "--chrome-flags=--headless=new", "--blocked-url-patterns=*/view"];
  try {
    if (bin) execFileSync(process.execPath, [bin, ...args], { stdio: "ignore" });
    else execFileSync("npx", ["--yes", "lighthouse@12", ...args], { stdio: "ignore", shell: process.platform === "win32" });
  } catch {
    // On Windows, Chrome can hold its temp profile open after a finished run; the report is complete then.
  }
  const report = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Report & { runtimeError?: unknown }) : null;
  if (report && !report.runtimeError) return report;
  return attempt < 4 ? measure(url, attempt + 1) : null; // Chrome sometimes fails to record a trace
}

async function main() {
  const listing = /href="(\/horses\/[a-z0-9-]+)"/.exec(await (await fetch(`${base}/horses-for-sale`)).text())?.[1];
  const pages = ["/", "/horses-for-sale", ...(listing ? [listing] : []), "/login"];
  const results: Record<string, unknown> = {};
  for (const page of pages) {
    // Scores of one page differ a lot between runs, so keep the middle one. The run before them
    // is not counted: it lets the server resize the images and fill its caches.
    measure(base + page);
    const reports = Array.from({ length: RUNS }, () => measure(base + page)).filter((r) => r !== null);
    if (reports.length === 0) throw new Error(`Lighthouse failed on ${page} every time`);
    reports.sort((x, y) => (x.categories.performance.score ?? 0) - (y.categories.performance.score ?? 0));
    const r = reports[Math.floor(reports.length / 2)];
    const score = (c: string) => Math.round((r.categories[c]?.score ?? 0) * 100);
    const ms = (a: string) => Math.round(r.audits[a]?.numericValue ?? 0);
    results[page === listing ? "/horses/[slug]" : page] = {
      performance: score("performance"), accessibility: score("accessibility"), bestPractices: score("best-practices"), seo: score("seo"),
      performanceRuns: reports.map((x) => Math.round((x.categories.performance.score ?? 0) * 100)).join("/"),
      fcpMs: ms("first-contentful-paint"), lcpMs: ms("largest-contentful-paint"), tbtMs: ms("total-blocking-time"),
      cls: Math.round((r.audits["cumulative-layout-shift"]?.numericValue ?? 0) * 1000) / 1000,
      kb: Math.round((r.audits["total-byte-weight"]?.numericValue ?? 0) / 1024),
      failing: Object.entries(r.audits).filter(([k, x]) => x.score === 0 && !/insight|unused|legacy|render-blocking|bf-cache/.test(k)).map(([k]) => k).join(", "),
    };
    console.log(page, JSON.stringify(results[page === listing ? "/horses/[slug]" : page]));
  }
  rmSync(file, { force: true });
  console.table(results);
  mkdirSync("docs/performance", { recursive: true });
  writeFileSync(`docs/performance/lighthouse-${label}.json`, JSON.stringify({ label, preset: "mobile, simulated throttling", runs: RUNS, results }, null, 2) + "\n");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
