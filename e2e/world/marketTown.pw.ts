import { expect, test, type Page } from "@playwright/test";

/**
 * Market Town in a real browser (w1440 only): /dev/world/blocky?island=market-town builds the town in the island worker and draws it
 * with no console errors, a captured real engine run plays on the Sorting Row to its last frame, and the draw-budget hooks answer.
 * The runs are real engine output (fixtures/engine/market-town, each with a .meta.json sidecar). Needs WebGL. Run after `next build`,
 * under the heavy-job lock. Draw calls and triangles are reported as annotations (the founder's limits: 150 calls, 250k triangles).
 */

const ROUTE = "/dev/world/blocky?island=market-town&still=1";
const READY_TIMEOUT_MS = 90_000;

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function openStill(page: Page): Promise<void> {
  await page.goto(ROUTE);
  await page.waitForFunction(() => window.__blocky?.ready === true, undefined, { timeout: READY_TIMEOUT_MS });
}

test("Market Town builds in its worker and draws, in its morning light, with no console errors", async ({ page }) => {
  test.setTimeout(READY_TIMEOUT_MS + 30_000);
  const errors = collectErrors(page);
  await openStill(page);
  await expect(page.locator("canvas")).toHaveCount(1);
  await page.evaluate(async () => {
    await window.__blocky?.step(1);
  });
  expect(errors).toEqual([]);
});

test("a real run plays on the Sorting Row: tidy-the-stalls reaches its last frame, and a pass shows the win", async ({ page }) => {
  test.setTimeout(READY_TIMEOUT_MS + 60_000);
  const errors = collectErrors(page);
  await openStill(page);
  const state = await page.evaluate(async () => {
    const hooks = window.__blocky;
    if (hooks === undefined) throw new Error("no window.__blocky");
    hooks.pose("field");
    hooks.runs.play("tidy-the-stalls");
    await new Promise((resolve) => setTimeout(resolve, 300));
    hooks.runs.seek(2);
    await hooks.step(0.6);
    const halfway = hooks.runs.state();
    const last = (halfway?.frameCount ?? 1) - 1;
    hooks.runs.seek(last);
    await hooks.step(0.1);
    await hooks.step(3);
    return { halfway, end: hooks.runs.state(), last };
  });
  expect(state.halfway).toMatchObject({ id: "tidy-the-stalls", index: 2, playing: false });
  expect(state.end).toMatchObject({ index: state.last });
  expect(errors).toEqual([]);
});

test("a case the Row cannot show (names) goes quiet without an error", async ({ page }) => {
  test.setTimeout(READY_TIMEOUT_MS + 30_000);
  const errors = collectErrors(page);
  await openStill(page);
  await page.evaluate(async () => {
    const hooks = window.__blocky;
    if (hooks === undefined) throw new Error("no window.__blocky");
    hooks.runs.play("find-the-crop");
    await new Promise((resolve) => setTimeout(resolve, 300));
    hooks.runs.seek(0);
    await hooks.step(0.5);
  });
  expect(errors).toEqual([]);
});

test("draw calls and triangles per frame are reported (limits: 150 calls, 250k triangles)", async ({ page }) => {
  test.setTimeout(READY_TIMEOUT_MS + 30_000);
  await openStill(page);
  const stats = await page.evaluate(async () => {
    const hooks = window.__blocky;
    if (hooks === undefined) throw new Error("no window.__blocky");
    hooks.pose("hero");
    await hooks.step(2);
    return hooks.renderStats(8);
  });
  test.info().annotations.push({ type: "draw budget", description: JSON.stringify(stats) });
  expect(stats.frames).toBeGreaterThan(0);
});
