import { test, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import path from "node:path";
import { runAxe, WCAG22_AA_TAGS, type AxeSummary } from "./lib/axe";
import {
  NARROW_NOTICE_SELECTOR,
  judgeFocusIndicator,
  judgeOverflow,
  runningInfiniteAnimations,
  slugFromPath,
  type AnimationInfo,
  type FocusJudgement,
  type FocusStyle,
  type OverflowJudgement,
} from "./lib/smoke";
import { ROUTES, type SmokeRoute } from "./routes";

/**
 * One cheap, uniform smoke check per route in routes.ts (founder ruling
 * 2026-12-08, breadth-first: keyboard, contrast, reduced motion and basic
 * performance are kept, pixel regression is deferred). Per route, three fresh loads:
 * - 1024x768: HTTP 200; axe on the WCAG 2.2 AA rules (WCAG22_AA_TAGS) with 0
 *   critical and 0 serious (incomplete never fails); no horizontal overflow;
 *   one Tab, and if anything takes focus, a visible focus indicator of at
 *   least 2 px;
 * - 1440x900 under reduced motion: no running animation that never ends, and
 *   proof/M2/play/qa/screens/smoke-<slug>.jpg;
 * - 800x600: [data-fb-notice="narrow-viewport"] shown exactly when the route says so.
 * Each load idles 2 s after `load`. Console errors and page errors count from
 * navigation until the context closes, on all three loads, and must be 0.
 * Run after `next build`, under the heavy-job lock:
 *   lockf -k -t 1800 /Users/ps/Developer/.farm-bots-heavy.lock npx playwright test e2e/qa/smoke.pw.ts
 */

const MAIN_VIEWPORT = { width: 1024, height: 768 };
const SCREENSHOT_VIEWPORT = { width: 1440, height: 900 };
const NARROW_VIEWPORT = { width: 800, height: 600 };
const IDLE_MS = 2_000;
/** Lets a focus ring finish its transition (the click-feel spring is 150 ms) before it is measured. */
const FOCUS_SETTLE_MS = 300;
const JPEG_QUALITY = 80;
const SCREENS = path.join(process.cwd(), "proof", "M2", "play", "qa", "screens");

interface LoadOptions {
  viewport: { width: number; height: number };
  reducedMotion: "reduce" | "no-preference";
}

/**
 * Loads the route in a fresh context, collecting console and page errors into
 * `errors`, idles, runs `check`, and always closes the context.
 */
async function withRoute<T>(
  browser: Browser,
  baseURL: string,
  route: SmokeRoute,
  options: LoadOptions,
  errors: string[],
  check: (page: Page, status: number | null) => Promise<T>,
): Promise<T> {
  const context: BrowserContext = await browser.newContext({ baseURL, ...options });
  try {
    const page = await context.newPage();
    const where = `${options.viewport.width}x${options.viewport.height}`;
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(`${where} console: ${message.text()}`);
    });
    page.on("pageerror", (error) => errors.push(`${where} page error: ${String(error)}`));
    const response = await page.goto(route.path, { waitUntil: "load" });
    await page.waitForTimeout(IDLE_MS);
    return await check(page, response?.status() ?? null);
  } finally {
    await context.close();
  }
}

/** Presses Tab once and reads the focused element's computed ring; null when nothing takes focus. */
async function tabFocus(page: Page): Promise<{ element: string; style: FocusStyle } | null> {
  await page.keyboard.press("Tab");
  await page.waitForTimeout(FOCUS_SETTLE_MS);
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) return null;
    const css = getComputedStyle(el);
    const classes = typeof el.className === "string" ? el.className.trim().split(/\s+/).filter(Boolean) : [];
    const element = [el.tagName.toLowerCase(), el.id ? `#${el.id}` : "", ...classes.map((c) => `.${c}`)].join("");
    return {
      element,
      style: {
        outlineStyle: css.outlineStyle,
        outlineWidth: css.outlineWidth,
        outlineColor: css.outlineColor,
        boxShadow: css.boxShadow,
      },
    };
  });
}

interface MainResult {
  status: number | null;
  axe: AxeSummary;
  overflow: OverflowJudgement;
  focus: (FocusJudgement & { element: string }) | null;
}

/** 1024x768: status, axe, overflow and the focus indicator. */
async function checkMain(browser: Browser, baseURL: string, route: SmokeRoute, errors: string[]): Promise<MainResult> {
  const options: LoadOptions = { viewport: MAIN_VIEWPORT, reducedMotion: "no-preference" };
  return withRoute(browser, baseURL, route, options, errors, async (page, status) => {
    expect(status, `HTTP status of ${route.path}`).toBe(200);
    const axe = await runAxe(page, { tags: WCAG22_AA_TAGS });
    expect.soft(axe.critical, `critical axe violations: ${axe.rules.join("; ")}`).toBe(0);
    expect.soft(axe.serious, `serious axe violations: ${axe.rules.join("; ")}`).toBe(0);
    const overflow = judgeOverflow(
      await page.evaluate(() => {
        const scroller = document.scrollingElement ?? document.documentElement;
        return { scrollWidth: scroller.scrollWidth, clientWidth: scroller.clientWidth };
      }),
    );
    expect.soft(overflow.pass, `horizontal overflow of ${overflow.overflowPx} px at 1024x768`).toBe(true);
    const focused = await tabFocus(page);
    const focus = focused ? { element: focused.element, ...judgeFocusIndicator(focused.style) } : null;
    if (focus) {
      const seen = `outline ${focus.outlinePx} px, box-shadow ring ${focus.boxShadowPx} px`;
      expect.soft(focus.visible, `focus indicator on ${focus.element} after one Tab: ${seen}`).toBe(true);
    }
    return { status, axe, overflow, focus };
  });
}

/** 1440x900 under reduced motion: no endless animation runs; saves the screenshot. */
async function checkReducedMotion(
  browser: Browser,
  baseURL: string,
  route: SmokeRoute,
  errors: string[],
): Promise<{ endless: string[]; screenshot: string }> {
  const options: LoadOptions = { viewport: SCREENSHOT_VIEWPORT, reducedMotion: "reduce" };
  return withRoute(browser, baseURL, route, options, errors, async (page) => {
    const animations: AnimationInfo[] = await page.evaluate(() =>
      document.getAnimations().map((animation) => ({
        name:
          animation instanceof CSSAnimation
            ? animation.animationName
            : animation instanceof CSSTransition
              ? `transition of ${animation.transitionProperty}`
              : animation.id || "unnamed Web Animation",
        playState: animation.playState,
        infinite: animation.effect?.getComputedTiming().iterations === Infinity,
      })),
    );
    const endless = runningInfiniteAnimations(animations);
    expect.soft(endless, "endless animations running under reduced motion").toEqual([]);
    const screenshot = path.join(SCREENS, `smoke-${slugFromPath(route.path)}.jpg`);
    await page.screenshot({ path: screenshot, type: "jpeg", quality: JPEG_QUALITY, animations: "disabled", caret: "hide" });
    return { endless, screenshot: path.relative(process.cwd(), screenshot) };
  });
}

/** 800x600: the narrow-viewport notice shows exactly when the route says it should. */
async function checkNarrow(browser: Browser, baseURL: string, route: SmokeRoute, errors: string[]): Promise<boolean> {
  const options: LoadOptions = { viewport: NARROW_VIEWPORT, reducedMotion: "no-preference" };
  return withRoute(browser, baseURL, route, options, errors, async (page) => {
    const shown = (await page.locator(NARROW_NOTICE_SELECTOR).filter({ visible: true }).count()) > 0;
    expect.soft(shown, `${NARROW_NOTICE_SELECTOR} shown at 800x600`).toBe(route.narrowNotice);
    return shown;
  });
}

for (const route of ROUTES) {
  test(`smoke ${route.path} (${route.kind})`, async ({ browser, baseURL }) => {
    if (!baseURL) throw new Error("playwright.config.ts sets no baseURL");
    const errors: string[] = [];
    const main = await checkMain(browser, baseURL, route, errors);
    const motion = await checkReducedMotion(browser, baseURL, route, errors);
    const narrowNoticeShown = await checkNarrow(browser, baseURL, route, errors);
    const result = { route, ...main, ...motion, narrowNoticeShown, errors };
    await test.info().attach(`smoke-${slugFromPath(route.path)}.json`, {
      body: JSON.stringify(result, null, 2),
      contentType: "application/json",
    });
    expect.soft(errors, "console errors and page errors").toEqual([]);
  });
}
