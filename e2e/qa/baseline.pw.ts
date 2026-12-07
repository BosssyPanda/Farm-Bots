import { test, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { makeDeterministic } from "./lib/determinism";
import { diffPngs, type DiffResult } from "./lib/imageDiff";
import { sampleMachine, type MachineSnapshot } from "./lib/machine";

/**
 * M2.1 baseline of true v1 (three 0.184.0), captured before any runtime change.
 * Writes proof/M2/baseline/: screens/*.jpg and baseline.json (committed) plus
 * work/*.png (raw pairs, gitignored, reused by the three-bump diff).
 *
 * Run after `next build`, under the heavy-job lock:
 *   FB_QUIET_WINDOW=1 npx playwright test e2e/qa/baseline.pw.ts
 * FB_QUIET_WINDOW=1 only when the other lanes were told; perf numbers taken
 * outside a quiet window or above pressure level 1 are marked provisional.
 */

const OUT = path.join(process.cwd(), "proof", "M2", "baseline");
const WORK = path.join(OUT, "work");
const SCREENS = path.join(OUT, "screens");
const VIEWPORTS = [
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
] as const;
const SETTLE_MS = 4_000;
const QUIET = process.env.FB_QUIET_WINDOW === "1";

const CWV_INIT_SCRIPT = `(() => {
  const store = { lcp: 0, fcp: 0, shiftSum: 0, longTasks: [], events: [] };
  window.__fbCwv = store;
  const observe = (type, onEntry, extra) => {
    try {
      new PerformanceObserver((list) => list.getEntries().forEach(onEntry))
        .observe(Object.assign({ type, buffered: true }, extra || {}));
    } catch (error) { /* entry type not supported */ }
  };
  observe("largest-contentful-paint", (e) => { store.lcp = e.startTime; });
  observe("paint", (e) => { if (e.name === "first-contentful-paint") store.fcp = e.startTime; });
  observe("layout-shift", (e) => { if (!e.hadRecentInput) store.shiftSum += e.value; });
  observe("longtask", (e) => { store.longTasks.push([e.startTime, e.duration]); });
  observe("event", (e) => { if (e.interactionId) store.events.push([e.interactionId, e.duration]); }, { durationThreshold: 16 });
})();`;

interface ViewportResult {
  width: number;
  height: number;
  noise: Omit<DiffResult, "diffPngBase64">;
  consoleErrors: string[];
}

interface Baseline {
  capturedAt: string;
  base: string;
  three: string;
  machineStart: MachineSnapshot;
  machineEnd?: MachineSnapshot;
  viewports: ViewportResult[];
  thirdPartyOrigins: string[];
  cwv?: {
    method: string;
    fcpMs: number;
    lcpMs: number;
    layoutShiftSum: number;
    tbtMs: number;
    inpMs: number;
    interactions: number;
    provisional: boolean;
  };
  frameTime?: {
    viewport: string;
    samples: number;
    p50Ms: number;
    p95Ms: number;
    maxMs: number;
    provisional: boolean;
  };
  axe?: {
    critical: number;
    serious: number;
    moderate: number;
    minor: number;
    rules: string[];
    /** Rules axe passed outright. */
    passes: number;
    /** Rules axe could not decide (e.g. text contrast over the WebGL canvas): need a human check. */
    incomplete: string[];
  };
  /** Partial re-runs (one test picked with -g): which sections they replaced, and when. */
  reruns?: { at: string; sections: string[]; machine: MachineSnapshot }[];
}

const git = (args: string[]): string => execFileSync("git", args, { encoding: "utf8" }).trim();
const threeVersion = (): string =>
  (JSON.parse(readFileSync(path.join(process.cwd(), "node_modules/three/package.json"), "utf8")) as { version: string })
    .version;

const baseline: Baseline = {
  capturedAt: new Date().toISOString(),
  base: git(["rev-parse", "--short", "HEAD"]),
  three: threeVersion(),
  machineStart: sampleMachine(QUIET),
  viewports: [],
  thirdPartyOrigins: [],
};
const thirdParty = new Set<string>();

interface Opened {
  context: BrowserContext;
  page: Page;
  errors: string[];
}

async function openV1(
  browser: Browser,
  baseURL: string,
  opts: { width: number; height: number; deterministic: boolean; dpr?: number; cpuThrottle?: number; cwv?: boolean },
): Promise<Opened> {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: opts.width, height: opts.height },
    deviceScaleFactor: opts.dpr ?? 1,
    reducedMotion: opts.deterministic ? "reduce" : "no-preference",
  });
  if (opts.deterministic) await makeDeterministic(context);
  if (opts.cwv) await context.addInitScript(CWV_INIT_SCRIPT);
  const page = await context.newPage();
  if (opts.cpuThrottle) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: opts.cpuThrottle });
  }
  const errors: string[] = [];
  const ownHost = new URL(baseURL).host;
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith("http") && url.host !== ownHost) thirdParty.add(url.origin);
  });
  await page.goto("/", { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
  await page.locator("canvas").first().waitFor({ state: "visible", timeout: 30_000 });
  await page.locator(".monaco-editor").first().waitFor({ state: "visible", timeout: 30_000 });
  await page.waitForTimeout(SETTLE_MS);
  return { context, page, errors };
}

const percentile = (sorted: number[], p: number): number =>
  sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
const round1 = (n: number): number => Math.round(n * 10) / 10;

test.describe.configure({ mode: "serial" });

test.beforeAll(() => {
  mkdirSync(WORK, { recursive: true });
  mkdirSync(SCREENS, { recursive: true });
});

test.afterAll(() => {
  const file = path.join(OUT, "baseline.json");
  baseline.machineEnd = sampleMachine(QUIET);
  baseline.thirdPartyOrigins = [...thirdParty].sort();
  const sections = [
    baseline.viewports.length > 0 ? "viewports" : null,
    baseline.cwv ? "cwv" : null,
    baseline.frameTime ? "frameTime" : null,
    baseline.axe ? "axe" : null,
  ].filter((s): s is string => s !== null);
  let out: Baseline = baseline;
  if (sections.length < 4 && existsSync(file)) {
    // A partial re-run replaces only the sections it measured and logs itself;
    // every other section keeps the capture time and machine state it was measured under.
    const previous = JSON.parse(readFileSync(file, "utf8")) as Baseline;
    out = {
      ...previous,
      viewports: baseline.viewports.length > 0 ? baseline.viewports : previous.viewports,
      cwv: baseline.cwv ?? previous.cwv,
      frameTime: baseline.frameTime ?? previous.frameTime,
      axe: baseline.axe ?? previous.axe,
      thirdPartyOrigins: [...new Set([...previous.thirdPartyOrigins, ...baseline.thirdPartyOrigins])].sort(),
      reruns: [...(previous.reruns ?? []), { at: baseline.capturedAt, sections, machine: baseline.machineStart }],
    };
  }
  writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
});

test("screens at 1024/1440/1920 px, captured twice for the noise floor", async ({ browser, baseURL }) => {
  test.setTimeout(420_000);
  const diffContext = await browser.newContext();
  const diffPage = await diffContext.newPage();
  for (const vp of VIEWPORTS) {
    const shots: Buffer[] = [];
    const errors: string[] = [];
    for (const run of [1, 2]) {
      const opened = await openV1(browser, baseURL!, { ...vp, deterministic: true });
      const png = await opened.page.screenshot({ type: "png", animations: "disabled", caret: "hide" });
      writeFileSync(path.join(WORK, `v1-${vp.width}-run${run}.png`), png);
      if (run === 1) {
        await opened.page.screenshot({
          path: path.join(SCREENS, `v1-${vp.width}.jpg`),
          type: "jpeg",
          quality: 80,
          animations: "disabled",
          caret: "hide",
        });
      }
      shots.push(png);
      errors.push(...opened.errors);
      await opened.context.close();
    }
    const noise = await diffPngs(diffPage, shots[0], shots[1], { withImage: true });
    if (noise.diffPngBase64) {
      writeFileSync(path.join(WORK, `v1-${vp.width}-noise.png`), Buffer.from(noise.diffPngBase64, "base64"));
    }
    const { diffPngBase64: _image, ...noiseNumbers } = noise;
    void _image;

    // As players see it: real time, full motion, unseeded scenery.
    const live = await openV1(browser, baseURL!, { ...vp, deterministic: false });
    await live.page.screenshot({
      path: path.join(SCREENS, `v1-${vp.width}-motion.jpg`),
      type: "jpeg",
      quality: 80,
      caret: "hide",
    });
    errors.push(...live.errors);
    await live.context.close();

    baseline.viewports.push({ ...vp, noise: noiseNumbers, consoleErrors: [...new Set(errors)] });
  }
  await diffContext.close();
  expect(baseline.viewports).toHaveLength(VIEWPORTS.length);
});

test("accessibility scan of v1 at 1440 px (axe)", async ({ browser, baseURL }) => {
  const opened = await openV1(browser, baseURL!, { width: 1440, height: 900, deterministic: false });
  const report = await new AxeBuilder({ page: opened.page }).analyze();
  const count = (impact: string): number => report.violations.filter((v) => v.impact === impact).length;
  baseline.axe = {
    critical: count("critical"),
    serious: count("serious"),
    moderate: count("moderate"),
    minor: count("minor"),
    rules: report.violations.map((v) => `${v.impact ?? "unknown"}: ${v.id} (${v.nodes.length})`),
    passes: report.passes.length,
    incomplete: report.incomplete.map((v) => `${v.impact ?? "unknown"}: ${v.id} (${v.nodes.length})`),
  };
  await opened.context.close();
});

test("load metrics at 1440 px with 4x CPU throttling (raw PerformanceObserver)", async ({ browser, baseURL }) => {
  const opened = await openV1(browser, baseURL!, {
    width: 1440,
    height: 900,
    deterministic: false,
    cpuThrottle: 4,
    cwv: true,
  });
  const editor = opened.page.locator(".monaco-editor .view-lines").first();
  await editor.click();
  await opened.page.keyboard.press("End");
  await opened.page.waitForTimeout(1_000);
  const raw = await opened.page.evaluate(() => {
    const w = window as unknown as {
      __fbCwv: { lcp: number; fcp: number; shiftSum: number; longTasks: [number, number][]; events: [number, number][] };
    };
    return w.__fbCwv;
  });
  const tbt = raw.longTasks
    .filter(([start]) => start >= raw.fcp)
    .reduce((sum, [, duration]) => sum + Math.max(0, duration - 50), 0);
  const perInteraction = new Map<number, number>();
  for (const [id, duration] of raw.events) perInteraction.set(id, Math.max(perInteraction.get(id) ?? 0, duration));
  const provisional = !QUIET || baseline.machineStart.pressureLevel !== 1;
  baseline.cwv = {
    method:
      "Raw PerformanceObserver (LCP, FCP, layout-shift sum, long-task TBT from FCP, worst event duration), " +
      "Chrome headless, CDP 4x CPU throttling, 1440x900 @1x, one load plus 2 scripted interactions",
    fcpMs: round1(raw.fcp),
    lcpMs: round1(raw.lcp),
    layoutShiftSum: Math.round(raw.shiftSum * 1000) / 1000,
    tbtMs: round1(tbt),
    inpMs: round1(Math.max(0, ...perInteraction.values())),
    interactions: perInteraction.size,
    provisional,
  };
  await opened.context.close();
});

test("frame time at 1440x900 @2x (v1 render loop, 5 s)", async ({ browser, baseURL }) => {
  const opened = await openV1(browser, baseURL!, { width: 1440, height: 900, deterministic: false, dpr: 2 });
  const deltas = await opened.page.evaluate(
    (durationMs) =>
      new Promise<number[]>((resolve) => {
        const samples: number[] = [];
        let last = 0;
        let start = 0;
        const step = (t: number): void => {
          if (start === 0) {
            start = t;
            last = t;
          } else {
            samples.push(t - last);
            last = t;
          }
          if (t - start < durationMs) requestAnimationFrame(step);
          else resolve(samples);
        };
        requestAnimationFrame(step);
      }),
    5_000,
  );
  const sorted = [...deltas].sort((a, b) => a - b);
  baseline.frameTime = {
    viewport: "1440x900 @2x",
    samples: sorted.length,
    p50Ms: round1(percentile(sorted, 50)),
    p95Ms: round1(percentile(sorted, 95)),
    maxMs: round1(sorted[sorted.length - 1] ?? 0),
    provisional: !QUIET || baseline.machineStart.pressureLevel !== 1,
  };
  await opened.context.close();
});
