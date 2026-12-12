import { expect, test } from "@playwright/test";
import { MAX_PINNED_TILES } from "../../lib/stores/selection";
import { WORLD_STRINGS, islandSceneLabel, tileCallText } from "../../components/world/worldStrings";

/**
 * /dev/world in a real browser (brief-world-w2 step 10): the Home Farm scene loads with no console
 * errors, the arrow keys move the tile cursor and its tooltip, Enter pins, and a 4th pin is refused
 * with the limit note. Needs WebGL in the test browser.
 * Run after `next build`, under the heavy-job lock:
 *   lockf -k -t 1800 ~/Developer/.farm-bots-heavy.lock npx playwright test e2e/world/home-farm.pw.ts
 */

/** Without `?island=`, /dev/world opens the first island in unlock order: Home Farm. */
const ROUTE = "/dev/world";

test("Home Farm dev scene: canvas, keyboard tile cursor, pins and the pin limit", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto(ROUTE);
  await expect(page.locator("canvas")).toHaveCount(1);
  const scene = page.getByRole("application", { name: islandSceneLabel("Home Farm") });
  await expect(scene).toHaveAttribute("aria-busy", "false");
  await scene.focus();

  // The first arrow puts the cursor on tile (0, 0); the next ones move it.
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText(tileCallText(0, 0), { exact: true })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText(tileCallText(1, 1), { exact: true })).toBeVisible();

  const pinned = page.getByRole("list", { name: WORLD_STRINGS.pinned });
  await page.keyboard.press("Enter");
  await expect(pinned).toHaveText("(1, 1)");
  for (let extra = 1; extra < MAX_PINNED_TILES; extra += 1) {
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
  }
  await expect(pinned.getByRole("listitem")).toHaveCount(MAX_PINNED_TILES);

  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(page.getByText(WORLD_STRINGS.pinLimit)).toBeVisible();
  await expect(pinned.getByRole("listitem")).toHaveCount(MAX_PINNED_TILES);

  expect(errors).toEqual([]);
});
