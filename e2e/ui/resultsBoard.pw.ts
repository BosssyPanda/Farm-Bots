import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DASH, KIT_COPY } from "../../components/screens/kit/copy";
import { runNote } from "../../lib/client/runNote";
import type { RunResponseV2, VisibleCall } from "../../lib/runner/contract";
import { runAxe, WCAG22_AA_TAGS } from "../qa/lib/axe";
import { challengeCode, holdGoldenHour, holdNextReply, openOnChallenge, pasteCode, plank, pointerAway, runOnce, waitForPassSheet } from "./helpers/kitPage";
import { boardGaps, layoutProblems, measureLayout, partsShown, settledBoxes, type LayoutPart } from "./helpers/layout";

/**
 * The results board, the founder's wooden signboard (answers 2026-12-13, lines 146 and 147), on the real route with
 * real runs (LocalRunner) on Split the Harvest; no reply is made up. At 1440 px, the seven states of its table, each
 * checked against its reply and photographed: ready (before any run), not yet (the starter as it is: fullBaskets
 * returns 0), running (the next run's real reply held back in page.route until the picture is taken, then let
 * through untouched), threw (fullBaskets divides by zero), compile error (a missing semicolon), passed (the reference
 * solution) and Test the Packer's reference (no single right value, so no Expected row). At 1024 and 1920 px, not
 * yet and passed. In not yet and passed, at every width, the board keeps 12 px from every other part and no two parts
 * overlap, by bounding boxes (helpers/layout.ts). Each state is scanned by axe (WCAG 2.2 AA) inside the board.
 * Pictures: proof/M2/play/ui/work/board-final/<width>-<n>-<state>.png, n being the state's place in the table, with
 * the replies and measured gaps beside them (<width>-replies.json). DPR 2; reduced motion, so the camera opens on its
 * home view at once and the pass sheet opens at the result; Golden hour held from the Sky popover (it stops the day
 * cycle). The board itself has no motion. Needs FARM_BOTS_RUNNER=local, after `next build`:
 *   env -u VERCEL FARM_BOTS_RUNNER=local PLAYWRIGHT_PORT=3013 heavy.sh 1800 npx playwright test e2e/ui/resultsBoard.pw.ts
 */
const SHOTS_DIR = path.join(process.cwd(), "proof", "M2", "play", "ui", "work", "board-final");
const SPLIT = "split-the-harvest";
const PACKER = "test-the-packer";
const STARTER = challengeCode(SPLIT, "starter");
const STARTER_RETURN = "        return 0;";
/** Deliberately wrong code, run for real: fullBaskets divides by zero (it throws), or misses its semicolon. */
const THROWS = STARTER.replace(STARTER_RETURN, "        return crops / (basketSize - basketSize);");
const NO_COMPILE = STARTER.replace(STARTER_RETURN, "        return 0");
const METHOD_LINE = "fullBaskets(crops, basketSize)";
const PACKER_METHOD_LINE = "tests(size)";
const STATE_NUMBERS = { ready: 1, running: 2, passed: 3, "not-yet": 4, "compile-error": 5, threw: 6, "test-the-packer": 7 } as const;
const BOARD = '[data-kit-part="board"]';
const WHOLE_TEST_MS = 300_000;

type ShotState = keyof typeof STATE_NUMBERS;

interface StateRecord {
  readonly status?: string;
  readonly cases?: string;
  readonly call?: VisibleCall | null;
  readonly board: readonly string[];
  readonly layout?: { readonly parts: readonly string[]; readonly boardGaps: Readonly<Record<string, number>>; readonly problems: readonly string[] };
  readonly axeUndecided: readonly string[];
}

const board = (page: Page) => page.locator(BOARD);
const javaCall = (call: VisibleCall): string => `${call.method}(${call.args.join(", ")})`;
const width = (page: Page): number => page.viewportSize()?.width ?? 0;

/** The board's texts in DOM order: what a screen reader reads, in its order. */
function boardTexts(page: Page): Promise<string[]> {
  return board(page).evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const found: string[] = [];
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const text = node.textContent?.trim() ?? "";
      if (text !== "") found.push(text);
    }
    return found;
  });
}

function callOf(reply: RunResponseV2, what: string): VisibleCall {
  const call = reply.run?.call ?? null;
  if (call === null) throw new Error(`${what}: the reply (status ${reply.status}) has no visible call`);
  return call;
}

function expectedOf(call: VisibleCall, what: string): string {
  if (call.expected === null) throw new Error(`${what}: Split the Harvest's visible call carries no expected value`);
  return call.expected;
}

/** The board's state and texts, in reading order, against what the reply says. */
async function expectBoard(page: Page, state: string, texts: readonly string[]): Promise<void> {
  await expect(board(page)).toHaveAttribute("data-state", state);
  await expect.poll(() => boardTexts(page), { message: `the board reads ${texts.join(" | ")}` }).toEqual(texts);
}

/** axe (WCAG 2.2 AA) inside the board: no critical or serious finding; gives what axe could not decide. */
async function boardAxe(page: Page, state: string): Promise<string[]> {
  const axe = await runAxe(page, { include: BOARD, tags: WCAG22_AA_TAGS });
  expect(axe.critical + axe.serious, `${state}: ${axe.rules.join("; ")}`).toBe(0);
  return axe.incomplete.map((line) => `${state}: ${line}`);
}

/** The board keeps 12 px from every other part, and no two parts overlap, once the layout has stopped moving. */
async function checkLayout(page: Page, state: string, mustShow: readonly LayoutPart[]): Promise<StateRecord["layout"]> {
  await pointerAway(page);
  const boxes = await measureLayout(page, `${width(page)} ${state}`, mustShow);
  const problems = layoutProblems(boxes);
  expect.soft(problems, `${width(page)} ${state}: layout`).toEqual([]);
  return { parts: partsShown(boxes), boardGaps: boardGaps(boxes), problems };
}

async function shot(page: Page, state: ShotState): Promise<void> {
  await pointerAway(page);
  const { settled } = await settledBoxes(page);
  expect.soft(settled, `${width(page)} ${state}: the layout stops moving before the picture`).toBe(true);
  await page.screenshot({ path: path.join(SHOTS_DIR, `${width(page)}-${STATE_NUMBERS[state]}-${state}.png`) });
}

function cases(reply: RunResponseV2): string {
  return reply.verdict === null ? "none" : `${reply.verdict.cases.passed} of ${reply.verdict.cases.total}`;
}

/** A state's record, and the visible call its reply carried, for the states after it. */
interface Stepped {
  readonly record: StateRecord;
  readonly call: VisibleCall;
}

/** Not yet: the starter as it is fails its hidden tests; the board shows the reply's call, both values and NOT YET. */
async function notYet(page: Page): Promise<Stepped> {
  const reply = await runOnce(page);
  expect(reply.status).toBe("ok");
  expect(runNote(reply).kind).toBe("not-yet");
  const call = callOf(reply, "not yet");
  expect(call.returned).toBe("0");
  const texts = [KIT_COPY.boardTitle, javaCall(call), KIT_COPY.boardReturned, "0", KIT_COPY.boardExpected, expectedOf(call, "not yet"), KIT_COPY.notYet];
  await expectBoard(page, "not-yet", texts);
  const layout = await checkLayout(page, "not yet", ["board", "card", "printout", "run", "tour", "reset"]);
  const axeUndecided = await boardAxe(page, "not yet");
  await shot(page, "not-yet");
  return { record: { status: reply.status, cases: cases(reply), call, board: texts, layout, axeUndecided }, call };
}

/** Passed: the reference solution; the board shows both values and PASSED beside the open pass sheet. */
async function passed(page: Page): Promise<StateRecord> {
  await pasteCode(page, challengeCode(SPLIT, "solution"));
  const reply = await runOnce(page);
  expect(runNote(reply).kind).toBe("passed");
  const call = callOf(reply, "passed");
  expect(call.returned).toBe(call.expected);
  await waitForPassSheet(page);
  const value = expectedOf(call, "passed");
  const texts = [KIT_COPY.boardTitle, javaCall(call), KIT_COPY.boardReturned, value, KIT_COPY.boardExpected, value, KIT_COPY.boardPassed];
  await expectBoard(page, "passed", texts);
  const layout = await checkLayout(page, "passed", ["board", "results", "tour", "reset"]);
  const axeUndecided = await boardAxe(page, "passed");
  await shot(page, "passed");
  return { status: reply.status, cases: cases(reply), call, board: texts, layout, axeUndecided };
}

/** Running, then threw: the threw run's real reply held back for the running picture, then let through. */
async function runningThenThrew(page: Page, before: VisibleCall): Promise<{ running: StateRecord; threw: Stepped }> {
  await pasteCode(page, THROWS);
  const held = await holdNextReply(page);
  await expect(plank(page)).toHaveAttribute("aria-disabled", "false");
  await plank(page).click();
  const runningTexts = [KIT_COPY.boardTitle, javaCall(before), KIT_COPY.boardReturned, DASH, KIT_COPY.boardExpected, DASH];
  await expectBoard(page, "running", runningTexts);
  // the clipboard folds while a run is out; the picture waits until it has
  await expect(page.locator('[data-kit-part="card"]')).toBeHidden();
  await expect(page.locator('[data-kit-part="cardTab"]')).toBeVisible();
  const runningAxe = await boardAxe(page, "running");
  await shot(page, "running");
  const reply = await held.release();
  expect(reply.status).toBe("runtime_error");
  const call = callOf(reply, "threw");
  expect(call.returned).toBeNull();
  const texts = [KIT_COPY.boardTitle, javaCall(call), KIT_COPY.boardReturned, KIT_COPY.boardNoValue, KIT_COPY.boardExpected, expectedOf(call, "threw"), KIT_COPY.notYet];
  await expectBoard(page, "not-yet", texts);
  const threwAxe = await boardAxe(page, "threw");
  await shot(page, "threw");
  return {
    running: { board: runningTexts, axeUndecided: runningAxe },
    threw: { record: { status: reply.status, cases: cases(reply), call, board: texts, axeUndecided: threwAxe }, call },
  };
}

/** Compile error: nothing ran, so no rows; the call line is the last call this challenge's replies carried. */
async function compileError(page: Page, last: VisibleCall): Promise<StateRecord> {
  await pasteCode(page, NO_COMPILE);
  const reply = await runOnce(page);
  expect(reply.status).toBe("compile_error");
  expect(reply.run?.call ?? null).toBeNull();
  const texts = [KIT_COPY.boardTitle, javaCall(last), KIT_COPY.notYet];
  await expectBoard(page, "not-yet", texts);
  const axeUndecided = await boardAxe(page, "compile error");
  await shot(page, "compile-error");
  return { status: reply.status, cases: cases(reply), call: null, board: texts, axeUndecided };
}

/** Test the Packer's reference: its call has no single right value, so the Expected row is left off. */
async function packer(page: Page): Promise<StateRecord> {
  await openOnChallenge(page, PACKER);
  await holdGoldenHour(page);
  await expectBoard(page, "ready", [KIT_COPY.boardTitle, PACKER_METHOD_LINE]);
  await pasteCode(page, challengeCode(PACKER, "solution"));
  const reply = await runOnce(page);
  expect(runNote(reply).kind).toBe("passed");
  const call = callOf(reply, "test-the-packer");
  expect(call.expected).toBeNull();
  await waitForPassSheet(page);
  const texts = [KIT_COPY.boardTitle, javaCall(call), KIT_COPY.boardReturned, call.returned ?? KIT_COPY.boardNoValue, KIT_COPY.boardPassed];
  await expectBoard(page, "passed", texts);
  const layout = await checkLayout(page, "test-the-packer", ["board", "results"]);
  const axeUndecided = await boardAxe(page, "test-the-packer");
  await shot(page, "test-the-packer");
  return { status: reply.status, cases: cases(reply), call, board: texts, layout, axeUndecided };
}

test.use({ deviceScaleFactor: 2, reducedMotion: "reduce" });

test.beforeAll(() => {
  if (process.env.FARM_BOTS_RUNNER !== "local") {
    throw new Error("e2e/ui/resultsBoard.pw.ts runs real code: start it with FARM_BOTS_RUNNER=local so next start uses the LocalRunner.");
  }
  if (!STARTER.includes(STARTER_RETURN)) throw new Error(`Split the Harvest's starter no longer holds "${STARTER_RETURN.trim()}": the wrong-code runs need a new anchor`);
  mkdirSync(SHOTS_DIR, { recursive: true });
});

test("the signboard on Split the Harvest from real runs: its states, its words and its room at this width", async ({ page }) => {
  test.setTimeout(WHOLE_TEST_MS);
  const records: Partial<Record<ShotState, StateRecord>> = {};
  await openOnChallenge(page, SPLIT);
  await holdGoldenHour(page);
  const readyTexts = [KIT_COPY.boardTitle, METHOD_LINE];
  await expectBoard(page, "ready", readyTexts);
  if (width(page) === 1440) {
    records.ready = { board: readyTexts, axeUndecided: await boardAxe(page, "ready") };
    await shot(page, "ready");
  }
  const failed = await notYet(page);
  records["not-yet"] = failed.record;
  if (width(page) === 1440) {
    const { running, threw } = await runningThenThrew(page, failed.call);
    records.running = running;
    records.threw = threw.record;
    records["compile-error"] = await compileError(page, threw.call);
  }
  records.passed = await passed(page);
  if (width(page) === 1440) records["test-the-packer"] = await packer(page);
  writeFileSync(path.join(SHOTS_DIR, `${width(page)}-replies.json`), `${JSON.stringify(records, null, 2)}\n`);
});
