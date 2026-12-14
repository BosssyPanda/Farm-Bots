import type { Browser, BrowserContext, Page } from "@playwright/test";
import { makeDeterministic } from "./determinism";

/** Time the v1 page gets after the editor appears: scene build, quality probe, first frames. */
export const SETTLE_MS = 4_000;

/**
 * Raw PerformanceObserver store for load metrics, read back as `window.__fbCwv`:
 * `{ lcp, fcp, shiftSum, longTasks: [start, duration][], events: [interactionId, duration][] }`.
 */
export const CWV_INIT_SCRIPT = `(() => {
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

export interface OpenedV1 {
  context: BrowserContext;
  page: Page;
  /** Console errors and uncaught exceptions seen while the page was open. */
  errors: string[];
}

export interface OpenV1Options {
  width: number;
  height: number;
  /** Seeded Math.random, fixed 60 Hz frame clock and reduced motion (see determinism.ts). */
  deterministic: boolean;
  /** With `deterministic`: discard this many seeded draws first (placement-shift control). */
  rngSkip?: number;
  dpr?: number;
  /** Chrome DevTools CPU slowdown factor, e.g. 4. */
  cpuThrottle?: number;
  /** Install CWV_INIT_SCRIPT before the page loads. */
  cwv?: boolean;
  /** Called with the origin of every request to another host. */
  onThirdParty?: (origin: string) => void;
}

/** Opens the v1 page in a fresh context and waits until the scene and the editor are up. */
export async function openV1(browser: Browser, baseURL: string, opts: OpenV1Options): Promise<OpenedV1> {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: opts.width, height: opts.height },
    deviceScaleFactor: opts.dpr ?? 1,
    reducedMotion: opts.deterministic ? "reduce" : "no-preference",
  });
  if (opts.deterministic) await makeDeterministic(context, { skipDraws: opts.rngSkip });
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
    if (url.protocol.startsWith("http") && url.host !== ownHost) opts.onThirdParty?.(url.origin);
  });
  await page.goto("/classic", { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
  await page.locator("canvas").first().waitFor({ state: "visible", timeout: 30_000 });
  await page.locator(".monaco-editor").first().waitFor({ state: "visible", timeout: 30_000 });
  await page.waitForTimeout(SETTLE_MS);
  return { context, page, errors };
}
