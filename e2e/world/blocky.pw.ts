import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { KIT_RESERVE } from "../../components/world/dev/blockyDevHooks";
import { BLOCKY_DEV_STRINGS as S } from "../../components/world/dev/blockyDevStrings";
import { islandSceneLabel } from "../../components/world/worldStrings";

/**
 * /dev/world/blocky in a real browser (brief-world-w6 Part 2, checkpoint A): the approved block island builds
 * in the island worker and draws with no console errors, behind its DEMO RUN label. With BLOCKY_PICTURES_DIR
 * set, it also shoots the checkpoint's three pictures at the approved moments, with the kit's reserve emulated
 * (440 px open at ready, 64 px folded during the run and on results). It also checks that the stage draws the
 * block island on /dev/island/home-farm, the page [ui] takes its pictures on (/island/home-farm keeps the stand-in
 * until step 3). Needs WebGL. Runs in w1440 (not in the every-width list). Run after `next build`, under the
 * heavy-job lock.
 */

const ROUTE = "/dev/world/blocky?still=1";
const READY_TIMEOUT_MS = 90_000;
const PICTURES_TIMEOUT_MS = 120_000;
/** The reserve slides in about a second (camera.mjs eases by 1 - e^(-7 t)). */
const SETTLE_SECONDS = 1.5;
/**
 * demo.mjs: row 1 starts 3.06 s after Run and plants a tile each 0.125 s. The approved running picture has row 1
 * sprouted to column 5 with Bossy over column 5 to 6: 3.65 s. (Its results card reads 13.6 s, the demo's win.)
 */
const RUNNING_AT_SECONDS = 3.65;
/**
 * The approved passed picture: the results card is up (2.8 s after the win) and the camera sits on the win pose
 * (camera.mjs pullBackWin: it arrives 2.4 s after the win, then turns 40 degrees over 6 s): 3 s.
 */
const PASSED_AFTER_WIN_SECONDS = 3;
/** The stage's opening glide-in (camera.mjs glideIn) is over by then. */
const GLIDE_SETTLE_MS = 5_000;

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

test("the block island builds in its worker and draws, behind the DEMO RUN label", async ({ page }) => {
  test.setTimeout(READY_TIMEOUT_MS + 30_000);
  const errors = collectErrors(page);
  await openStill(page);
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(page.getByText(S.demoLabel, { exact: true })).toBeVisible();
  const clock = await page.evaluate(async () => {
    const hooks = window.__blocky;
    if (hooks === undefined) throw new Error("the dev page put no handle on window.__blocky");
    const before = hooks.time;
    await hooks.step(0.5);
    return { before, after: hooks.time };
  });
  // 150 warm-up ticks of 1/30 s ran before the first picture (main.js); the step advanced the clock.
  expect(clock.before).toBeGreaterThanOrEqual(4.9);
  expect(clock.after - clock.before).toBeGreaterThanOrEqual(0.49);
  expect(errors).toEqual([]);
});

test("checkpoint A pictures at the approved moments", async ({ page }) => {
  const dir = process.env.BLOCKY_PICTURES_DIR ?? "";
  test.skip(dir === "", "pictures on request: set BLOCKY_PICTURES_DIR");
  test.setTimeout(READY_TIMEOUT_MS + PICTURES_TIMEOUT_MS);
  const errors = collectErrors(page);
  await openStill(page);
  await page.evaluate(
    async ({ open, settle }) => {
      const hooks = window.__blocky;
      if (hooks === undefined) throw new Error("no window.__blocky");
      hooks.setReserve(open);
      hooks.pose("hero");
      await hooks.step(settle);
    },
    { open: KIT_RESERVE.open, settle: SETTLE_SECONDS },
  );
  await page.screenshot({ path: path.join(dir, "1440-1-ready.png") });
  const winAt = await page.evaluate(
    async ({ folded, at }) => {
      const hooks = window.__blocky;
      if (hooks === undefined) throw new Error("no window.__blocky");
      hooks.setReserve(folded);
      const win = await hooks.run();
      await hooks.step(at);
      return win;
    },
    { folded: KIT_RESERVE.folded, at: RUNNING_AT_SECONDS },
  );
  await page.screenshot({ path: path.join(dir, "1440-2-running.png") });
  await page.evaluate(async (seconds) => {
    const hooks = window.__blocky;
    if (hooks === undefined) throw new Error("no window.__blocky");
    await hooks.step(seconds);
  }, winAt + PASSED_AFTER_WIN_SECONDS - RUNNING_AT_SECONDS);
  await page.screenshot({ path: path.join(dir, "1440-3-passed.png") });
  expect(errors).toEqual([]);
});

test("the stage draws the block island on Home Farm's dev island page", async ({ page }) => {
  test.setTimeout(READY_TIMEOUT_MS + 30_000);
  const errors = collectErrors(page);
  await page.goto("/dev/island/home-farm");
  const scene = page.getByRole("application", { name: islandSceneLabel("Home Farm") });
  await expect(scene).toHaveAttribute("aria-busy", "false", { timeout: READY_TIMEOUT_MS });
  await expect(page.locator("canvas")).toHaveCount(1);
  const dir = process.env.BLOCKY_PICTURES_DIR ?? "";
  if (dir !== "") {
    await page.waitForTimeout(GLIDE_SETTLE_MS);
    await page.screenshot({ path: path.join(dir, "stage-dev-island-home-farm.png") });
  }
  // The page is [ui]'s, still in progress: its console errors are reported, not judged here.
  test.info().annotations.push({ type: "console errors", description: errors.length === 0 ? "none" : errors.join(" | ") });
});
