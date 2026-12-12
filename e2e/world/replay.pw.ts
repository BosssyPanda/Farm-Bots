import { expect, test, type Page } from "@playwright/test";
import { WORLD_STRINGS, frameReadoutText, islandSceneLabel } from "../../components/world/worldStrings";

/**
 * /dev/world replays (brief-world-w4 step 6): envelope 1 (16 frames, FIXTURE) plays to its last frame on
 * Home Farm while the scene stays ready; `?nowebgl=1` draws the island as the 2D board; a lost WebGL context
 * shows the board until it is restored. Needs WebGL in the test browser. Run after `next build`, under the
 * heavy-job lock, at 1440 px.
 */

const ROUTE = "/dev/world?island=home-farm";
const ENVELOPE_ONE_FRAMES = 16;
const FREE_PLOT_TILES = 96;
const PLAYBACK_TIMEOUT_MS = 15_000;
const HOME_FARM_LABEL = islandSceneLabel("Home Farm");

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

test("envelope 1 plays to its last frame on Home Farm, and the scene stays ready", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(ROUTE);
  const scene = page.getByRole("application", { name: HOME_FARM_LABEL });
  await expect(scene).toHaveAttribute("aria-busy", "false");
  const readout = page.locator("[data-frame-index]");
  await expect(readout).toHaveAttribute("data-frame-count", String(ENVELOPE_ONE_FRAMES));
  await expect(readout).toHaveAttribute("data-frame-index", "-1");
  await page.getByRole("button", { name: WORLD_STRINGS.play }).click();
  await expect(readout).toHaveAttribute("data-frame-index", String(ENVELOPE_ONE_FRAMES - 1), { timeout: PLAYBACK_TIMEOUT_MS });
  await expect(readout).toHaveText(frameReadoutText(ENVELOPE_ONE_FRAMES, ENVELOPE_ONE_FRAMES));
  await expect(scene).toHaveAttribute("aria-busy", "false");
  expect(errors).toEqual([]);
});

test("?nowebgl=1 draws the island as the 2D board: 96 tile rects, no canvas, no console errors", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${ROUTE}&nowebgl=1`);
  const board = page.getByRole("img", { name: HOME_FARM_LABEL });
  await expect(board).toBeVisible();
  await expect(board.locator("[data-tile]")).toHaveCount(FREE_PLOT_TILES);
  await expect(page.getByText(WORLD_STRINGS.boardNotice)).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a lost WebGL context shows the 2D board until the context is restored", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(ROUTE);
  await expect(page.getByRole("application", { name: HOME_FARM_LABEL })).toHaveAttribute("aria-busy", "false");
  // A lost context hands out no extensions, so the restore uses the object kept from before the loss.
  await page.evaluate(() => {
    const extension = document.querySelector("canvas")?.getContext("webgl2")?.getExtension("WEBGL_lose_context") ?? null;
    if (extension === null) throw new Error("the scene's canvas has no WEBGL_lose_context");
    Object.assign(window, { fbLoseContext: extension });
    extension.loseContext();
  });
  await expect(page.locator("[data-tile]")).toHaveCount(FREE_PLOT_TILES);
  await expect(page.getByText(WORLD_STRINGS.boardNotice)).toBeVisible();
  await page.evaluate(() => {
    const kept = (window as unknown as { readonly fbLoseContext?: WEBGL_lose_context }).fbLoseContext;
    if (kept === undefined) throw new Error("the WEBGL_lose_context from before the loss is gone");
    kept.restoreContext();
  });
  await expect(page.locator("[data-tile]")).toHaveCount(0);
  expect(errors).toEqual([]);
});
