import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";
import { slugFromPath } from "./lib/smoke";
import { ROUTES } from "./routes";

/**
 * JavaScript transfer per app route (kind "app" in routes.ts), by the founder's 2026-12-13 rulings
 * ("Two limits" and "When you reach for the code"), in a real browser, because Lighthouse cannot
 * split the first load from the loads that follow it (lighthouserc.json caps only the total).
 * Per route: a fresh 1440x900 context; `load`; the network quiet for 2 s; 3 s more (lazy chunks load
 * when the browser is idle); then every script response from Resource Timing.
 *   first load = scripts finished by the `load` event; later = everything after it.
 *   The editor (URL contains /monaco/vs/) and the SQL engine (URL contains sql-wasm) count in their
 *   own buckets, never in first load or later.
 * Limits: first load 150,000 B on /title and 300,000 B elsewhere; later 400,000 B. The editor's own
 * limit (1,200,000 B) is checked from the build by scripts/budget.mjs, because no route loads it
 * before an interaction.
 * Sizes are transfer bytes (`transferSize`, or `encodedBodySize` when a cache answers with 0).
 * `next start` serves gzip, so these are gzipped sizes; a response header overhead of a few hundred
 * bytes per file is included in `transferSize` and is part of the figure.
 * Each route's read-out goes to proof/M2/play/qa/work/scripts/<slug>.json and the report.
 * Runs in the w1440 project only (playwright.config.ts). Run after `next build`, under the lock:
 *   lockf -k -t 1800 ~/Developer/.farm-bots-heavy.lock npx playwright test e2e/qa/scripts.pw.ts
 */

const VIEWPORT = { width: 1440, height: 900 };
const QUIET_MS = 2_000;
const LAZY_MS = 3_000;
const QUIET_TIMEOUT_MS = 30_000;
const KB = 1000;
const LIMITS = {
  firstLoadBytes: { "/title": 150 * KB, default: 300 * KB },
  laterBytes: 400 * KB,
} as const;
const EDITOR_MARK = "/monaco/vs/";
const SQL_MARK = "sql-wasm";
const OUT_DIR = path.join(process.cwd(), "proof", "M2", "play", "qa", "work", "scripts");

interface ScriptEntry {
  url: string;
  bytes: number;
  bucket: "first" | "later" | "editor" | "sql";
}

interface ScriptsResult {
  route: string;
  limits: { firstLoadBytes: number; laterBytes: number };
  firstLoadBytes: number;
  laterBytes: number;
  editorBytes: number;
  sqlBytes: number;
  loadEventMs: number;
  scripts: ScriptEntry[];
}

/** Read inside the page: raw script entries and the load event time. */
async function readScripts(page: Page): Promise<{ loadEventMs: number; entries: { url: string; bytes: number; endMs: number }[] }> {
  return page.evaluate(() => {
    const [nav] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const entries = (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
      .filter((entry) => entry.initiatorType === "script" && new URL(entry.name).pathname.endsWith(".js"))
      .map((entry) => ({
        url: entry.name,
        bytes: entry.transferSize > 0 ? entry.transferSize : entry.encodedBodySize,
        endMs: entry.responseEnd,
      }));
    return { loadEventMs: nav.loadEventStart, entries };
  });
}

function bucketOf(url: string, endMs: number, loadEventMs: number): ScriptEntry["bucket"] {
  if (url.includes(EDITOR_MARK)) return "editor";
  if (url.includes(SQL_MARK)) return "sql";
  return endMs <= loadEventMs ? "first" : "later";
}

const total = (scripts: readonly ScriptEntry[], bucket: ScriptEntry["bucket"]): number =>
  scripts.filter((s) => s.bucket === bucket).reduce((sum, s) => sum + s.bytes, 0);

for (const route of ROUTES.filter((candidate) => candidate.kind === "app")) {
  test(`scripts ${route.path}`, async ({ browser, baseURL }) => {
    if (!baseURL) throw new Error("playwright.config.ts sets no baseURL");
    const context = await browser.newContext({ baseURL, viewport: VIEWPORT });
    try {
      const page = await context.newPage();
      const response = await page.goto(route.path, { waitUntil: "load" });
      expect(response?.status() ?? null, `HTTP status of ${route.path}`).toBe(200);
      await page.waitForLoadState("networkidle", { timeout: QUIET_TIMEOUT_MS });
      await page.waitForTimeout(QUIET_MS);
      await page.waitForTimeout(LAZY_MS);
      const raw = await readScripts(page);
      const scripts: ScriptEntry[] = raw.entries
        .map((e) => ({ url: e.url, bytes: e.bytes, bucket: bucketOf(e.url, e.endMs, raw.loadEventMs) }))
        .sort((a, b) => b.bytes - a.bytes);
      const limits = {
        firstLoadBytes: route.path === "/title" ? LIMITS.firstLoadBytes["/title"] : LIMITS.firstLoadBytes.default,
        laterBytes: LIMITS.laterBytes,
      };
      const result: ScriptsResult = {
        route: route.path,
        limits,
        firstLoadBytes: total(scripts, "first"),
        laterBytes: total(scripts, "later"),
        editorBytes: total(scripts, "editor"),
        sqlBytes: total(scripts, "sql"),
        loadEventMs: Math.round(raw.loadEventMs),
        scripts,
      };
      const body = JSON.stringify(result, null, 2);
      mkdirSync(OUT_DIR, { recursive: true });
      writeFileSync(path.join(OUT_DIR, `${slugFromPath(route.path)}.json`), `${body}\n`);
      await test.info().attach(`scripts-${slugFromPath(route.path)}.json`, { body, contentType: "application/json" });
      expect(scripts.length, `script responses seen on ${route.path}`).toBeGreaterThan(0);
      expect.soft(result.firstLoadBytes, `first-load JS on ${route.path}`).toBeLessThanOrEqual(limits.firstLoadBytes);
      expect.soft(result.laterBytes, `later-loaded JS on ${route.path}`).toBeLessThanOrEqual(limits.laterBytes);
    } finally {
      await context.close();
    }
  });
}
