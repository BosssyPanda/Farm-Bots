import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { KIT_COPY } from "../../components/screens/kit/copy";
import { KIT_ISLAND_COPY, PHASE_LABELS } from "../../components/screens/kitIsland/copy";
import { islandSceneLabel } from "../../components/world/worldStrings";
import { runAxe, WCAG22_AA_TAGS } from "../qa/lib/axe";

/**
 * /dev/island/home-farm, the Foreman's kit over the island (brief-ui-w5-kitprep item 4), in a real browser:
 * Run sends the objective through the page's loop to the FIXTURE transport (its default outcome is a pass),
 * the island replays the reply, the replay's end opens the results sheet, and Close goes back to Ready.
 * A screenshot at each state, axe (WCAG 2.2 A/AA: 0 serious, 0 critical) and no page or console errors.
 * Run after `next build`, through heavy.sh:
 *   heavy.sh 1800 npx playwright test e2e/ui/kitIsland.pw.ts --project=w1440
 */
const ROUTE = "/dev/island/home-farm";
const SHOTS_DIR = path.join(process.cwd(), "proof", "M2", "play", "ui", "work", "kit-island");
/** The block island builds in its worker and draws its first frame (e2e/world/blocky.pw.ts READY_TIMEOUT_MS). */
const WORLD_TIMEOUT_MS = 90_000;
/** The camera's opening glide and the clipboard reserve settle (e2e/world/blocky.pw.ts GLIDE_SETTLE_MS). */
const GLIDE_SETTLE_MS = 5_000;
const PHASE_WORDS = Object.values(PHASE_LABELS).filter((label): label is string => label !== null);
/** The phase tag fades in over 200 ms (kit.css .run-phase); the replay still has about a second to go. */
const PHASE_SETTLE_MS = 220;
/**
 * The FIXTURE reply (2.4 s, long after the clipboard has folded), then the whole replay at 1x: first-sprout's
 * is 9 frames of 150 ms, so the running picture is taken on the first frame that shows a phase word.
 */
const REPLAY_TIMEOUT_MS = 60_000;
/** The results card staggers its rows, then counts up (about 2.4 s). */
const RESULTS_SETTLE_MS = 2800;

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  return errors;
}

const status = (page: Page) => page.locator('[data-kit-part="card"] [role="status"]');
const results = (page: Page) => page.locator('[data-kit-part="results"]');

async function shot(page: Page, name: string): Promise<void> {
  const width = page.viewportSize()?.width ?? 0;
  await page.screenshot({ path: path.join(SHOTS_DIR, `${width}-${name}.png`) });
}

async function expectCleanAxe(page: Page, name: string): Promise<void> {
  const axe = await runAxe(page, { tags: WCAG22_AA_TAGS });
  const found = axe.rules.join("; ") || "none";
  expect.soft(axe.critical, `${name}: critical axe findings: ${found}`).toBe(0);
  expect.soft(axe.serious, `${name}: serious axe findings: ${found}`).toBe(0);
}

test.beforeAll(() => {
  mkdirSync(SHOTS_DIR, { recursive: true });
});

test("Run plays the FIXTURE reply on the island, the replay's end opens the results, and Close goes back to Ready", async ({ page }) => {
  test.setTimeout(WORLD_TIMEOUT_MS + REPLAY_TIMEOUT_MS + 30_000);
  const errors = collectErrors(page);
  const response = await page.goto(ROUTE, { waitUntil: "load" });
  expect(response?.status()).toBe(200);
  const scene = page.getByRole("application", { name: islandSceneLabel("Home Farm") });
  await expect(scene).toHaveAttribute("aria-busy", "false", { timeout: WORLD_TIMEOUT_MS });
  await page.waitForTimeout(GLIDE_SETTLE_MS);
  const run = page.getByRole("button", { name: KIT_COPY.run });
  await expect(run).toHaveAttribute("aria-disabled", "false");
  await expect(status(page)).toHaveText(KIT_ISLAND_COPY.statusReady);
  await shot(page, "1-ready");
  await expectCleanAxe(page, "ready");

  await run.click();
  await expect(status(page)).toHaveText(KIT_ISLAND_COPY.statusRunning);
  await expect(page.locator('[data-kit-part="cardTab"]')).toHaveAttribute("aria-expanded", "false");
  await page.waitForFunction(
    (words) => words.includes(document.querySelector('[data-kit-part="runPhase"]')?.textContent ?? ""),
    PHASE_WORDS,
    { polling: "raf", timeout: REPLAY_TIMEOUT_MS },
  );
  await page.waitForTimeout(PHASE_SETTLE_MS);
  await shot(page, "2-running");

  await expect(results(page)).not.toHaveAttribute("inert", /.*/, { timeout: REPLAY_TIMEOUT_MS });
  await expect(status(page)).toHaveText(KIT_ISLAND_COPY.statusPassed);
  await expect(results(page).getByText(KIT_ISLAND_COPY.linesOfCode)).toBeVisible();
  await page.waitForTimeout(Math.max(RESULTS_SETTLE_MS, GLIDE_SETTLE_MS));
  await shot(page, "3-passed");
  await expectCleanAxe(page, "passed");

  await results(page).getByRole("button", { name: KIT_COPY.close }).click();
  await expect(results(page)).toHaveAttribute("inert", /.*/);
  await expect(status(page)).toHaveText(KIT_ISLAND_COPY.statusReady);
  expect(errors).toEqual([]);
});
