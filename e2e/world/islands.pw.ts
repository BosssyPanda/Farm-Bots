import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { WORLD_STRINGS, unknownViewText } from "../../components/world/worldStrings";

/**
 * /dev/world deep links (brief-world-w3 step 9): every island (`?island=<id>`) and the World Map
 * (`?island=map`) load with no console errors, one canvas and a scene that is no longer busy; the map
 * highlights nothing on load. Island ids come from the generated registry file, read as data.
 * Needs WebGL in the test browser. Run after `next build`, under the heavy-job lock.
 */

const ROUTE = "/dev/world";
const REGISTRY_FILE = path.join(process.cwd(), "components", "world", "islands", "registry.generated.json");

function islandIds(): string[] {
  const registry: unknown = JSON.parse(readFileSync(REGISTRY_FILE, "utf8"));
  if (typeof registry !== "object" || registry === null || !("islands" in registry) || !Array.isArray(registry.islands)) {
    throw new Error(`${REGISTRY_FILE}: islands must be an array`);
  }
  return registry.islands.map((island: unknown) => {
    if (typeof island !== "object" || island === null || !("id" in island) || typeof island.id !== "string") {
      throw new Error(`${REGISTRY_FILE}: every island needs a string id`);
    }
    return island.id;
  });
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

for (const id of islandIds()) {
  test(`island ${id}: one canvas, no console errors, scene ready`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`${ROUTE}?island=${id}`);
    await expect(page.locator("canvas")).toHaveCount(1);
    const scene = page.getByRole("application");
    await expect(scene).toHaveAttribute("data-island", id);
    await expect(scene).toHaveAttribute("aria-busy", "false");
    expect(errors).toEqual([]);
  });
}

test("World Map: one canvas, no console errors, nothing highlighted on load, the dev highlight reaches the scene", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${ROUTE}?island=map`);
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(page.getByRole("img", { name: WORLD_STRINGS.mapLabel })).toBeVisible();
  const map = page.locator("[data-highlighted]");
  await expect(map).toHaveAttribute("aria-busy", "false");
  await expect(map).toHaveAttribute("data-highlighted", "");
  await page.getByLabel(WORLD_STRINGS.highlight).selectOption("archive-tower");
  await expect(map).toHaveAttribute("data-highlighted", "archive-tower");
  expect(errors).toEqual([]);
});

test("an unknown ?island= value shows why instead of falling back to a scene", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${ROUTE}?island=atlantis`);
  // Next.js keeps its own empty role="alert" route announcer on every page; skip it.
  await expect(page.locator('[role="alert"]:not(#__next-route-announcer__)')).toHaveText(unknownViewText("atlantis"));
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(errors).toEqual([]);
});
