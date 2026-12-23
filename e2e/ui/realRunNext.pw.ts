import { expect, test, type Page, type Request, type Response } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { KIT_COPY, goalName, xpGain } from "../../components/screens/kit/copy";
import { KIT_ISLAND_COPY } from "../../components/screens/kitIsland/copy";
import { RESULTS_DELAY_MS } from "../../components/screens/kitIsland/useResultsDelay";
import { islandSceneLabel } from "../../components/world/worldStrings";
import { runNote } from "../../lib/client/runNote";
import { topBar } from "../../lib/client/saveReadouts";
import type { RunResponseV2 } from "../../lib/runner/contract";
import { createEmptySave, parseSave } from "../../lib/save/schema";
import { newSaveId } from "../../lib/save/storage";
import { SAVE_KEY, type Save } from "../../lib/save/types";
import { WEB_VITALS_VERSION, collectVitals, installVitals } from "../qa/lib/vitals";

/**
 * Next challenge on /island/home-farm with real runs (founder rulings 2026-12-13, lines 120, 123 and 125), on the
 * live kit and this machine's JDK 17 (LocalRunner), as e2e/ui/realRun.pw.ts:
 * (a) First Sprout passes; Next challenge opens Store the Reading in place: its goal on the sign (focused, named
 *     "Goal: ..."), its starter in the editor, ?challenge=store-the-reading, the island's canvas the same element.
 *     Store the Reading passes with its reference; a reload still opens it, on the submitted code. After each pass
 *     the top bar's level, XP and coins match the save, and the sheet's chip shows the XP the pass paid (item 4).
 * (b) A method challenge (?challenge=split-the-harvest) passes: the Run plank shows Running until the reply lands
 *     (the request is held for the shot, taken once the clipboard has folded away), the card opens 2.8 s after the
 *     result, with no Time row and no call.
 * (c) The island's last challenge (test-the-packer) passes: its card has no Next challenge.
 * (d) CLS with a save that has First Sprout passed, on the bare address (the kit switches to Store the Reading
 *     when the save is read): the number goes to <width>-next-d-cls.json; it must stay under 0.1.
 * Needs FARM_BOTS_RUNNER=local, after `next build`:
 *   FARM_BOTS_RUNNER=local heavy.sh 1800 npx playwright test e2e/ui/realRunNext.pw.ts --project=w1440
 */
const ROUTE = "/island/home-farm";
const SHOTS_DIR = path.join(process.cwd(), "proof", "M2", "play", "ui", "work", "real");
const OBJECTIVES = path.join(process.cwd(), "content", "islands", "home-farm", "objectives");
/** e2e/ui/realRun.pw.ts: the world's first frame, the camera's glide, Monaco's load, one real run. */
const WORLD_TIMEOUT_MS = 90_000;
const GLIDE_SETTLE_MS = 5_000;
const EDITOR_TIMEOUT_MS = 30_000;
const RUN_TIMEOUT_MS = 90_000;
/** e2e/ui/realRun.pw.ts: a replay's running shot is timed from the reply's arrival. */
const RUNNING_SHOT_AFTER_REPLY_MS = 450;
/** The card's delay is timed from the result; a method challenge's one-frame replay and the browser's reading of the reply come first. */
const CARD_DELAY_SLACK_MS = 1_500;
const CLS_BUDGET = 0.1;
/** What (d) measures, as it measures it (e2e/qa/lib/vitals.ts VITALS_METHOD is the throttled method of the vitals spec). */
const CLS_METHOD =
  `web-vitals ${WEB_VITALS_VERSION} CLS (installed IIFE build, reportAllChanges); headless Chrome, no CPU throttling ` +
  "(CLS measures layout, not speed); pending reports flushed at read-out by a stubbed visibilitychange to hidden";
const CANVAS_MARK = "__fbNextMark";

const program = (id: string, part: "solution" | "starter"): string => readFileSync(path.join(OBJECTIVES, id, part, "Strategy.java"), "utf8");
const goalOf = (id: string): string => (JSON.parse(readFileSync(path.join(OBJECTIVES, id, "spec.json"), "utf8")) as { goal: string }).goal.trim();
const status = (page: Page) => page.locator('[data-kit-part="card"] [role="status"]');
const results = (page: Page) => page.locator('[data-kit-part="results"]');
const editorHost = (page: Page) => page.locator('[data-kit-part="card"] [data-kit="code-wrap"]');
const plank = (page: Page) => page.locator('[data-kit-part="run"] button');
const islandCanvas = (page: Page) => page.getByRole("application", { name: islandSceneLabel("Home Farm") }).locator("canvas").first();
const isRunPost = (request: Request): boolean => request.url().endsWith("/api/run") && request.method() === "POST";

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function shot(page: Page, name: string): Promise<void> {
  await page.mouse.move(720, 120);
  await page.screenshot({ path: path.join(SHOTS_DIR, `${page.viewportSize()?.width ?? 0}-${name}.png`) });
}

/** Letters and digits only: the editor's view lines carry Monaco's indentation and wrap long lines. */
const squeezed = (code: string): string => code.replace(/\s+/g, "");

async function openIsland(page: Page, query = ""): Promise<void> {
  await page.goto(`${ROUTE}${query}`);
  await expect(page.getByRole("application", { name: islandSceneLabel("Home Farm") })).toHaveAttribute("aria-busy", "false", { timeout: WORLD_TIMEOUT_MS });
  await page.waitForTimeout(GLIDE_SETTLE_MS);
  await expect(status(page)).toHaveText(KIT_ISLAND_COPY.statusReady);
}

/** e2e/ui/realRun.pw.ts typeCode: select all, delete, each line with Monaco's indentation, then what it closed after the caret goes. */
async function typeCode(page: Page, code: string): Promise<void> {
  await editorHost(page).hover();
  const editor = editorHost(page).locator(".monaco-editor");
  await expect(editor).toBeVisible({ timeout: EDITOR_TIMEOUT_MS });
  await editor.locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  for (const [index, line] of code.replace(/\n+$/, "").split("\n").entries()) {
    if (index > 0) await page.keyboard.press("Enter");
    await page.keyboard.type(line.trimStart());
  }
  await page.keyboard.press(process.platform === "darwin" ? "Meta+Shift+ArrowDown" : "Control+Shift+End");
  await page.keyboard.press("Delete");
}

/** The editor's text as it shows, top line first (e2e/ui/realRun.pw.ts editorText). */
async function editorText(page: Page): Promise<string> {
  return editorHost(page)
    .locator(".view-line")
    .evaluateAll((nodes) =>
      nodes
        .map((node) => ({ top: Number.parseFloat((node as HTMLElement).style.top), text: (node.textContent ?? "").replace(/ /g, " ") }))
        .sort((a, b) => a.top - b.top)
        .map((line) => line.text)
        .join(""),
    );
}

/** The code on the clipboard: the textarea over the static view until Monaco has loaded, then the editor's lines. */
async function codeShown(page: Page): Promise<string> {
  const typeAhead = editorHost(page).locator('textarea[class*="typeInput"]');
  return (await typeAhead.count()) > 0 ? typeAhead.inputValue() : editorText(page);
}

/** Presses Run and gives the reply once it lands; the note must be a pass (a loaded machine can answer time_limit). */
async function runToPass(page: Page): Promise<{ readonly response: RunResponseV2; readonly at: number }> {
  const replied = page.waitForResponse((response: Response) => isRunPost(response.request()), { timeout: RUN_TIMEOUT_MS });
  await plank(page).click();
  const response = (await (await replied).json()) as RunResponseV2;
  const at = Date.now();
  const note = runNote(response);
  expect(note.kind, `the run did not pass (status ${response.status}): ${note.kind === "not-yet" ? note.line : note.kind}`).toBe("passed");
  return { response, at };
}

/** Waits, frame by frame, for the card to open; gives the time it opened. */
async function cardOpened(page: Page): Promise<number> {
  await page.waitForFunction(() => document.querySelector('[data-kit-part="results"]')?.hasAttribute("inert") === false, null, { polling: "raf", timeout: RUN_TIMEOUT_MS });
  const at = Date.now();
  await expect(results(page).locator("li").last()).toHaveClass(/is-in/);
  return at;
}

/** The save in browser storage, or null before the first write. */
async function storedSave(page: Page): Promise<Save | null> {
  const text = await page.evaluate((key) => window.localStorage.getItem(key), SAVE_KEY);
  return text === null ? null : (JSON.parse(text) as Save);
}

/** The top bar's level sign and coins read what the save holds (lib/client/saveReadouts.ts topBar), once the fill has played. */
async function expectTopBar(page: Page, save: Save): Promise<void> {
  const bar = topBar(save);
  if (bar === null) throw new Error("no top bar for a loaded save");
  const xp = bar.needed === 0 ? KIT_COPY.topLevel : `${bar.into} of ${bar.needed} XP`;
  await expect(page.getByRole("group", { name: `Level ${bar.level}, ${xp}` })).toBeVisible();
  await expect(page.getByRole("group", { name: `${KIT_COPY.coins}: ${bar.coins.toLocaleString("en-US")}` })).toBeVisible();
}

/** The clipboard folds away when a run starts: waits until it is folded and its slide has finished. */
async function clipboardFolded(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const parts = [document.querySelector('[data-kit-part="card"]'), document.querySelector('[data-kit-part="cardTab"]')];
      if (parts.some((part) => part === null) || parts[0]?.hasAttribute("inert") !== true) return false;
      return parts.every((part) => part?.getAnimations().every((animation) => animation.playState !== "running") === true);
    },
    null,
    { polling: "raf", timeout: 10_000 },
  );
}

const sheetButtons = async (page: Page): Promise<string[]> => (await results(page).getByRole("button").allTextContents()).map((text) => text.trim());

test.beforeAll(() => {
  if (process.env.FARM_BOTS_RUNNER !== "local") {
    throw new Error("e2e/ui/realRunNext.pw.ts runs real code: start it with FARM_BOTS_RUNNER=local so next start uses the LocalRunner.");
  }
  mkdirSync(SHOTS_DIR, { recursive: true });
});

test("(a) Next challenge opens Store the Reading in place after First Sprout passes; it passes too and survives a reload", async ({ page }) => {
  test.setTimeout(420_000);
  const errors = collectErrors(page);
  const goal = goalOf("store-the-reading");
  await openIsland(page);
  const xpBefore = (await storedSave(page))?.xp.total ?? 0;
  await typeCode(page, program("first-sprout", "solution"));
  await runToPass(page);
  await cardOpened(page);
  expect(await sheetButtons(page)).toEqual([KIT_ISLAND_COPY.nextChallenge, KIT_COPY.runAgain, KIT_COPY.close]);
  const afterSprout = await storedSave(page);
  if (afterSprout === null) throw new Error("the pass left no save in browser storage");
  const paid = afterSprout.xp.total - xpBefore;
  expect(paid, "a first pass pays XP").toBeGreaterThan(0);
  await expect(results(page).getByText(xpGain(paid), { exact: true })).toBeVisible();
  await expectTopBar(page, afterSprout);
  await shot(page, "next-a1-card");
  await islandCanvas(page).evaluate((canvas, mark) => Reflect.set(canvas, mark, true), CANVAS_MARK);

  await results(page).getByRole("button", { name: KIT_ISLAND_COPY.nextChallenge }).click();
  const sign = page.getByRole("group", { name: goalName(goal) });
  await expect(sign).toBeFocused();
  await expect(sign).toContainText(goal);
  await expect(results(page)).toHaveAttribute("inert");
  await expect(status(page)).toHaveText(KIT_ISLAND_COPY.statusReady);
  expect(new URL(page.url()).searchParams.get("challenge")).toBe("store-the-reading");
  await expect.poll(async () => squeezed(await editorText(page))).toBe(squeezed(program("store-the-reading", "starter")));
  expect(await islandCanvas(page).evaluate((canvas, mark) => Reflect.get(canvas, mark) === true && canvas.isConnected, CANVAS_MARK), "the island's canvas was replaced").toBe(true);
  await shot(page, "next-a2-after-next");

  await typeCode(page, program("store-the-reading", "solution"));
  await runToPass(page);
  await page.waitForTimeout(RUNNING_SHOT_AFTER_REPLY_MS);
  await expect(status(page)).toHaveText(KIT_ISLAND_COPY.statusRunning);
  await shot(page, "next-a3-running");
  await cardOpened(page);
  await expect(status(page)).toHaveText(KIT_ISLAND_COPY.statusPassed);
  const afterReading = await storedSave(page);
  if (afterReading === null) throw new Error("the pass left no save in browser storage");
  await expectTopBar(page, afterReading);
  await shot(page, "next-a4-passed");

  await page.reload();
  await expect(page.getByRole("application", { name: islandSceneLabel("Home Farm") })).toHaveAttribute("aria-busy", "false", { timeout: WORLD_TIMEOUT_MS });
  await expect(page.getByRole("group", { name: goalName(goal) })).toBeVisible();
  expect(new URL(page.url()).searchParams.get("challenge")).toBe("store-the-reading");
  // Unchanged by the reload: the top bar still reads the save, and the editor opens on the submitted reference.
  await expectTopBar(page, afterReading);
  await expect.poll(async () => squeezed(await codeShown(page))).toBe(squeezed(program("store-the-reading", "solution")));
  await shot(page, "next-a5-reload");
  expect(errors, "page or console errors").toEqual([]);
});

test("(b) a method challenge: Running until the reply lands, the card 2.8 s after the result, no Time row, no call shown", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await openIsland(page, "?challenge=split-the-harvest");
  await typeCode(page, program("split-the-harvest", "solution"));
  // The request waits here until the Running shot is taken, so the shot cannot race a fast local run.
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/run", async (route) => {
    await held;
    await route.continue();
  });
  const passed = runToPass(page);
  await expect(plank(page)).toHaveAttribute("data-state", "running");
  await clipboardFolded(page);
  await shot(page, "next-b1-method-running");
  release();
  const { response, at } = await passed;
  const delay = (await cardOpened(page)) - at;
  const call = response.run?.call ?? null;
  if (call === null) throw new Error("split-the-harvest's reply carries no visible call");
  const width = page.viewportSize()?.width ?? 0;
  writeFileSync(path.join(SHOTS_DIR, `${width}-next-b-method.txt`), `card opened ${delay} ms after the reply; call ${call.method}(${call.args.join(", ")}) returned ${call.returned}\n`);
  expect(delay, "the card opened before the celebration's 2.8 s").toBeGreaterThanOrEqual(RESULTS_DELAY_MS);
  expect(delay, "the card opened late").toBeLessThan(RESULTS_DELAY_MS + CARD_DELAY_SLACK_MS);
  await expect(results(page).getByText(KIT_ISLAND_COPY.steps, { exact: true })).toHaveCount(0);
  const cases = response.verdict?.cases;
  if (cases === undefined) throw new Error("a passed run came back without a verdict");
  await expect(results(page).getByText(`${cases.passed} of ${cases.total}`, { exact: true })).toBeVisible();
  // No element shows the call or what it returned (founder ruling): the card names neither the method nor the call.
  await expect(results(page)).not.toContainText(call.method);
  await shot(page, "next-b2-method-card");
  expect(errors, "page or console errors").toEqual([]);
});

test("(c) the island's last challenge: test-the-packer's card has no Next challenge", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await openIsland(page, "?challenge=test-the-packer");
  await typeCode(page, program("test-the-packer", "solution"));
  await runToPass(page);
  await cardOpened(page);
  expect(await sheetButtons(page)).toEqual([KIT_COPY.runAgain, KIT_COPY.close]);
  await shot(page, "next-c-last-card");
  expect(errors, "page or console errors").toEqual([]);
});

/** A fresh save with First Sprout passed once, checked by the save's own parser before the page sees it. */
function savedFirstSprout(): string {
  const now = Date.now();
  const empty = createEmptySave(newSaveId(), now);
  const pass = { at: now, codeHash: "0123456789abcdef", seed: 1, assisted: false, credited: true };
  const firstSprout = { status: "passed", passes: [pass], failedRuns: 0, lastRunHash: null, solutionUnlocked: false, assistNext: false };
  const save = { ...empty, progress: { ...empty.progress, objectives: { "first-sprout": firstSprout } } };
  const parsed = parseSave(save);
  if (!parsed.ok) throw new Error(`the seeded save does not parse: ${parsed.error.message}`);
  return JSON.stringify(parsed.value);
}

test("(d) CLS stays under 0.1 when a returning player's bare address switches to Store the Reading", async ({ browser, baseURL }) => {
  test.setTimeout(240_000);
  const viewport = test.info().project.use.viewport ?? { width: 1440, height: 900 };
  const context = await browser.newContext({ baseURL, viewport });
  try {
    await context.addInitScript(({ key, text }) => window.localStorage.setItem(key, text), { key: SAVE_KEY, text: savedFirstSprout() });
    await installVitals(context);
    const page = await context.newPage();
    const errors = collectErrors(page);
    await openIsland(page);
    await expect(page.getByRole("group", { name: goalName(goalOf("store-the-reading")) })).toBeVisible();
    expect(new URL(page.url()).search, "the bare address stays bare").toBe("");
    const vitals = await collectVitals(page);
    const record = { route: ROUTE, seeded: "first-sprout passed", cls: vitals.cls, cpuSlowdown: "none", method: CLS_METHOD };
    writeFileSync(path.join(SHOTS_DIR, `${viewport.width}-next-d-cls.json`), `${JSON.stringify(record, null, 2)}\n`);
    expect(vitals.cls ?? 0, "CLS").toBeLessThan(CLS_BUDGET);
    expect(errors, "page or console errors").toEqual([]);
  } finally {
    await context.close();
  }
});
