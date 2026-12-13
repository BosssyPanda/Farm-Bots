import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test, expect, type Browser } from "@playwright/test";
import { slugFromPath } from "./lib/smoke";
import { CPU_SLOWDOWN, collectVitals, installVitals, throttleCpu, type VitalsResult } from "./lib/vitals";
import { ROUTES } from "./routes";

/**
 * Load metrics per app route (kind "app" in routes.ts), by the method of the founder's
 * 2026-12-07 ruling (e2e/qa/lib/vitals.ts: web-vitals 6.2.3 for LCP, INP and CLS, TBT from
 * long tasks, 4x CPU slowdown), against the budgets of the 2026-12-12 proof gate:
 * LCP < 2,500 ms, INP < 200 ms, CLS < 0.1, TBT < 200 ms. Lighthouse CI (`npm run perf:budget`)
 * checks LCP, CLS, TBT and script size on top; INP needs real input, so only this spec checks it.
 * Per route: a fresh 1440x900 context; the page idles 2 s after `load`; two Tab presses 500 ms
 * apart (keyboard interactions that move focus and never navigate); 1 s of quiet; the read-out.
 * The results go to proof/M2/play/qa/work/vitals/<slug>.json (local) and the report.
 * REPORTED_ONLY routes are measured and written the same way but held to no budget.
 * Numbers count only at memory pressure level 1 in an announced quiet window; otherwise they are
 * provisional (docs/lanes.md). Runs in the w1440 project only (playwright.config.ts).
 * Run after `next build`, under the heavy-job lock:
 *   lockf -k -t 1800 ~/Developer/.farm-bots-heavy.lock npx playwright test e2e/qa/vitals.pw.ts
 */

const VIEWPORT = { width: 1440, height: 900 };
const IDLE_MS = 2_000;
const KEY_PRESSES = 2;
const BETWEEN_KEYS_MS = 500;
const AFTER_INPUT_MS = 1_000;
const BUDGET = { lcpMs: 2_500, inpMs: 200, cls: 0.1, tbtMs: 200 } as const;
const OUT_DIR = path.join(process.cwd(), "proof", "M2", "play", "qa", "work", "vitals");
/**
 * Measured, written, never enforced: the private island page's placeholder scene (app/dev/island), so its
 * blocking time is known while every real island route shows coming soon.
 */
const REPORTED_ONLY: readonly string[] = ["/dev/island/home-farm"];

/** Fails softly when web-vitals reported no value, or when the value is at or over its budget. */
function expectUnder(value: number | null, budget: number, label: string): void {
  expect.soft(value, `${label}: web-vitals reported no value`).not.toBeNull();
  if (value !== null) expect.soft(value, `${label} must stay under ${budget}`).toBeLessThan(budget);
}

/** One route's read-out, written to OUT_DIR and attached to the report; `enforced` is recorded with it. */
async function measure(browser: Browser, baseURL: string | undefined, route: string, enforced: boolean): Promise<VitalsResult> {
  if (!baseURL) throw new Error("playwright.config.ts sets no baseURL");
  const context = await browser.newContext({ baseURL, viewport: VIEWPORT });
  try {
    await installVitals(context);
    const page = await context.newPage();
    await throttleCpu(page);
    const response = await page.goto(route, { waitUntil: "load" });
    expect(response?.status() ?? null, `HTTP status of ${route}`).toBe(200);
    await page.waitForTimeout(IDLE_MS);
    for (let press = 0; press < KEY_PRESSES; press += 1) {
      await page.keyboard.press("Tab");
      await page.waitForTimeout(BETWEEN_KEYS_MS);
    }
    await page.waitForTimeout(AFTER_INPUT_MS);
    const vitals: VitalsResult = await collectVitals(page);
    const body = JSON.stringify({ route, enforced, budget: BUDGET, ...vitals }, null, 2);
    mkdirSync(OUT_DIR, { recursive: true });
    writeFileSync(path.join(OUT_DIR, `${slugFromPath(route)}.json`), `${body}\n`);
    await test.info().attach(`vitals-${slugFromPath(route)}.json`, { body, contentType: "application/json" });
    expect(vitals.cpuSlowdown).toBe(CPU_SLOWDOWN);
    return vitals;
  } finally {
    await context.close();
  }
}

for (const route of ROUTES.filter((candidate) => candidate.kind === "app")) {
  test(`vitals ${route.path}`, async ({ browser, baseURL }) => {
    const vitals = await measure(browser, baseURL, route.path, true);
    expectUnder(vitals.lcpMs, BUDGET.lcpMs, "LCP (ms)");
    expectUnder(vitals.inpMs, BUDGET.inpMs, "INP (ms)");
    expectUnder(vitals.cls, BUDGET.cls, "CLS");
    expectUnder(vitals.tbtMs, BUDGET.tbtMs, "TBT (ms)");
  });
}

for (const route of REPORTED_ONLY) {
  test(`vitals ${route} (reported only)`, async ({ browser, baseURL }) => {
    await measure(browser, baseURL, route, false);
  });
}
