import { test, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { GALLERY_COPY } from "../../app/dev/ui/copy";
import { UI_COPY } from "../../components/ui/copy";
import { runAxe, type AxeSummary } from "../qa/lib/axe";

/**
 * /dev/ui in a real browser (brief-ui step 10):
 * - a full-page screenshot at 1024, 1440 and 1920 px, where the gallery shows
 *   and the narrow-window notice does not;
 * - one at 800 px, where only the notice shows;
 * - an axe scan of each (axe's default rule set) with 0 serious and 0
 *   critical violations, no page errors, and no sideways scrolling.
 * Axe summaries go to proof/M2/play/ui/; screenshots to proof/M2/play/ui/work/,
 * which stays local (one contact sheet per round is committed). Pixel
 * comparison is deferred (founder ruling 2026-12-08): this is a smoke check.
 *
 * Needs phase 2 (app/globals.css importing lib/design/system.css, plus
 * postcss.config.mjs). Without it the page is unstyled, the gallery and the
 * notice both render at every width, and the visibility checks fail.
 * Run after `next build`, under the heavy-job lock:
 *   lockf -k -t 1800 ~/Developer/.farm-bots-heavy.lock npx playwright test e2e/ui/dev-ui.pw.ts
 */

const ROUTE = "/dev/ui";
const PROOF_DIR = path.join(process.cwd(), "proof", "M2", "play", "ui");
/** Raw screenshots: ignored by proof/M2/.gitignore (**\/work/). */
const SHOTS_DIR = path.join(PROOF_DIR, "work");
const HEIGHT_PX = 900;
const SUPPORTED_WIDTHS_PX = [1024, 1440, 1920] as const;
const NARROW_WIDTH_PX = 800;
const HTTP_OK = 200;

interface OpenedPage {
  readonly context: BrowserContext;
  readonly page: Page;
  /** Uncaught page errors and console errors, in order. */
  readonly errors: readonly string[];
}

async function openDevUi(browser: Browser, baseURL: string, width: number): Promise<OpenedPage> {
  const context = await browser.newContext({ baseURL, viewport: { width, height: HEIGHT_PX } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  const response = await page.goto(ROUTE, { waitUntil: "load" });
  if (!response) throw new Error(`${ROUTE} returned no response`);
  expect(response.status(), `${ROUTE} must be served (app/dev/layout.tsx hides it on Vercel production only)`).toBe(HTTP_OK);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  return { context, page, errors };
}

const galleryHeading = (page: Page) => page.getByRole("heading", { level: 1, name: GALLERY_COPY.heading });
const noticeHeading = (page: Page) => page.getByRole("heading", { level: 1, name: UI_COPY.notice.title });

/** How far the page scrolls sideways, in CSS px; 0 when it fits the window. */
const sidewaysOverflowPx = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Saves the screenshot under proof/M2/play/ui/work/ and the axe summary under proof/M2/play/ui/, and attaches the summary. */
async function record(page: Page, name: string): Promise<AxeSummary> {
  await page.screenshot({ path: path.join(SHOTS_DIR, `${name}.png`), fullPage: true, animations: "disabled" });
  const axe = await runAxe(page);
  const body = JSON.stringify(axe, null, 2);
  writeFileSync(path.join(PROOF_DIR, `${name}-axe.json`), `${body}\n`);
  await test.info().attach(`${name}-axe.json`, { body, contentType: "application/json" });
  return axe;
}

async function expectCleanPage(opened: OpenedPage, axe: AxeSummary): Promise<void> {
  const violations = axe.rules.join("; ") || "none";
  expect.soft(axe.critical, `critical axe violations: ${violations}`).toBe(0);
  expect.soft(axe.serious, `serious axe violations: ${violations}`).toBe(0);
  expect.soft(await sidewaysOverflowPx(opened.page), "the page scrolls sideways").toBeLessThanOrEqual(0);
  expect.soft(opened.errors, "page or console errors").toEqual([]);
}

test.beforeAll(() => {
  mkdirSync(PROOF_DIR, { recursive: true });
});

for (const width of SUPPORTED_WIDTHS_PX) {
  test(`/dev/ui at ${width} px shows the gallery, passes axe and fits the window`, async ({ browser, baseURL }) => {
    if (!baseURL) throw new Error("playwright.config.ts sets no baseURL");
    const opened = await openDevUi(browser, baseURL, width);
    try {
      await expect(galleryHeading(opened.page)).toBeVisible();
      await expect(noticeHeading(opened.page)).toBeHidden();
      await expectCleanPage(opened, await record(opened.page, `dev-ui-${width}`));
    } finally {
      await opened.context.close();
    }
  });
}

test(`/dev/ui at ${NARROW_WIDTH_PX} px shows only the narrow-window notice and passes axe`, async ({ browser, baseURL }) => {
  if (!baseURL) throw new Error("playwright.config.ts sets no baseURL");
  const opened = await openDevUi(browser, baseURL, NARROW_WIDTH_PX);
  try {
    await expect(noticeHeading(opened.page)).toBeVisible();
    await expect(galleryHeading(opened.page)).toBeHidden();
    await expectCleanPage(opened, await record(opened.page, `dev-ui-${NARROW_WIDTH_PX}-notice`));
  } finally {
    await opened.context.close();
  }
});
