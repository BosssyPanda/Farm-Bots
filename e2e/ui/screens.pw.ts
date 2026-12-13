import { test, expect, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { SETTINGS_COPY } from "../../app/settings/copy";
import { TITLE_COPY } from "../../app/title/copy";
import { SHELL_COPY } from "../../components/screens/copy";
import { ISLAND_COPY } from "../../components/screens/island/copy";
import { KIT_COPY } from "../../components/screens/kit/copy";
import { KIT_ISLAND_COPY } from "../../components/screens/kitIsland/copy";
import { MAP_COPY } from "../../components/screens/map/copy";
import { WCAG22_AA_TAGS, runAxe, type AxeSummary } from "../qa/lib/axe";

/**
 * The new screens in a real browser (brief-ui-w2 step 8, brief-ui-w3b step 8): /title, /map,
 * /island/[id], /settings and the private /dev/island/[id]. Desktop widths only (founder ruling
 * 2026-12-12): the label-box checks run at 1024 x 768, 1440 x 900 and 1920 x 1080; the rest at
 * 1440 x 900. Every page: axe with the WCAG 2.2 AA rules has 0 serious and 0 critical findings,
 * and no page or console errors.
 *
 * The world fills the window (founder ruling 2026-12-12): one stage in the AppShell's world layer,
 * so /map and /island/<id> have exactly one canvas and /title and /settings none. Every island but Home
 * Farm is coming soon today, so /island/market-town is its coming-soon page over the map; /island/home-farm
 * is the Foreman's kit on the live kit (brief-ui-w5-kitprep Update 5; real runs: e2e/ui/realRun.pw.ts).
 * /dev/island/home-farm is the kit on the FIXTURE kit (item 4); the other dev islands keep the old screen.
 *
 * Needs [world]'s registry, map camera and stage (components/world/islands, components/world/map,
 * components/world/stage). /dev/ answers 404 only on Vercel production, so `next start` serves it.
 * Run after `next build`, under the heavy-job lock:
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
/** An empty spot for a click: inside the window, clear of the header, the left slot and centred cards. */
const EMPTY_SPOT_INSET_PX = 40;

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
const stageView = (page: Page): Locator => page.locator("[data-stage-view]");

/**
 * Once the stage has loaded, exactly one canvas: the shell's world layer, never a page's own scene,
 * sized to the whole window. React Three Fiber inserts the canvas at the default 300 x 150 and sizes
 * it after its first measure, so a hit test before that lands on R3F's wrapper div (wave 3c).
 */
async function expectOneCanvas(page: Page, viewport: Viewport = MAIN_VIEWPORT): Promise<void> {
  const canvas = page.locator('[data-layer="world"] canvas');
  await expect(page.locator("canvas").first()).toBeVisible({ timeout: CANVAS_TIMEOUT_MS });
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(canvas).toHaveCount(1);
  const windowBox = { x: 0, y: 0, width: viewport.width, height: viewport.height };
  await expect.poll(async () => canvas.boundingBox(), { timeout: CANVAS_TIMEOUT_MS }).toEqual(windowBox);
}

/** Clicks at (x, y) and returns the tag of the element the pointer landed on. */
async function clickTarget(page: Page, x: number, y: number): Promise<string> {
  await page.evaluate(() => {
    const record = (event: Event): void => {
      document.documentElement.dataset.e2eClickTarget = event.target instanceof Element ? event.target.tagName.toLowerCase() : "none";
    };
    document.addEventListener("pointerdown", record, { once: true, capture: true });
  });
  await page.mouse.click(x, y);
  return (await page.locator("html").getAttribute("data-e2e-click-target")) ?? "none";
}

/** What may take the pointer over the world: the top bar, panel slots and panels, map labels, the coming-soon card, the kit's parts. */
const TAKES_POINTER = "header, [data-slot], [data-panel], li[data-island], section[data-island], [data-kit-root]";
/** Spacing of the pointer probe's grid, which starts below the 56 px top bar. */
const PROBE_STEP_PX = 96;
/** Covered points quoted in a failure message. */
const QUOTED_SPOTS = 3;

interface Point {
  readonly x: number;
  readonly y: number;
}

interface Hit extends Point {
  readonly tag: string;
  /** Inside something allowed to take the pointer (TAKES_POINTER). */
  readonly allowed: boolean;
  /** The element under the point, then its ancestors up to <body>. */
  readonly chain: string;
}

/** document.elementFromPoint at each point, named with its ancestors, so a failure says what covers the world. */
async function hitsAt(page: Page, points: readonly Point[]): Promise<readonly Hit[]> {
  return page.evaluate(
    ({ spots, allowed }) =>
      spots.map(({ x, y }) => {
        const hit = document.elementFromPoint(x, y);
        const chain: string[] = [];
        for (let node: Element | null = hit; node !== null && node !== document.body; node = node.parentElement) {
          const marks = [...node.attributes].filter((mark) => mark.name.startsWith("data-") || mark.name === "role");
          const classes = typeof node.className === "string" ? node.className.split(/\s+/).filter(Boolean).slice(0, 4) : [];
          const id = node.id === "" ? "" : `#${node.id}`;
          chain.push(`${node.tagName.toLowerCase()}${id}${marks.map((mark) => `[${mark.name}="${mark.value}"]`).join("")}${classes.map((name) => `.${name}`).join("")}`);
        }
        const tag = hit === null ? "none" : hit.tagName.toLowerCase();
        return { x, y, tag, allowed: hit !== null && hit.closest(allowed) !== null, chain: chain.join(" < ") };
      }),
    { spots: points, allowed: TAKES_POINTER },
  );
}

/** Grid points where something other than the canvas or a panel takes the pointer: none on a world screen. */
async function expectWorldUncovered(page: Page, viewport: Viewport = MAIN_VIEWPORT): Promise<void> {
  const points: Point[] = [];
  for (let y = PROBE_STEP_PX; y < viewport.height; y += PROBE_STEP_PX) {
    for (let x = PROBE_STEP_PX / 2; x < viewport.width; x += PROBE_STEP_PX) points.push({ x, y });
  }
  const covered = (await hitsAt(page, points)).filter((hit) => hit.tag !== "canvas" && !hit.allowed);
  const quoted = covered.slice(0, QUOTED_SPOTS).map((hit) => `(${hit.x}, ${hit.y}) ${hit.chain}`);
  expect.soft(covered.length, `${covered.length} of ${points.length} points covered, e.g.\n${quoted.join("\n")}`).toBe(0);
}

/** A real click on an empty spot lands on the canvas; a failure names the element that took it. */
async function expectClickReachesCanvas(page: Page, spot: Point): Promise<void> {
  const [hit] = await hitsAt(page, [spot]);
  const box = await page.locator('[data-layer="world"] canvas').boundingBox();
  const where = `the click at (${spot.x}, ${spot.y}) landed on ${hit?.chain}; the canvas box was ${JSON.stringify(box)}`;
  expect.soft(await clickTarget(page, spot.x, spot.y), where).toBe("canvas");
}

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

test("/map: Home Farm open and 8 coming-soon labels in unlock order, reachable by Tab, highlighting the stage", async ({ browser, baseURL }) => {
  const opened = await open(browser, baseUrlOf(baseURL), "/map");
  const { page } = opened;
  const links = islandLinks(page);
  await expect(links).toHaveCount(ISLANDS.length);
  const states = await links.evaluateAll((elements) =>
    elements.map((element) => [element.closest("li")?.getAttribute("data-island"), element.getAttribute("href"), element.getAttribute("aria-disabled")]),
  );
  expect(states).toEqual(ISLANDS.map((id) => (id === "home-farm" ? [id, "/island/home-farm", null] : [id, null, "true"])));
  await expect(links.filter({ hasText: MAP_COPY.comingSoonTag })).toHaveCount(ISLANDS.length - 1);
  // The save is the live kit's, in browser storage: no FIXTURE wording on a player route (Update 5).
  await expect(page.getByText(SHELL_COPY.fixtureChip)).toHaveCount(0);
  await expect(page.getByText(SHELL_COPY.fixtureTabOnly)).toHaveCount(0);
  // The counts come from the live kit's save, read in the browser: a new player's (a fresh browser context).
  await expect(links.first()).toHaveAccessibleName("Home Farm, Next, 0 of 12 concepts done, suggested next");
  await expect(page.locator("[data-save-notices]")).toHaveCount(0);
  await expectOneCanvas(page);

  const reached: string[] = [];
  for (let tab = 0; tab < MAX_TABS && reached.length < ISLANDS.length; tab += 1) {
    await page.keyboard.press("Tab");
    const island = await page.evaluate(() => document.activeElement?.closest("li[data-island]")?.getAttribute("data-island") ?? "");
    if (island !== "" && !reached.includes(island)) reached.push(island);
  }
  expect(reached).toEqual([...ISLANDS]);

  await links.nth(1).hover();
  await expect(sceneRoot(page)).toHaveAttribute("data-highlighted", ISLANDS[1]);
  await page.mouse.move(0, 0);
  await links.nth(5).focus();
  await expect(sceneRoot(page)).toHaveAttribute("data-highlighted", ISLANDS[5]);
  await expectWorldUncovered(page);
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

for (const route of ["/title", "/settings"]) {
  test(`${route} mounts no canvas`, async ({ browser, baseURL }) => {
    const opened = await open(browser, baseUrlOf(baseURL), route);
    const { page } = opened;
    await page.waitForLoadState("networkidle");
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(stageView(page)).toHaveCount(0);
    await finish(opened, route);
  });
}

test("/island/market-town is coming soon: name, goal, Coming soon and the way back, over the map", async ({ browser, baseURL }) => {
  const opened = await open(browser, baseUrlOf(baseURL), "/island/market-town");
  const { page } = opened;
  const card = page.getByRole("region", { name: "Market Town" });
  await expect(card.getByRole("heading", { level: 1, name: "Market Town" })).toBeVisible();
  await expect(card.getByText(ISLAND_COPY.comingSoon)).toBeVisible();
  await expect(card.getByRole("link", { name: ISLAND_COPY.backLabel })).toHaveAttribute("href", "/map");
  await expect(page.getByRole("region", { name: ISLAND_COPY.concepts })).toHaveCount(0);
  await expectOneCanvas(page);
  await expect(stageView(page)).toHaveAttribute("data-stage-view", "map");
  const size = MAIN_VIEWPORT;
  await expectClickReachesCanvas(page, { x: size.width - EMPTY_SPOT_INSET_PX, y: size.height - EMPTY_SPOT_INSET_PX });
  await expectWorldUncovered(page);
  await finish(opened, "/island/market-town");
});

test("/dev/island/home-farm shows the Foreman's kit over its scene, and an empty spot reaches the canvas", async ({ browser, baseURL }) => {
  const opened = await open(browser, baseUrlOf(baseURL), "/dev/island/home-farm");
  const { page } = opened;
  const clipboard = page.getByRole("complementary", { name: "Strategy.java" });
  await expect(clipboard).toBeVisible();
  await expect(clipboard.getByText(KIT_ISLAND_COPY.fixtureTag)).toBeVisible();
  await expect(clipboard.getByRole("status")).toHaveText(KIT_ISLAND_COPY.statusReady);
  await expect(page.getByRole("button", { name: KIT_COPY.run })).toBeVisible();
  await expect(page.getByRole("navigation", { name: SHELL_COPY.navLabel })).toHaveCount(0);
  await expect(page.getByRole("region", { name: ISLAND_COPY.concepts })).toHaveCount(0);
  await expectOneCanvas(page);
  await expect(stageView(page)).toHaveAttribute("data-stage-view", "island");
  const size = MAIN_VIEWPORT;
  await expectClickReachesCanvas(page, { x: Math.round(size.width * 0.3), y: size.height / 2 });
  await expectWorldUncovered(page);
  await finish(opened, "/dev/island/home-farm");
});

test("/dev/island/market-town shows the full island screen over its scene, and an empty spot reaches the canvas", async ({
  browser,
  baseURL,
}) => {
  const opened = await open(browser, baseUrlOf(baseURL), "/dev/island/market-town");
  const { page } = opened;
  await expect(page.getByText(ISLAND_COPY.devPage)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Market Town" })).toBeVisible();
  const concepts = page.getByRole("region", { name: ISLAND_COPY.concepts });
  await expect(concepts).toBeVisible();
  await expect(concepts.getByText(ISLAND_COPY.status["not-started"])).toHaveCount(5);
  await expect(page.getByText("0 of 5 concepts done")).toBeAttached();
  await expectOneCanvas(page);
  await expect(stageView(page)).toHaveAttribute("data-stage-view", "island");
  const size = MAIN_VIEWPORT;
  await expectClickReachesCanvas(page, { x: size.width - EMPTY_SPOT_INSET_PX, y: size.height / 2 });
  expect(await clickTarget(page, EMPTY_SPOT_INSET_PX, size.height / 2)).not.toBe("canvas");
  await expectWorldUncovered(page);
  await finish(opened, "/dev/island/market-town");
});

test("/dev/island/market-town?arrangement=floating floats the panels; the default is docked", async ({ browser, baseURL }) => {
  const opened = await open(browser, baseUrlOf(baseURL), "/dev/island/market-town?arrangement=floating");
  const { page } = opened;
  await expect(page.locator(".ds").first()).toHaveAttribute("data-arrangement", "floating");
  await page.goto("/dev/island/market-town", { waitUntil: "load" });
  await expect(page.locator(".ds").first()).toHaveAttribute("data-arrangement", "docked");
  await finish(opened, "/dev/island/market-town?arrangement=floating");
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

test("/settings: saved motion and text size apply on reload before any app code runs", async ({ browser, baseURL }) => {
  const opened = await open(browser, baseUrlOf(baseURL), "/settings");
  const { page, context } = opened;
  try {
    const motion = page.getByRole("radiogroup", { name: SETTINGS_COPY.motion.label });
    await motion.getByRole("radio", { name: SETTINGS_COPY.motion.options.reduce }).click();
    await page.getByRole("slider", { name: SETTINGS_COPY.textSize }).focus();
    await page.keyboard.press("End");
    await expect(page.getByRole("status")).toHaveText(SETTINGS_COPY.savedNote);
    // With the app's scripts refused, only the root layout's inline pre-paint script can set these.
    await context.route("**/_next/static/chunks/**", (route) => route.abort());
    await page.reload({ waitUntil: "load" });
    await expect(page.locator("html")).toHaveAttribute("data-motion", "reduce");
    expect(await page.evaluate(() => document.documentElement.style.fontSize)).toBe("150%");
  } finally {
    await context.close();
  }
});
