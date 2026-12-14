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
 * performance are kept, pixel regression is deferred). Per route, fresh loads:
 * - at the Playwright project's width (1024x768, 1440x900 or 1920x1080, the
 *   desktop widths of the proof gate, founder ruling 2026-12-12): HTTP 200; axe
 *   on the WCAG 2.2 AA rules (WCAG22_AA_TAGS) with 0 critical and 0 serious
 *   (incomplete never fails); no horizontal overflow; one Tab, and if anything
 *   takes focus, a visible focus indicator of at least 2 px;
 * - in the w1440 project only, 1440x900 under reduced motion: no running
 *   animation that never ends, and proof/M2/play/qa/work/screens/smoke-<slug>.jpg
 *   (local only; one contact sheet per round is committed);
 * - in the w1440 project only, 800x600: [data-fb-notice="narrow-viewport"] shown
 *   exactly when the route says so.
 * Each load idles 2 s after `load`. Console errors and page errors count from
 * navigation until the context closes, on every load, and must be 0.
 * Run after `next build`, under the heavy-job lock:
 *   lockf -k -t 1800 ~/Developer/.farm-bots-heavy.lock npx playwright test e2e/qa/smoke.pw.ts
 */

/** The main load's viewport when a run sets no project viewport. */
const DEFAULT_MAIN_VIEWPORT = { width: 1024, height: 768 };
/** The project that also runs the fixed-width checks (the reduced-motion screenshot and the 800 px notice). */
const FIXED_WIDTH_PROJECT = "w1440";

/**
 * Known-red axe violations (coordinator ruling 2026-12-13), never a skip. Every check still runs, and the route
 * still fails on any other critical or serious violation. When the known one appears, it is excused and recorded
 * as a "known-red" annotation with its reason. It does not appear on every load: v1's Run button counts only once
 * the objective list has loaded and enabled it.
 */
const KNOWN_RED: Readonly<Record<string, { readonly rule: string; readonly reason: string }>> = {
  "/classic": {
    rule: "serious: color-contrast (1)",
    reason:
      "v1's Run button is white on #E0653C, 3.44:1 against the 4.5:1 that axe's color-contrast rule needs. v1 is replaced at the cutover, so it gets no fix (coordinator ruling 2026-12-13).",
  },
};
const SCREENSHOT_VIEWPORT = { width: 1440, height: 900 };
const NARROW_VIEWPORT = { width: 800, height: 600 };
const IDLE_MS = 2_000;
/** Lets a focus ring finish its transition (the click-feel spring is 150 ms) before it is measured. */
const FOCUS_SETTLE_MS = 300;
const JPEG_QUALITY = 80;
const SCREENS = path.join(process.cwd(), "proof", "M2", "play", "qa", "work", "screens");

/** The Playwright project's viewport (playwright.config.ts projects), else 1024x768. */
function mainViewport(): { width: number; height: number } {
  return test.info().project.use.viewport ?? DEFAULT_MAIN_VIEWPORT;
}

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

/** At the project's width: status, axe, overflow and the focus indicator. */
async function checkMain(browser: Browser, baseURL: string, route: SmokeRoute, errors: string[]): Promise<MainResult> {
  const viewport = mainViewport();
  const options: LoadOptions = { viewport, reducedMotion: "no-preference" };
  return withRoute(browser, baseURL, route, options, errors, async (page, status) => {
    expect(status, `HTTP status of ${route.path}`).toBe(200);
    const axe = await runAxe(page, { tags: WCAG22_AA_TAGS });
    const knownRed = KNOWN_RED[route.path];
    const excused = knownRed !== undefined && axe.rules.includes(knownRed.rule) ? 1 : 0;
    if (excused > 0 && knownRed !== undefined) {
      test.info().annotations.push({ type: "known-red", description: `${knownRed.rule}: ${knownRed.reason}` });
    }
    expect.soft(axe.critical, `critical axe violations: ${axe.rules.join("; ")}`).toBe(0);
    expect.soft(axe.serious - excused, `serious axe violations: ${axe.rules.join("; ")}`).toBe(0);
    const overflow = judgeOverflow(
      await page.evaluate(() => {
        const scroller = document.scrollingElement ?? document.documentElement;
        return { scrollWidth: scroller.scrollWidth, clientWidth: scroller.clientWidth };
      }),
    );
    const where = `${viewport.width}x${viewport.height}`;
    expect.soft(overflow.pass, `horizontal overflow of ${overflow.overflowPx} px at ${where}`).toBe(true);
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
    const fixedWidth = test.info().project.name === FIXED_WIDTH_PROJECT;
    const motion = fixedWidth ? await checkReducedMotion(browser, baseURL, route, errors) : null;
    const narrowNoticeShown = fixedWidth ? await checkNarrow(browser, baseURL, route, errors) : null;
    const result = { route, project: test.info().project.name, ...main, motion, narrowNoticeShown, errors };
    await test.info().attach(`smoke-${slugFromPath(route.path)}.json`, {
      body: JSON.stringify(result, null, 2),
      contentType: "application/json",
    });
    expect.soft(errors, "console errors and page errors").toEqual([]);
  });
}
