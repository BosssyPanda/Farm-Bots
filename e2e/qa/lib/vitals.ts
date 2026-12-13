import { readFileSync } from "node:fs";
import path from "node:path";
import type { BrowserContext, CDPSession, Page } from "@playwright/test";

/**
 * Load metrics, the method the founder ruled on 2026-12-07 (docs/lanes.md
 * "Machine rules"): LCP, INP and CLS from web-vitals 6.2.3, TBT as the summed
 * long-task time beyond 50 ms per task, in headless Chrome with a 4x CPU
 * slowdown (CDP Emulation.setCPUThrottlingRate). Lighthouse is not used.
 * This replaces the raw-PerformanceObserver method of baseline.pw.ts for every
 * later measurement.
 *
 * Usage, before the page loads:
 *   await installVitals(context);          // web-vitals IIFE from node_modules, no network
 *   const page = await context.newPage();
 *   await throttleCpu(page);               // 4x
 *   await page.goto(url); ...interactions...
 *   const vitals = await collectVitals(page);  // last: the page counts as hidden afterwards
 * Numbers count only at memory pressure level 1 in an announced quiet window;
 * otherwise record them as provisional (docs/lanes.md).
 */

export const WEB_VITALS_VERSION = "6.2.3";
export const CPU_SLOWDOWN = 4;
export const LONG_TASK_THRESHOLD_MS = 50;
const STORE_KEY = "__fbQaVitals";
const WEB_VITALS_DIR = path.join(process.cwd(), "node_modules", "web-vitals");
const TIME_DECIMALS = 10;
const CLS_DECIMALS = 10_000;

export const VITALS_METHOD =
  `web-vitals ${WEB_VITALS_VERSION} (installed IIFE build, reportAllChanges) for LCP, INP, CLS and FCP; ` +
  `TBT = the sum over long tasks of the part beyond ${LONG_TASK_THRESHOLD_MS} ms, each task first clipped to ` +
  `[FCP, read-out]; headless Chrome, CDP CPU throttling ${CPU_SLOWDOWN}x; pending reports flushed at read-out ` +
  "by a stubbed visibilitychange to hidden";

export interface LongTask {
  readonly startTime: number;
  readonly duration: number;
}

export interface TbtWindow {
  readonly from?: number;
  readonly to?: number;
}

/**
 * Total blocking time: for each long task, the part beyond 50 ms, after
 * clipping the task to the window (a task that starts before FCP counts only
 * from FCP, as in the usual TBT definition).
 */
export function totalBlockingTime(tasks: readonly LongTask[], window: TbtWindow = {}): number {
  const from = window.from ?? 0;
  const to = window.to ?? Number.POSITIVE_INFINITY;
  if (!Number.isFinite(from) || Number.isNaN(to) || to < from) {
    throw new RangeError(`invalid TBT window [${from}, ${to}]`);
  }
  return tasks.reduce((total, task) => {
    if (!Number.isFinite(task.startTime) || !Number.isFinite(task.duration) || task.duration < 0) {
      throw new RangeError(`invalid long task (start ${task.startTime}, duration ${task.duration})`);
    }
    const start = Math.max(task.startTime, from);
    const end = Math.min(task.startTime + task.duration, to);
    return total + Math.max(0, end - start - LONG_TASK_THRESHOLD_MS);
  }, 0);
}

interface VitalsStore {
  lcp: number | null;
  inp: number | null;
  cls: number | null;
  fcp: number | null;
  longTasks: LongTask[];
  error: string | null;
}

export interface VitalsReadout {
  store: VitalsStore;
  /** performance.now() at read-out, before the flush. */
  windowEnd: number;
}

export interface VitalsResult {
  method: string;
  /** null when web-vitals reported no value (for INP: no interaction happened). */
  lcpMs: number | null;
  inpMs: number | null;
  cls: number | null;
  fcpMs: number | null;
  /** null without FCP, because TBT starts at FCP. */
  tbtMs: number | null;
  longTasks: number;
  windowEndMs: number;
  cpuSlowdown: number;
}

const fail = (why: string): never => {
  throw new Error(`vitals read-out: ${why}`);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function metric(store: Record<string, unknown>, key: string): number | null {
  const value = store[key];
  if (value === null) return null;
  return typeof value === "number" && Number.isFinite(value) ? value : fail(`${key} must be a finite number or null`);
}

function longTask(pair: unknown): LongTask {
  if (!Array.isArray(pair) || pair.length !== 2) return fail("each long task must be a [startTime, duration] pair");
  const [startTime, duration]: unknown[] = pair;
  return typeof startTime === "number" && typeof duration === "number"
    ? { startTime, duration }
    : fail("each long task must be a [startTime, duration] pair of numbers");
}

function longTasks(value: unknown): LongTask[] {
  return Array.isArray(value) ? value.map(longTask) : fail("longTasks must be a list");
}

/** Narrows what the page returned; throws on any unexpected shape. */
export function parseVitalsReadout(raw: unknown): VitalsReadout {
  if (!isRecord(raw)) return fail("not an object");
  const { store, windowEnd } = raw;
  if (!isRecord(store)) return fail("no store on the page (call installVitals before the page loads)");
  if (typeof windowEnd !== "number" || !Number.isFinite(windowEnd)) return fail("windowEnd must be a finite number");
  const error = store.error;
  if (error !== null && typeof error !== "string") return fail("error must be a string or null");
  return {
    store: {
      lcp: metric(store, "lcp"),
      inp: metric(store, "inp"),
      cls: metric(store, "cls"),
      fcp: metric(store, "fcp"),
      longTasks: longTasks(store.longTasks),
      error,
    },
    windowEnd,
  };
}

const round = (value: number | null, factor: number): number | null =>
  value === null ? null : Math.round(value * factor) / factor;

export function vitalsFromReadout(readout: VitalsReadout): VitalsResult {
  const { store, windowEnd } = readout;
  if (store.error !== null) throw new Error(`vitals read-out: ${store.error}`);
  const tbt = store.fcp === null ? null : totalBlockingTime(store.longTasks, { from: store.fcp, to: windowEnd });
  return {
    method: VITALS_METHOD,
    lcpMs: round(store.lcp, TIME_DECIMALS),
    inpMs: round(store.inp, TIME_DECIMALS),
    cls: round(store.cls, CLS_DECIMALS),
    fcpMs: round(store.fcp, TIME_DECIMALS),
    tbtMs: round(tbt, TIME_DECIMALS),
    longTasks: store.longTasks.length,
    windowEndMs: round(windowEnd, TIME_DECIMALS) ?? windowEnd,
    cpuSlowdown: CPU_SLOWDOWN,
  };
}

/** The init script: the web-vitals IIFE inside a closure, reporting into a window store. Main frame only. */
export function vitalsInitScript(iife: string): string {
  const source = iife.replace(/^\/\/# sourceMappingURL=.*$/m, "");
  return `(() => {
  if (window !== window.top) return;
${source}
;
  const store = { lcp: null, inp: null, cls: null, fcp: null, longTasks: [], error: null };
  Object.defineProperty(window, ${JSON.stringify(STORE_KEY)}, { value: store });
  const keep = (key) => (metric) => { store[key] = metric.value; };
  const options = { reportAllChanges: true };
  webVitals.onLCP(keep("lcp"), options);
  webVitals.onINP(keep("inp"), options);
  webVitals.onCLS(keep("cls"), options);
  webVitals.onFCP(keep("fcp"), options);
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) store.longTasks.push([entry.startTime, entry.duration]);
    }).observe({ type: "longtask", buffered: true });
  } catch (error) {
    store.error = "longtask observer unavailable: " + String(error);
  }
})();`;
}

function readWebVitalsIife(): string {
  const pkg: unknown = JSON.parse(readFileSync(path.join(WEB_VITALS_DIR, "package.json"), "utf8"));
  const version = isRecord(pkg) ? pkg.version : undefined;
  if (version !== WEB_VITALS_VERSION) {
    throw new Error(`web-vitals ${String(version)} is installed; the ruled method pins ${WEB_VITALS_VERSION}`);
  }
  return readFileSync(path.join(WEB_VITALS_DIR, "dist", "web-vitals.iife.js"), "utf8");
}

/** Adds web-vitals and the long-task observer to every page the context opens. Call before navigation. */
export async function installVitals(context: BrowserContext): Promise<void> {
  await context.addInitScript(vitalsInitScript(readWebVitalsIife()));
}

/** Applies the ruled CPU slowdown to one page through CDP. */
export async function throttleCpu(page: Page, rate: number = CPU_SLOWDOWN): Promise<CDPSession> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate });
  return cdp;
}

/**
 * Reads the metrics. It first stubs the document as hidden and fires
 * visibilitychange, which makes web-vitals report pending INP and CLS values
 * at once, so call it after the last interaction you want measured.
 */
export async function collectVitals(page: Page): Promise<VitalsResult> {
  const raw: unknown = await page.evaluate(async (key: string) => {
    const store: unknown = Reflect.get(window, key);
    const windowEnd = performance.now();
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    return { store: store ?? null, windowEnd };
  }, STORE_KEY);
  return vitalsFromReadout(parseVitalsReadout(raw));
}
