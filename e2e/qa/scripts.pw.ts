import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { slugFromPath } from "./lib/smoke";
import { ROUTES } from "./routes";

/**
 * JavaScript transfer per app route (kind "app" in routes.ts), by the founder's 2026-12-13 rulings
 * ("Two limits" and "When you reach for the code"), in a real browser, because Lighthouse cannot
 * split the first load from the loads that follow it (lighthouserc.json caps only the total).
 * Per route: a fresh 1440x900 context; `load`; the network quiet for 2 s; 3 s more (lazy chunks load
 * when the browser is idle); then every script response from Resource Timing.
 *   first load = scripts finished by the `load` event; later = everything after it.
 *   Web workers count: every .js/.mjs resource in the page's timeline (a worker's own script has
 *   initiatorType "other") plus each worker's own timeline via worker.evaluate; a worker's loads are
 *   always "later" (a worker starts after first load; its clock starts at its own start). A URL
 *   seen twice counts once, at its larger size. The first test proves this on a routed fixture.
 *   The editor (URL contains /monaco/vs/) and the SQL engine (URL contains sql-wasm) count in their
 *   own buckets, never in first load or later.
 * Limits: first load 150,000 B on /title and 300,000 B elsewhere; later 400,000 B. The editor's own
 * limit (1,200,000 B) is checked from the build by scripts/budget.mjs, because no route loads it
 * before an interaction.
 * Sizes are transfer bytes (`transferSize`, or `encodedBodySize` when a cache answers with 0).
 * `next start` serves gzip, so these are gzipped sizes; a response header overhead of a few hundred
 * bytes per file is included in `transferSize` and is part of the figure.
 * A worker already terminated (page.workers() no longer lists it) is still counted: a context-wide
 * `requestfinished` collector adds every .js/.mjs URL the timelines lack, as "later", initiatorType
 * "network", sized by request.sizes() (body plus response headers).
 * SCRIPTS_EXTRA_ROUTES=/dev/world,/dev/island/home-farm adds dev pages that are measured and written
 * the same way but never asserted against a limit.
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
  worker: boolean;
  initiatorType: string;
}

interface RawEntry {
  url: string;
  bytes: number;
  endMs: number;
  initiatorType: string;
}

interface ScriptsResult {
  route: string;
  /** false for SCRIPTS_EXTRA_ROUTES pages: measured, never asserted. */
  enforced: boolean;
  limits: { firstLoadBytes: number; laterBytes: number };
  firstLoadBytes: number;
  laterBytes: number;
  editorBytes: number;
  sqlBytes: number;
  loadEventMs: number;
  workers: number;
  scripts: ScriptEntry[];
}

/**
 * Runs in a page or a worker: every resource whose URL path ends in .js or .mjs, whatever its
 * initiatorType (a worker's own script reports "other"). Times count from that realm's own start.
 */
function readTimeline(): { loadEventMs: number; entries: RawEntry[] } {
  const navigation = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  const entries = (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
    .filter((entry) => /\.m?js$/.test(new URL(entry.name).pathname))
    .map((entry) => ({
      url: entry.name,
      bytes: entry.transferSize > 0 ? entry.transferSize : entry.encodedBodySize,
      endMs: entry.responseEnd,
      initiatorType: entry.initiatorType,
    }));
  return { loadEventMs: navigation.length > 0 ? navigation[0].loadEventStart : 0, entries };
}

function bucketOf(url: string, later: boolean): ScriptEntry["bucket"] {
  if (url.includes(EDITOR_MARK)) return "editor";
  if (url.includes(SQL_MARK)) return "sql";
  return later ? "later" : "first";
}

/** One entry per URL across the page and its workers; the larger size wins. */
function dedupe(entries: readonly ScriptEntry[]): ScriptEntry[] {
  const byUrl = new Map<string, ScriptEntry>();
  for (const entry of entries) {
    const seen = byUrl.get(entry.url);
    if (!seen || entry.bytes > seen.bytes) byUrl.set(entry.url, entry);
  }
  return [...byUrl.values()].sort((a, b) => b.bytes - a.bytes);
}

const SCRIPT_URL = /\.m?js$/;

/**
 * Network collector for loads no timeline keeps (a terminated worker's imports): every finished
 * .js/.mjs request of the context, with its encoded body plus response headers. Start it before the page.
 */
function watchNetwork(context: BrowserContext): Promise<{ url: string; bytes: number }>[] {
  const pending: Promise<{ url: string; bytes: number }>[] = [];
  context.on("requestfinished", (request) => {
    if (!SCRIPT_URL.test(new URL(request.url()).pathname)) return;
    pending.push(
      request.sizes().then((sizes) => ({ url: request.url(), bytes: sizes.responseBodySize + sizes.responseHeadersSize })),
    );
  });
  return pending;
}

/**
 * The page's scripts, then each live worker's own timeline (all "later": a worker starts after first
 * load), then any URL only the network saw (a terminated worker's loads), as "later" worker entries.
 */
async function collectScripts(
  page: Page,
  network: readonly Promise<{ url: string; bytes: number }>[],
): Promise<{ loadEventMs: number; workers: number; scripts: ScriptEntry[] }> {
  const main = await page.evaluate(readTimeline);
  const scripts: ScriptEntry[] = main.entries.map((e) => ({
    url: e.url,
    bytes: e.bytes,
    bucket: bucketOf(e.url, e.endMs > main.loadEventMs),
    worker: false,
    initiatorType: e.initiatorType,
  }));
  const workers = page.workers();
  for (const worker of workers) {
    const own = await worker.evaluate(readTimeline);
    for (const e of own.entries) {
      scripts.push({ url: e.url, bytes: e.bytes, bucket: bucketOf(e.url, true), worker: true, initiatorType: e.initiatorType });
    }
  }
  const known = new Set(scripts.map((entry) => entry.url));
  for (const seen of await Promise.all(network)) {
    if (known.has(seen.url)) continue;
    known.add(seen.url);
    scripts.push({ url: seen.url, bytes: seen.bytes, bucket: bucketOf(seen.url, true), worker: true, initiatorType: "network" });
  }
  return { loadEventMs: main.loadEventMs, workers: workers.length, scripts: dedupe(scripts) };
}

const total = (scripts: readonly ScriptEntry[], bucket: ScriptEntry["bucket"]): number =>
  scripts.filter((s) => s.bucket === bucket).reduce((sum, s) => sum + s.bytes, 0);

const FIXTURE_ORIGIN = "http://scripts-fixture.test";
const FIXTURE_WORKER_BYTES = 10_000;
const FIXTURE_CHUNK_BYTES = 20_000;
const padded = (bytes: number, body: string): string => `${body}\n/*${"x".repeat(bytes - body.length - 5)}*/`;

test("scripts counts a closed worker's own script and what it imports, once each, in later", async ({ browser }) => {
  const context = await browser.newContext({ viewport: VIEWPORT });
  try {
    const hits: string[] = [];
    const files: Record<string, string> = {
      "/w.js": padded(FIXTURE_WORKER_BYTES, 'importScripts("/chunk.js"); postMessage("imported"); self.close();'),
      "/chunk.js": padded(FIXTURE_CHUNK_BYTES, "self.chunkLoaded = true;"),
    };
    await context.route(`${FIXTURE_ORIGIN}/**`, (route) => {
      const { pathname } = new URL(route.request().url());
      hits.push(pathname);
      const body = files[pathname];
      if (body !== undefined) return route.fulfill({ status: 200, contentType: "text/javascript", body });
      const html = '<!doctype html><title>fixture</title><script>window.w = new Worker("/w.js"); window.w.onmessage = () => { window.w.terminate(); window.done = true; };</script>';
      return route.fulfill({ status: 200, contentType: "text/html", body: html });
    });
    const network = watchNetwork(context);
    const page = await context.newPage();
    await page.goto(`${FIXTURE_ORIGIN}/`, { waitUntil: "load" });
    await page.waitForFunction(() => (window as unknown as { done?: boolean }).done === true);
    await page.waitForTimeout(QUIET_MS);
    const result = await collectScripts(page, network);
    const sizeOf = (suffix: string): number[] => result.scripts.filter((s) => s.url.endsWith(suffix)).map((s) => s.bytes);
    expect(hits, "context.route saw the worker's own request and its importScripts").toEqual(
      expect.arrayContaining(["/w.js", "/chunk.js"]),
    );
    expect(result.workers, "the worker is already gone").toBe(0);
    expect(sizeOf("/w.js"), "w.js counted once").toHaveLength(1);
    expect(sizeOf("/chunk.js"), "chunk.js counted once").toHaveLength(1);
    expect(sizeOf("/w.js")[0]).toBeGreaterThanOrEqual(FIXTURE_WORKER_BYTES);
    expect(result.scripts.find((s) => s.url.endsWith("/chunk.js"))?.initiatorType).toBe("network");
    expect(sizeOf("/chunk.js")[0]).toBeGreaterThanOrEqual(FIXTURE_CHUNK_BYTES);
    expect(result.scripts.map((s) => s.bucket)).toEqual(["later", "later"]);
    expect(total(result.scripts, "later")).toBeGreaterThanOrEqual(FIXTURE_WORKER_BYTES + FIXTURE_CHUNK_BYTES);
    await test.info().attach("scripts-worker-fixture.json", { body: JSON.stringify(result, null, 2), contentType: "application/json" });
  } finally {
    await context.close();
  }
});

const EXTRA_ROUTES = (process.env.SCRIPTS_EXTRA_ROUTES ?? "")
  .split(",")
  .map((entry) => entry.trim())
  .filter((entry) => entry.length > 0);
const MEASURED = [
  ...ROUTES.filter((candidate) => candidate.kind === "app").map((candidate) => ({ path: candidate.path, enforced: true })),
  ...EXTRA_ROUTES.map((extra) => ({ path: extra, enforced: false })),
];

for (const route of MEASURED) {
  test(`scripts ${route.path}${route.enforced ? "" : " (reported only)"}`, async ({ browser, baseURL }) => {
    if (!baseURL) throw new Error("playwright.config.ts sets no baseURL");
    const context = await browser.newContext({ baseURL, viewport: VIEWPORT });
    try {
      const network = watchNetwork(context);
      const page = await context.newPage();
      const response = await page.goto(route.path, { waitUntil: "load" });
      expect(response?.status() ?? null, `HTTP status of ${route.path}`).toBe(200);
      await page.waitForLoadState("networkidle", { timeout: QUIET_TIMEOUT_MS });
      await page.waitForTimeout(QUIET_MS);
      await page.waitForTimeout(LAZY_MS);
      const { loadEventMs, workers, scripts } = await collectScripts(page, network);
      const limits = {
        firstLoadBytes: route.path === "/title" ? LIMITS.firstLoadBytes["/title"] : LIMITS.firstLoadBytes.default,
        laterBytes: LIMITS.laterBytes,
      };
      const result: ScriptsResult = {
        route: route.path,
        enforced: route.enforced,
        limits,
        firstLoadBytes: total(scripts, "first"),
        laterBytes: total(scripts, "later"),
        editorBytes: total(scripts, "editor"),
        sqlBytes: total(scripts, "sql"),
        loadEventMs: Math.round(loadEventMs),
        workers,
        scripts,
      };
      const body = JSON.stringify(result, null, 2);
      mkdirSync(OUT_DIR, { recursive: true });
      writeFileSync(path.join(OUT_DIR, `${slugFromPath(route.path)}.json`), `${body}\n`);
      await test.info().attach(`scripts-${slugFromPath(route.path)}.json`, { body, contentType: "application/json" });
      expect(scripts.length, `script responses seen on ${route.path}`).toBeGreaterThan(0);
      if (!route.enforced) return;
      expect.soft(result.firstLoadBytes, `first-load JS on ${route.path}`).toBeLessThanOrEqual(limits.firstLoadBytes);
      expect.soft(result.laterBytes, `later-loaded JS on ${route.path}`).toBeLessThanOrEqual(limits.laterBytes);
    } finally {
      await context.close();
    }
  });
}
