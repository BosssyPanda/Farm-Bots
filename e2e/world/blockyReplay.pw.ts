import path from "node:path";
import { expect, test } from "@playwright/test";
import { BLOCKY_DEV_STRINGS as S } from "../../components/world/dev/blockyDevStrings";
import { islandSceneLabel } from "../../components/world/worldStrings";

/**
 * A run's own frames on the block island (brief-world-w6 Update 3, step 4), on /dev/island/home-farm with
 * [ui]'s FIXTURE kit: Run plays the fixture reply's frames (first-sprout, pass: plants on (1,0), (2,0), (3,0)
 * of a 7 x 1 plot) through the playback store's clock. The scripted demo and its DEMO RUN badge never show here.
 * With BLOCKY_REPLAY_DIR set it shoots before Run, mid-run (after the first plant) and after the end. Needs WebGL.
 * Runs in w1440 (not in the every-width list). Run after `next build`, under the heavy-job lock.
 */

const ROUTE = "/dev/island/home-farm";
const READY_TIMEOUT_MS = 90_000;
/** The opening glide-in (camera.mjs glideIn) is over by then. */
const GLIDE_SETTLE_MS = 5_000;
/** The FIXTURE reply arrives after a short wait; its replay starts then. */
const REPLY_TIMEOUT_MS = 30_000;
/** Frames run at 150 ms at speed 1: the first plant (frame 1) lands 0.3 s into the replay. */
const AFTER_FIRST_PLANT_MS = 350;
/**
 * From the Planting chip (frame 1, about 0.15 s in) to the after-end picture: the rest of the seven frames
 * (about 0.9 s), then 3.2 s of the win (blockyVictory.ts: the camera's 2.4 s pull-back, Bossy's loop from 0.6 s to
 * 2.2 s and his cheer by 2.6 s). Timed from the chip, because [ui]'s results sheet can show before the last frame.
 */
const CHIP_TO_AFTER_END_MS = 4_100;
/** [ui]'s kit copy (components/screens/kitIsland/copy.ts, components/screens/kit/copy.ts). */
const KIT_PLANTING = "Planting";
const KIT_PASSED = /challenge passed/i;

test("Run plays the reply's own frames on the block island, with no demo run on the page", async ({ page }) => {
  test.setTimeout(READY_TIMEOUT_MS + 60_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const dir = process.env.BLOCKY_REPLAY_DIR ?? "";
  const shoot = async (name: string): Promise<void> => {
    if (dir !== "") await page.screenshot({ path: path.join(dir, name) });
  };

  await page.goto(ROUTE);
  const scene = page.getByRole("application", { name: islandSceneLabel("Home Farm") });
  await expect(scene).toHaveAttribute("aria-busy", "false", { timeout: READY_TIMEOUT_MS });
  await expect(page.getByText(S.demoLabel, { exact: true })).toHaveCount(0);
  await page.waitForTimeout(GLIDE_SETTLE_MS);
  await shoot("1440-1-before-run.png");

  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByText(KIT_PLANTING, { exact: true })).toBeVisible({ timeout: REPLY_TIMEOUT_MS });
  const chipAt = Date.now();
  await page.waitForTimeout(AFTER_FIRST_PLANT_MS);
  await shoot("1440-2-mid-run.png");
  await expect(page.getByText(KIT_PASSED)).toBeVisible({ timeout: REPLY_TIMEOUT_MS });
  await page.waitForTimeout(Math.max(0, chipAt + CHIP_TO_AFTER_END_MS - Date.now()));
  await shoot("1440-3-after-end.png");

  await expect(scene).toHaveAttribute("aria-busy", "false");
  await expect(page.getByText(S.demoLabel, { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});
