import { test, expect, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { SETTINGS_COPY } from "../../app/settings/copy";
import { TITLE_COPY } from "../../app/title/copy";
import { SHELL_COPY } from "../../components/screens/copy";
import { ISLAND_COPY } from "../../components/screens/island/copy";
import { MAP_COPY } from "../../components/screens/map/copy";
import { WCAG22_AA_TAGS, runAxe, type AxeSummary } from "../qa/lib/axe";

/**
 * The wave-2 screens in a real browser (brief-ui-w2 step 8): /title, /map,
 * /island/[id] and /settings. Desktop widths only (founder ruling 2026-12-12):
 * the label-box checks run at 1024 x 768, 1440 x 900 and 1920 x 1080; the rest
 * at 1440 x 900. Every page: axe with the WCAG 2.2 AA rules has 0 serious and
 * 0 critical findings, and no page or console errors.
 *
 * Needs [world]'s registry, map camera and scenes (components/world/islands,
 * components/world/map). Run after `next build`, under the heavy-job lock:
 *   lockf -k -t 1800 ~/Developer/.farm-bots-heavy.lock npx playwright test e2e/ui/screens.pw.ts
 */

/** Unlock order 1-9 (CatalogIsland.order; coordinator handoff 2026-12-12 section 3.2). */
const ISLANDS = [
  "home-farm",
  "market-town",
  "harbor-warehouse",
  "clockwork-workshop",
  "archive-tower",
  "signal-lighthouse",
  "windmill-works",
  "hedge-maze",
  "observatory",
] as const;
const LABEL_VIEWPORTS = [
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
] as const;
const MAIN_VIEWPORT = { width: 1440, height: 900 } as const;
const HTTP_OK = 200;
const HTTP_NOT_FOUND = 404;
/** Tabs needed to pass the skip link, the top bar and all 9 labels, with room to spare. */
const MAX_TABS = 30;
/** WebGL start-up on a cold page; the scene is lazy-loaded. */
const CANVAS_TIMEOUT_MS = 20_000;

interface OpenedPage {
  readonly context: BrowserContext;
  readonly page: Page;
  /** Uncaught page errors and console errors, in order. */
  readonly errors: string[];
}

interface Viewport {
  readonly width: number;
  readonly height: number;
}

async function open(browser: Browser, baseURL: string, route: string, viewport: Viewport = MAIN_VIEWPORT): Promise<OpenedPage> {
  const context = await browser.newContext({ baseURL, viewport });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  const response = await page.goto(route, { waitUntil: "load" });
  if (!response) throw new Error(`${route} returned no response`);
  expect(response.status(), `${route} must be served`).toBe(HTTP_OK);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  return { context, page, errors };
}

function baseUrlOf(baseURL: string | undefined): string {
  if (!baseURL) throw new Error("playwright.config.ts sets no baseURL");
  return baseURL;
}

const islandNav = (page: Page): Locator => page.getByRole("navigation", { name: MAP_COPY.islandsLabel });
const islandLinks = (page: Page): Locator => islandNav(page).getByRole("link");
const sceneRoot = (page: Page): Locator => page.locator("[data-highlighted]").first();

async function expectCleanAxe(page: Page, name: string): Promise<AxeSummary> {
  const axe = await runAxe(page, { tags: WCAG22_AA_TAGS });
  const found = axe.rules.join("; ") || "none";
  expect.soft(axe.critical, `${name}: critical axe findings: ${found}`).toBe(0);
  expect.soft(axe.serious, `${name}: serious axe findings: ${found}`).toBe(0);
  return axe;
}

async function finish(opened: OpenedPage, name: string): Promise<void> {
  try {
    await expectCleanAxe(opened.page, name);
    expect.soft(opened.errors, `${name}: page or console errors`).toEqual([]);
  } finally {
    await opened.context.close();
  }
}

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

async function labelBoxes(page: Page): Promise<readonly Box[]> {
  const items = islandNav(page).locator("li");
  await expect(items).toHaveCount(ISLANDS.length);
  await expect(items.first()).toBeVisible();
  return items.evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }),
  );
}

const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test("/title: Play reaches the World Map", async ({ browser, baseURL }) => {
  const opened = await open(browser, baseUrlOf(baseURL), "/title");
  const { page } = opened;
  await expect(page.getByRole("heading", { level: 1, name: TITLE_COPY.heading })).toBeVisible();
  await expectCleanAxe(page, "/title");
  await page.getByRole("link", { name: TITLE_COPY.play }).click();
  await expect(page).toHaveURL(/\/map$/);
  await expect(islandLinks(page)).toHaveCount(ISLANDS.length);
  await finish(opened, "/title then /map");
});

test("/map: 9 island links in unlock order, reachable by Tab, highlighting the scene", async ({ browser, baseURL }) => {
  const opened = await open(browser, baseUrlOf(baseURL), "/map");
  const { page } = opened;
  const links = islandLinks(page);
  await expect(links).toHaveCount(ISLANDS.length);
  expect(await links.evaluateAll((elements) => elements.map((element) => element.getAttribute("href")))).toEqual(
    ISLANDS.map((id) => `/island/${id}`),
  );
  await expect(page.getByText(SHELL_COPY.fixtureChip)).toBeVisible();

  const reached: string[] = [];
  for (let tab = 0; tab < MAX_TABS && reached.length < ISLANDS.length; tab += 1) {
    await page.keyboard.press("Tab");
    const href = await page.evaluate(() => document.activeElement?.getAttribute("href") ?? "");
    if (href.startsWith("/island/")) reached.push(href);
  }
  expect(reached).toEqual(ISLANDS.map((id) => `/island/${id}`));

  await links.nth(1).hover();
  await expect(sceneRoot(page)).toHaveAttribute("data-highlighted", ISLANDS[1]);
  await page.mouse.move(0, 0);
  await links.nth(5).focus();
  await expect(sceneRoot(page)).toHaveAttribute("data-highlighted", ISLANDS[5]);
  await finish(opened, "/map");
});

for (const viewport of LABEL_VIEWPORTS) {
  test(`/map at ${viewport.width} x ${viewport.height}: every label inside the window, none overlapping`, async ({
    browser,
    baseURL,
  }) => {
    const opened = await open(browser, baseUrlOf(baseURL), "/map", viewport);
    try {
      const boxes = await labelBoxes(opened.page);
      for (const [index, box] of boxes.entries()) {
        const where = `${ISLANDS[index]} at ${JSON.stringify(box)}`;
        expect.soft(box.x, where).toBeGreaterThanOrEqual(0);
        expect.soft(box.y, where).toBeGreaterThanOrEqual(0);
        expect.soft(box.x + box.width, where).toBeLessThanOrEqual(viewport.width);
        expect.soft(box.y + box.height, where).toBeLessThanOrEqual(viewport.height);
        for (const other of boxes.slice(index + 1)) expect.soft(overlaps(box, other), `${where} overlaps`).toBe(false);
      }
      expect.soft(opened.errors, "page or console errors").toEqual([]);
    } finally {
      await opened.context.close();
    }
  });
}

test("/island/home-farm shows the island name and its scene", async ({ browser, baseURL }) => {
  const opened = await open(browser, baseUrlOf(baseURL), "/island/home-farm");
  const { page } = opened;
  await expect(page.getByRole("heading", { level: 1, name: "Home Farm" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: ISLAND_COPY.concepts })).toBeVisible();
  await expect(page.locator("canvas").first()).toBeVisible({ timeout: CANVAS_TIMEOUT_MS });
  await finish(opened, "/island/home-farm");
});

test("/island/not-an-island answers 404", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL: baseUrlOf(baseURL), viewport: MAIN_VIEWPORT });
  try {
    const page = await context.newPage();
    const response = await page.goto("/island/not-an-island", { waitUntil: "load" });
    expect(response?.status()).toBe(HTTP_NOT_FOUND);
  } finally {
    await context.close();
  }
});

test("/settings: Reduce survives a client-side move to the map", async ({ browser, baseURL }) => {
  const opened = await open(browser, baseUrlOf(baseURL), "/settings");
  const { page } = opened;
  await expectCleanAxe(page, "/settings");
  const motion = page.getByRole("radiogroup", { name: SETTINGS_COPY.motion.label });
  await motion.getByRole("radio", { name: SETTINGS_COPY.motion.options.reduce }).click();
  await expect(page.locator("[data-motion]").first()).toHaveAttribute("data-motion", "reduce");
  await page.getByRole("banner").getByRole("link", { name: SHELL_COPY.nav.map }).click();
  await expect(page).toHaveURL(/\/map$/);
  await expect(islandLinks(page)).toHaveCount(ISLANDS.length);
  await expect(page.locator("[data-motion]").first()).toHaveAttribute("data-motion", "reduce");
  await finish(opened, "/settings then /map");
});
