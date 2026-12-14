import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { KIT_COPY } from "../../components/screens/kit/copy";
import { INTRO_COPY } from "../../lib/ui/islandIntro";
import { islandSceneLabel } from "../../components/world/worldStrings";
import { settledBoxes, layoutProblems } from "./helpers/layout";

/**
 * The lesson step screen on /island/home-farm (slice a, Option A): Watch, then Predict (a wrong pick, then the right one), then
 * Fill (a wrong blank, then both right), then Challenge opens first-sprout. Nothing overlaps, and XP rises as each step pays.
 * Run after `next build`, through heavy.sh, with PLAYWRIGHT_PORT set:
 *   heavy.sh 1800 env PLAYWRIGHT_PORT=3016 FARM_BOTS_RUNNER=local npx playwright test e2e/ui/lessonSteps.pw.ts
 */
const SHOTS_DIR = path.join(process.cwd(), "proof", "M2", "play", "work", "lesson-steps-slice-a");
const WORLD_TIMEOUT_MS = 90_000;

const plank = (page: Page) => page.locator('[data-kit-part="run"] button');
const lines = (page: Page) => page.locator('[data-kit-part="lessonLines"] p[data-kind]');
const xpLabel = (page: Page) => page.locator('[data-kit-part="level"]').getAttribute("aria-label");

async function shot(page: Page, name: string): Promise<void> {
  const width = page.viewportSize()?.width ?? 0;
  await page.screenshot({ path: path.join(SHOTS_DIR, `${width}-${name}.png`) });
}

async function noOverlap(page: Page, name: string): Promise<void> {
  const { boxes, settled } = await settledBoxes(page);
  expect(settled, `${name}: layout settled`).toBe(true);
  expect(layoutProblems(boxes), `${name}: overlaps`).toEqual([]);
}

test.beforeAll(() => mkdirSync(SHOTS_DIR, { recursive: true }));

test("Watch, Predict, Fill, then Challenge", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/island/home-farm");
  await expect(page.getByRole("application", { name: islandSceneLabel("Home Farm") })).toHaveAttribute("aria-busy", "false", { timeout: WORLD_TIMEOUT_MS });

  // Bossy's intro (founder answer line 180): while it is up, no lesson step is drawn or started.
  const intro = page.getByRole("dialog", { name: INTRO_COPY.speaker });
  await expect(intro).toBeVisible();
  await expect(page.locator("[data-lesson-step]")).toHaveCount(0);
  await shot(page, "0-intro");
  await intro.getByRole("button", { name: INTRO_COPY.skip }).click();
  await expect(intro).toHaveCount(0);
  await page.getByRole("button", { name: KIT_COPY.skyButton, exact: true }).click();
  await page.getByRole("dialog", { name: KIT_COPY.skyDialog }).getByRole("radio", { name: "Golden hour" }).click();
  await page.getByRole("button", { name: KIT_COPY.skyButton, exact: true }).click();

  // Watch: it starts on the player's Run; Got it comes once the last line has run.
  await expect(page.locator("[data-lesson-step]")).toHaveAttribute("data-lesson-step", "B2.3.1/watch");
  await expect(plank(page)).toContainText(KIT_COPY.run);
  await expect(page.locator('[data-kit-part="checkReason"]')).toHaveText(KIT_COPY.watchHow);
  await expect(page.locator('[data-lit="true"]')).toHaveCount(0);
  await plank(page).click();
  // Bossy acts the run out on the island (founder answer line 183); the lit line follows the replay.
  await expect(page.locator('[data-lit="true"]')).toHaveCount(1);
  await shot(page, "1-watch-acting");
  await expect(plank(page)).toContainText(KIT_COPY.gotIt, { timeout: 30_000 });
  await expect(lines(page).first()).toContainText(KIT_COPY.notGraded);
  await expect(page.locator('[data-lit="true"]')).toHaveCount(1);
  await shot(page, "1-watch");
  await noOverlap(page, "watch");
  const before = await xpLabel(page);
  await plank(page).click();

  // Predict: wrong, then right
  await expect(page.locator("[data-lesson-step]")).toHaveAttribute("data-lesson-step", "B2.3.1/predict");
  await expect.poll(() => xpLabel(page)).not.toBe(before);
  const afterWatch = await xpLabel(page);
  await expect(plank(page)).toHaveAttribute("aria-disabled", "true");
  await expect(page.locator('[data-kit-part="checkReason"]')).toHaveText(KIT_COPY.predictHow);
  await expect(page.locator('[data-kit-part="question"] [role="group"]')).toHaveAttribute("data-attention", "true");
  await page.locator('[data-kit-part="question"] button', { hasText: "(1, 0)" }).click();
  await plank(page).click();
  await expect(lines(page).first()).toContainText(KIT_COPY.notYet);
  await expect(lines(page).first()).toContainText("You counted 1 move");
  await shot(page, "2-predict-wrong");
  await noOverlap(page, "predict wrong");
  await page.locator('[data-kit-part="question"] button', { hasText: "(2, 0)" }).click();
  await plank(page).click();
  await expect(lines(page).last()).toContainText(KIT_COPY.right);
  await expect(lines(page).last()).toContainText("+2 XP");
  await expect(plank(page)).toContainText(KIT_COPY.nextStep);
  await expect.poll(() => xpLabel(page)).not.toBe(afterWatch);
  await shot(page, "3-predict-right");
  await noOverlap(page, "predict right");
  await plank(page).click();

  // Fill: wrong, then right
  await expect(page.locator("[data-lesson-step]")).toHaveAttribute("data-lesson-step", "B2.3.1/fill");
  const blanks = page.locator('input[aria-label^="Blank"]');
  await expect(page.locator('[data-kit-part="checkReason"]')).toHaveText(KIT_COPY.fillHow);
  await expect(blanks.nth(0)).toBeFocused();
  await expect(blanks.nth(0)).toHaveAttribute("data-attention", "true");
  await blanks.nth(0).fill("moveEast");
  await blanks.nth(1).fill("WHEAT");
  await plank(page).click();
  await expect(lines(page).first()).toContainText("already planted");
  await shot(page, "4-fill-wrong");
  await noOverlap(page, "fill wrong");
  await blanks.nth(1).fill("CARROT");
  await plank(page).click();
  await expect(lines(page).last()).toContainText("+8 XP");
  await expect(plank(page)).toContainText(KIT_COPY.challenge);
  await shot(page, "5-fill-right");
  await noOverlap(page, "fill right");
  await plank(page).click();

  // Challenge
  await expect(page.locator("[data-kit-island]")).not.toHaveAttribute("data-lesson-step", /.+/);
  await expect(page.locator('[data-kit-part="objective"]')).toContainText(/\w/);
  await shot(page, "6-challenge");
  await noOverlap(page, "challenge");
  expect(errors).toEqual([]);
});
