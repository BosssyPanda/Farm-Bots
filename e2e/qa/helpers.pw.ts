import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { runAxe, type AxeSummary } from "./lib/axe";
import { openV1, SETTLE_MS } from "./lib/v1Page";
import { CPU_SLOWDOWN, WEB_VITALS_VERSION, collectVitals, installVitals, throttleCpu } from "./lib/vitals";

/**
 * Smoke test of the shared helpers in a real browser, on v1 at 1440x900, the
 * page and size the M2.1 baseline measured:
 * - runAxe reproduces baseline.json's axe section (same page, axe 4.14.1);
 * - installVitals / throttleCpu / collectVitals deliver every metric of the ruled
 *   method (web-vitals 6.2.3, TBT, 4x CPU slowdown) after two interactions.
 * Load numbers from this run are provisional (docs/lanes.md): it checks that
 * each metric arrives, not its size. Run after `next build`, under the heavy-job lock:
 *   lockf -k -t 1800 /Users/ps/Developer/.farm-bots-heavy.lock npx playwright test e2e/qa/helpers.pw.ts
 */

const VIEWPORT = { width: 1440, height: 900 };
const BASELINE_JSON = path.join(process.cwd(), "proof", "M2", "baseline", "baseline.json");
const AFTER_INPUT_MS = 1_000;

const baselineAxe = (): AxeSummary => (JSON.parse(readFileSync(BASELINE_JSON, "utf8")) as { axe: AxeSummary }).axe;

test("runAxe on v1 at 1440 px reproduces the baseline's axe section", async ({ browser, baseURL }) => {
  if (!baseURL) throw new Error("playwright.config.ts sets no baseURL");
  const opened = await openV1(browser, baseURL, { ...VIEWPORT, deterministic: false });
  const summary = await runAxe(opened.page);
  const withoutCanvas = await runAxe(opened.page, { exclude: ["canvas"] });
  await opened.context.close();
  await test.info().attach("axe-summary.json", {
    body: JSON.stringify({ summary, withoutCanvas }, null, 2),
    contentType: "application/json",
  });

  expect(Object.keys(summary).sort()).toEqual(Object.keys(baselineAxe()).sort());
  expect(summary.passes).toBeGreaterThan(0);
  expect(withoutCanvas.passes).toBeGreaterThan(0);
  expect.soft(summary, "differs from baseline.json's axe section: has v1 changed?").toEqual(baselineAxe());
});

test("collectVitals returns every metric of the ruled method on v1 at 1440 px", async ({ browser, baseURL }) => {
  if (!baseURL) throw new Error("playwright.config.ts sets no baseURL");
  const context = await browser.newContext({ baseURL, viewport: VIEWPORT });
  await installVitals(context);
  const page = await context.newPage();
  await throttleCpu(page);
  await page.goto("/", { waitUntil: "load" });
  await page.locator("canvas").first().waitFor({ state: "visible", timeout: 30_000 });
  const editor = page.locator(".monaco-editor .view-lines").first();
  await editor.waitFor({ state: "visible", timeout: 30_000 });
  await page.waitForTimeout(SETTLE_MS);
  await editor.click();
  await page.keyboard.press("End");
  await page.waitForTimeout(AFTER_INPUT_MS);
  const vitals = await collectVitals(page);
  await context.close();
  await test.info().attach("vitals.json", { body: JSON.stringify(vitals, null, 2), contentType: "application/json" });

  expect(vitals.method).toContain(`web-vitals ${WEB_VITALS_VERSION}`);
  expect(vitals.cpuSlowdown).toBe(CPU_SLOWDOWN);
  expect(vitals.fcpMs).toBeGreaterThan(0);
  expect(vitals.lcpMs).toBeGreaterThan(0);
  expect(vitals.cls).not.toBeNull();
  expect(vitals.inpMs, "two interactions happened, so web-vitals must report INP").toBeGreaterThan(0);
  expect(vitals.tbtMs).not.toBeNull();
});
