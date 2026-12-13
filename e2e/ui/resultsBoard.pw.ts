import { expect, test, type Page, type Request } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { KIT_COPY, TIME_OPTIONS } from "../../components/screens/kit/copy";
import { islandSceneLabel } from "../../components/world/worldStrings";
import { runNote } from "../../lib/client/runNote";
import type { RunResponseV2, VisibleCall } from "../../lib/runner/contract";
import { runAxe, WCAG22_AA_TAGS } from "../qa/lib/axe";

/**
 * The results board on trial (founder answer line 128; ?board=stage and ?board=sheet) on the real route, with
 * real runs (LocalRunner): Split the Harvest in its three states per look, at 1440 x 900 and DPR 2. Ready is
 * before any run (the starter's first method, no values). Not yet is the starter as it is (fullBaskets returns
 * 0). Passed is the reference solution, pasted. Each state is checked against the reply, scanned by axe
 * (WCAG 2.2 AA) inside the board, and photographed into proof/M2/play/ui/work/board/, with the two replies'
 * status and visible call beside the pictures. So that the six pictures share one framing and one light, the
 * page runs under reduced motion (the camera opens on its home view at once instead of gliding in) and the sky
 * is set to Golden hour, which stops the day cycle (the Sky popover). The board itself has no motion.
 * Needs FARM_BOTS_RUNNER=local, after `next build`:
 *   env -u VERCEL FARM_BOTS_RUNNER=local PLAYWRIGHT_PORT=3013 heavy.sh 1800 npx playwright test e2e/ui/resultsBoard.pw.ts --project=w1440
 */
const ROUTE = "/island/home-farm?challenge=split-the-harvest";
const OBJECTIVE_DIR = path.join(process.cwd(), "content", "islands", "home-farm", "objectives", "split-the-harvest");
const SOLUTION = readFileSync(path.join(OBJECTIVE_DIR, "solution", "Strategy.java"), "utf8").replace(/\n+$/, "");
const SHOTS_DIR = path.join(process.cwd(), "proof", "M2", "play", "ui", "work", "board");
const WORLD_TIMEOUT_MS = 90_000;
const EDITOR_TIMEOUT_MS = 30_000;
const RUN_TIMEOUT_MS = 90_000;
const PASTE_TIMEOUT_MS = 5_000;
const CARD_TIMEOUT_MS = 15_000;
const BOARD = '[data-kit-part="board"]';
const GOLDEN_HOUR = TIME_OPTIONS[0].label;
const XP_CHIP = /^\+\d+ XP$/;
const VARIANTS = ["stage", "sheet"] as const;

const board = (page: Page) => page.locator(BOARD);
const editorHost = (page: Page) => page.locator('[data-kit-part="card"] [data-kit="code-wrap"]');
const plank = (page: Page) => page.locator('[data-kit-part="run"] button');
const isRunPost = (request: Request): boolean => request.url().endsWith("/api/run") && request.method() === "POST";
const javaCall = (call: VisibleCall): string => `${call.method}(${call.args.join(", ")})`;

interface MonacoGlobal {
  readonly editor: { getEditors(): readonly { hasTextFocus(): boolean; getValue(): string }[] };
}

async function open(page: Page, variant: string): Promise<void> {
  await page.goto(`${ROUTE}&board=${variant}`);
  await expect(page.getByRole("application", { name: islandSceneLabel("Home Farm") })).toHaveAttribute("aria-busy", "false", { timeout: WORLD_TIMEOUT_MS });
}

/** Golden hour from the Sky popover, which also stops the day cycle, then the popover closed again. */
async function holdGoldenHour(page: Page): Promise<void> {
  const skyButton = page.getByRole("button", { name: KIT_COPY.skyButton, exact: true });
  await skyButton.click();
  const panel = page.getByRole("dialog", { name: KIT_COPY.skyDialog });
  await panel.getByRole("radio", { name: GOLDEN_HOUR }).click();
  await expect(panel.getByRole("switch", { name: KIT_COPY.cycleLabel })).toHaveAttribute("aria-checked", "false");
  await skyButton.click();
  await expect(page.locator('[data-kit-part="skyPanel"]')).toHaveAttribute("inert", "");
}

/** Presses Run and gives the reply once it lands, after the plank is free again (the run is over). */
async function run(page: Page): Promise<RunResponseV2> {
  await expect(plank(page)).toHaveAttribute("aria-disabled", "false", { timeout: RUN_TIMEOUT_MS });
  const replied = page.waitForResponse((response) => isRunPost(response.request()), { timeout: RUN_TIMEOUT_MS });
  await plank(page).click();
  return (await (await replied).json()) as RunResponseV2;
}

/** The text of the focused full editor, from its model (the self-hosted Monaco build sets globalThis.monaco); read only. */
async function focusedEditorText(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const monaco = Reflect.get(globalThis, "monaco") as MonacoGlobal | undefined;
    const focused = monaco?.editor.getEditors().find((editor) => editor.hasTextFocus());
    return focused === undefined ? null : focused.getValue();
  });
}

/** Select all, then a paste event into the focused editor input: Monaco's own paste path, no auto-indent. */
async function pasteCode(page: Page, code: string): Promise<void> {
  await editorHost(page).hover();
  const editor = editorHost(page).locator(".monaco-editor");
  await expect(editor).toBeVisible({ timeout: EDITOR_TIMEOUT_MS });
  await editor.locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+A");
  const sent = await page.evaluate((text) => {
    const target = document.activeElement;
    if (target === null || target.closest(".monaco-editor") === null) return false;
    const data = new DataTransfer();
    data.setData("text/plain", text);
    target.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    return true;
  }, code);
  if (!sent) throw new Error("the paste found no focused input inside the full editor");
  await expect.poll(() => focusedEditorText(page), { message: "the editor holds the pasted code exactly", timeout: PASTE_TIMEOUT_MS }).toBe(code);
}

/** axe (WCAG 2.2 AA) inside the board: no critical or serious finding; gives what axe could not decide. */
async function boardAxe(page: Page, state: string): Promise<string[]> {
  const axe = await runAxe(page, { include: BOARD, tags: WCAG22_AA_TAGS });
  expect(axe.critical + axe.serious, `${state}: ${axe.rules.join("; ")}`).toBe(0);
  return axe.incomplete.map((line) => `${state}: ${line}`);
}

async function shot(page: Page, name: string): Promise<void> {
  await page.mouse.move(720, 4);
  await expect(plank(page)).toHaveAttribute("aria-disabled", "false", { timeout: RUN_TIMEOUT_MS });
  await page.screenshot({ path: path.join(SHOTS_DIR, `1440-${name}.png`) });
}

/** The board shows the reply's call exactly, Returned and Expected one above the other, and the state's stamp. */
async function expectCall(page: Page, call: VisibleCall, state: "passed" | "not-yet"): Promise<void> {
  await expect(board(page)).toHaveAttribute("data-state", state);
  await expect(board(page)).toContainText(javaCall(call));
  await expect(board(page).getByTestId("board-returned")).toHaveText(call.returned ?? KIT_COPY.boardNoValue);
  if (call.expected === null) throw new Error("Split the Harvest's visible call carries no expected value");
  await expect(board(page).getByTestId("board-expected")).toHaveText(call.expected);
  await expect(board(page)).toContainText(state === "passed" ? KIT_COPY.boardPassed : KIT_COPY.boardNotYet);
}

function callOf(reply: RunResponseV2, what: string): VisibleCall {
  const call = reply.run?.call ?? null;
  if (call === null) throw new Error(`${what}: the reply (status ${reply.status}) has no visible call`);
  return call;
}

test.use({ deviceScaleFactor: 2, reducedMotion: "reduce" });

test.beforeAll(() => {
  if (process.env.FARM_BOTS_RUNNER !== "local") {
    throw new Error("e2e/ui/resultsBoard.pw.ts runs real code: start it with FARM_BOTS_RUNNER=local so next start uses the LocalRunner.");
  }
  mkdirSync(SHOTS_DIR, { recursive: true });
});

for (const variant of VARIANTS) {
  test(`?board=${variant}: ready, not yet and passed on Split the Harvest, from real runs`, async ({ page }) => {
    test.setTimeout(300_000);
    await open(page, variant);
    await holdGoldenHour(page);
    await expect(board(page)).toHaveAttribute("data-state", "ready");
    await expect(board(page)).toContainText("fullBaskets(crops, basketSize)");
    await expect(board(page)).not.toContainText(KIT_COPY.boardExpected);
    const undecided = await boardAxe(page, "ready");
    await shot(page, `board-${variant}-1-ready`);

    const failing = await run(page);
    expect(runNote(failing).kind, "the starter does not pass").toBe("not-yet");
    const failingCall = callOf(failing, "the starter");
    expect(failingCall.returned, "the starter's fullBaskets returns 0").toBe("0");
    await expectCall(page, failingCall, "not-yet");
    undecided.push(...(await boardAxe(page, "not yet")));
    await shot(page, `board-${variant}-2-not-yet`);

    await pasteCode(page, SOLUTION);
    const passing = await run(page);
    expect(runNote(passing).kind, "the reference solution passes").toBe("passed");
    const passingCall = callOf(passing, "the reference solution");
    expect(passingCall.returned, "the reference returns the expected value").toBe(passingCall.expected);
    await expectCall(page, passingCall, "passed");
    await page.waitForFunction(() => document.querySelector('[data-kit-part="results"]')?.hasAttribute("inert") === false, null, { polling: "raf", timeout: CARD_TIMEOUT_MS });
    await expect(page.locator('[data-kit-part="results"] li').last()).toHaveClass(/is-in/);
    await expect(page.locator('[data-kit-part="results"]').getByText(XP_CHIP), "the pass sheet's XP chip").toBeVisible();
    undecided.push(...(await boardAxe(page, "passed")));
    await shot(page, `board-${variant}-3-passed`);

    const replies = {
      notYet: { status: failing.status, cases: failing.verdict?.cases ?? null, call: failingCall },
      passed: { status: passing.status, cases: passing.verdict?.cases ?? null, call: passingCall },
      axeUndecided: undecided,
    };
    writeFileSync(path.join(SHOTS_DIR, `1440-board-${variant}-replies.json`), `${JSON.stringify(replies, null, 2)}\n`);
  });
}
