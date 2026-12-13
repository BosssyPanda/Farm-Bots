/**
 * The kit's Tour and Reset view on the block island (/island/home-farm), with and without reduced motion.
 * Frames are compared as 64 x 40 thumbnails of the scene left of the kit: the mean difference per colour
 * channel, in 0-255 levels, so smoke, petals and the camera's slow drift average out.
 * - Reset view: after a drag, the frame comes back to the hero frame: its difference from the hero frame is at
 *   most half the dragged frame's, and the drag itself moved the frame by at least DRAG_DIFF_MIN.
 * - Tour: 7 s in (the first leg re-frames the hero pose, then holds; camera.mjs TOUR_MOVE 3.2 s, TOUR_HOLD 1.6 s;
 *   under reduced motion each leg is a cut after 4.8 s), the frame differs from the hero frame by TOUR_DIFF_MIN.
 * - Sky: Night in the kit's Sky popover darkens the scene: the clip's mean luminance (Rec. 709 weights, 0-255)
 *   falls by at least NIGHT_DARKER_MIN, after the 3 s blend (blockyEnv.ts) or at once under reduced motion.
 */
import { expect, test, type Page } from "@playwright/test";
import { islandSceneLabel } from "../../components/world/worldStrings";

const ROUTE = "/island/home-farm";
const READY_TIMEOUT_MS = 90_000;
/** camera.mjs glideIn: 5.0 s, plus a margin; under reduced motion the view cuts in. */
const SETTLE_MS = { full: 6_000, reduce: 1_000 } as const;
/** camera.mjs reset(): 1.2 s to the hero pose, plus a margin. */
const RESET_SETTLE_MS = 1_800;
const TOUR_WAIT_MS = 7_000;
const DRAG_SETTLE_MS = 800;
/** The scene left of [ui]'s kit (its 440 px reserve) and under the top bar. */
const SCENE_CLIP = Object.freeze({ x: 0, y: 80, width: 960, height: 700 });
const THUMB = Object.freeze({ width: 64, height: 40 });
const DRAG_DIFF_MIN = 6;
const RESET_SHARE_MAX = 0.5;
const TOUR_DIFF_MIN = 6;
const NIGHT_DARKER_MIN = 30;
const SKY_SETTLE_MS = { full: 3_800, reduce: 800 } as const;
const MOTIONS = ["full", "reduce"] as const;
type Motion = (typeof MOTIONS)[number];
/** A drag on open scene left of the island's middle (elementFromPoint there is the canvas). */
const DRAG = Object.freeze({ from: { x: 300, y: 450 }, via: { x: 380, y: 450 }, to: { x: 460, y: 440 } });

async function sceneShot(page: Page): Promise<string> {
  return (await page.screenshot({ clip: SCENE_CLIP })).toString("base64");
}

/** A shot as a 64 x 40 RGBA thumbnail, drawn in the page. */
async function thumb(page: Page, base64: string): Promise<number[]> {
  return page.evaluate(
    async ({ src, width, height }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (context === null) throw new Error("no 2d context for the frame comparison");
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, width, height);
      return Array.from(context.getImageData(0, 0, width, height).data);
    },
    { src: `data:image/png;base64,${base64}`, width: THUMB.width, height: THUMB.height },
  );
}

/** Mean absolute difference per colour channel between two shots' thumbnails. */
async function meanDiff(page: Page, a: string, b: string): Promise<number> {
  const [pa, pb] = await Promise.all([thumb(page, a), thumb(page, b)]);
  let sum = 0;
  for (let i = 0; i < pa.length; i += 4) {
    for (let k = 0; k < 3; k += 1) sum += Math.abs((pa[i + k] ?? 0) - (pb[i + k] ?? 0));
  }
  return sum / ((pa.length / 4) * 3);
}

/** Mean luminance of a shot's thumbnail, Rec. 709 weights on the 0-255 values. */
async function meanLuminance(page: Page, shot: string): Promise<number> {
  const pixels = await thumb(page, shot);
  let sum = 0;
  for (let i = 0; i < pixels.length; i += 4) sum += 0.2126 * (pixels[i] ?? 0) + 0.7152 * (pixels[i + 1] ?? 0) + 0.0722 * (pixels[i + 2] ?? 0);
  return sum / (pixels.length / 4);
}

async function openIsland(page: Page, motion: Motion): Promise<void> {
  await page.emulateMedia({ reducedMotion: motion === "reduce" ? "reduce" : "no-preference" });
  await page.goto(ROUTE);
  const scene = page.getByRole("application", { name: islandSceneLabel("Home Farm") });
  await expect(scene).toHaveAttribute("aria-busy", "false", { timeout: READY_TIMEOUT_MS });
  await page.waitForTimeout(SETTLE_MS[motion]);
}

async function drag(page: Page): Promise<void> {
  await page.mouse.move(DRAG.from.x, DRAG.from.y);
  await page.mouse.down();
  await page.mouse.move(DRAG.via.x, DRAG.via.y, { steps: 8 });
  await page.mouse.move(DRAG.to.x, DRAG.to.y, { steps: 8 });
  await page.mouse.up();
}

for (const motion of MOTIONS) {
  test(`Reset view returns to the hero frame and Tour moves the camera (${motion} motion)`, async ({ page }) => {
    test.setTimeout(READY_TIMEOUT_MS + 60_000);
    await openIsland(page, motion);
    const hero = await sceneShot(page);

    await drag(page);
    await page.waitForTimeout(DRAG_SETTLE_MS);
    const dragged = await sceneShot(page);
    await page.getByRole("button", { name: "Reset view", exact: true }).click();
    await page.waitForTimeout(RESET_SETTLE_MS);
    const reset = await sceneShot(page);
    const draggedDiff = await meanDiff(page, hero, dragged);
    const resetDiff = await meanDiff(page, hero, reset);
    test.info().annotations.push({ type: "reset", description: `dragged ${draggedDiff.toFixed(1)}, after Reset ${resetDiff.toFixed(1)} (levels)` });
    expect(draggedDiff, "the drag moved the frame").toBeGreaterThanOrEqual(DRAG_DIFF_MIN);
    expect(resetDiff, "Reset view came back to the hero frame").toBeLessThanOrEqual(draggedDiff * RESET_SHARE_MAX);

    await page.getByRole("button", { name: "Tour", exact: true }).click();
    await page.waitForTimeout(TOUR_WAIT_MS);
    const toured = await sceneShot(page);
    const tourDiff = await meanDiff(page, reset, toured);
    test.info().annotations.push({ type: "tour", description: `${tourDiff.toFixed(1)} levels from the hero frame` });
    expect(tourDiff, "Tour moved the camera").toBeGreaterThanOrEqual(TOUR_DIFF_MIN);
  });

  test(`Night in the Sky popover darkens the island (${motion} motion)`, async ({ page }) => {
    test.setTimeout(READY_TIMEOUT_MS + 30_000);
    await openIsland(page, motion);
    const before = await meanLuminance(page, await sceneShot(page));
    await page.locator('[data-kit-part="sky"]').click();
    await page.getByRole("radio", { name: "Night", exact: true }).click();
    await page.waitForTimeout(SKY_SETTLE_MS[motion]);
    const after = await meanLuminance(page, await sceneShot(page));
    test.info().annotations.push({ type: "sky", description: `mean luminance ${before.toFixed(1)} -> ${after.toFixed(1)} (levels)` });
    expect(before - after, "Night darkened the scene").toBeGreaterThanOrEqual(NIGHT_DARKER_MIN);
  });
}
