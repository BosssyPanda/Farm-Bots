import { expect, test, type Page, type Request } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { KIT_COPY, goalName } from "../../components/screens/kit/copy";
import { KIT_ISLAND_COPY } from "../../components/screens/kitIsland/copy";
import { islandSceneLabel } from "../../components/world/worldStrings";
import { runNote } from "../../lib/client/runNote";
import type { RunResponseV2 } from "../../lib/runner/contract";
import { SAVE_KEY } from "../../lib/save/types";

/**
 * All 25 Home Farm challenges in a row on the real route (founder ruling 131, "Prove all 25 in a row"): a fresh
 * context (an empty save) opens the bare /island/home-farm on First Sprout; each challenge in island order gets
 * its reference solution pasted (select all, then a paste event into the editor, so no auto-indent or bracket closing
 * changes it; the editor must then hold the solution exactly),
 * runs for real on this machine's JDK 17 (LocalRunner), and must pass with its sheet showing "Hidden tests
 * passed N of N", the "+N XP" chip, and the Time row on drone runs only; then Next challenge, and on
 * test-the-packer no Next. A challenge that fails is recorded with what the page showed (status, note, first
 * diagnostic), and the next one is opened by its address ("reached by address"), so one failure hides nothing.
 * The table goes to the test's output folder as all-challenges.json and all-challenges.md.
 * Reduced motion (prefers-reduced-motion): the sheet opens at the result with no celebration wait; the run itself
 * is the same real run. Needs FARM_BOTS_RUNNER=local, after `next build`:
 *   FARM_BOTS_RUNNER=local heavy.sh 1800 npx playwright test e2e/ui/allChallenges.pw.ts --project=w1440
 */
const ROUTE = "/island/home-farm";
const ISLAND_DIR = path.join(process.cwd(), "content", "islands", "home-farm");
const WORLD_TIMEOUT_MS = 90_000;
const EDITOR_TIMEOUT_MS = 30_000;
const RUN_TIMEOUT_MS = 90_000;
const PASTE_TIMEOUT_MS = 5_000;
const WHOLE_TEST_MS = 600_000;
const XP_CHIP = /^\+(\d+) XP$/;

interface Challenge {
  readonly n: number;
  readonly id: string;
  readonly goal: string;
  readonly wrapper: string;
  readonly solution: string;
}

interface Row {
  readonly n: number;
  readonly id: string;
  kind: "drone" | "method";
  ticks: number | null;
  result: "pass" | "fail";
  hiddenTests: string;
  xp: number | null;
  seconds: number | null;
  reached: "start" | "next" | "address";
  detail: string;
}

function challenges(): readonly Challenge[] {
  const island = JSON.parse(readFileSync(path.join(ISLAND_DIR, "island.json"), "utf8")) as { objectives: string[] };
  return island.objectives.map((id, index) => {
    const dir = path.join(ISLAND_DIR, "objectives", id);
    const spec = JSON.parse(readFileSync(path.join(dir, "spec.json"), "utf8")) as { goal: string; wrapper: string };
    return { n: index + 1, id, goal: spec.goal.trim(), wrapper: spec.wrapper, solution: readFileSync(path.join(dir, "solution", "Strategy.java"), "utf8") };
  });
}

const results = (page: Page) => page.locator('[data-kit-part="results"]');
const editorHost = (page: Page) => page.locator('[data-kit-part="card"] [data-kit="code-wrap"]');
const plank = (page: Page) => page.locator('[data-kit-part="run"] button');
const status = (page: Page) => page.locator('[data-kit-part="card"] [role="status"]');
const isRunPost = (request: Request): boolean => request.url().endsWith("/api/run") && request.method() === "POST";
const trimEnd = (code: string): string => code.replace(/\n+$/, "");

async function openAt(page: Page, query: string): Promise<void> {
  await page.goto(`${ROUTE}${query}`);
  await expect(page.getByRole("application", { name: islandSceneLabel("Home Farm") })).toHaveAttribute("aria-busy", "false", { timeout: WORLD_TIMEOUT_MS });
}

async function xpTotal(page: Page): Promise<number> {
  const text = await page.evaluate((key) => window.localStorage.getItem(key), SAVE_KEY);
  return text === null ? 0 : (JSON.parse(text) as { xp: { total: number } }).xp.total;
}

interface MonacoGlobal {
  readonly editor: { getEditors(): readonly { hasTextFocus(): boolean; getValue(): string }[] };
}

/** The text of the focused full editor, from its model (the self-hosted Monaco build sets globalThis.monaco); read only. */
async function focusedEditorText(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const monaco = Reflect.get(globalThis, "monaco") as MonacoGlobal | undefined;
    const focused = monaco?.editor.getEditors().find((editor) => editor.hasTextFocus());
    return focused === undefined ? null : focused.getValue();
  });
}

/**
 * Pastes the code over the whole file in the full editor: select all, then a paste event carrying the code, sent to the
 * editor's focused input, so it takes Monaco's own paste path (no auto-indent, no bracket closing) and leaves the system
 * clipboard alone. Playwright's insertText arrives as typing there: auto-indent and bracket closing garbled 23 of 25.
 */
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
  await page.mouse.move(720, 120);
}

interface RunOutcome {
  readonly response: RunResponseV2;
  readonly sent: string;
  readonly startedAt: number;
}

async function run(page: Page): Promise<RunOutcome> {
  await expect(plank(page)).toHaveAttribute("aria-disabled", "false", { timeout: RUN_TIMEOUT_MS });
  const posted = page.waitForRequest(isRunPost);
  const replied = page.waitForResponse((response) => isRunPost(response.request()), { timeout: RUN_TIMEOUT_MS });
  const startedAt = Date.now();
  await plank(page).click();
  const sent = ((await posted).postDataJSON() as { files: { content: string }[] }).files[0]?.content ?? "";
  return { response: (await (await replied).json()) as RunResponseV2, sent, startedAt };
}

/** What the page showed for a run that did not pass: status, note, first diagnostic. */
async function failureDetail(page: Page, response: RunResponseV2): Promise<string> {
  const note = runNote(response);
  const shown = (await status(page).innerText().catch(() => "(no status)")).trim().replace(/\s*\n\s*/g, " / ");
  const diagnostic = response.diagnostics[0];
  const first = diagnostic === undefined ? "none" : `line ${diagnostic.line}: ${diagnostic.message}`;
  return `status ${response.status}; clipboard "${shown}"; note ${note.kind === "not-yet" ? `"${note.line}"` : note.kind}; first diagnostic ${first}`;
}

/** The pass sheet: hidden tests N of N, the XP chip (and the XP the save gained), the Time row on drone runs only. */
async function checkSheet(page: Page, row: Row, response: RunResponseV2, xpBefore: number): Promise<void> {
  const cases = response.verdict?.cases;
  row.hiddenTests = cases === undefined ? "none" : `${cases.passed} of ${cases.total}`;
  expect.soft(cases !== undefined && cases.passed === cases.total, `${row.id}: hidden tests ${row.hiddenTests}`).toBe(true);
  const testsRow = results(page).locator("li", { hasText: KIT_ISLAND_COPY.hiddenTests });
  await expect.soft(testsRow, `${row.id}: the hidden tests row`).toContainText(row.hiddenTests);
  const chip = results(page).getByText(XP_CHIP);
  await expect.soft(chip, `${row.id}: the XP chip`).toBeVisible();
  const chipText = (await chip.textContent().catch(() => null)) ?? "";
  row.xp = Number(XP_CHIP.exec(chipText.trim())?.[1] ?? Number.NaN);
  expect.soft(row.xp, `${row.id}: the chip's XP against the save's gain`).toBe((await xpTotal(page)) - xpBefore);
  const timeRows = await results(page).getByText(KIT_ISLAND_COPY.steps, { exact: true }).count();
  const ticked = row.ticks !== null && row.ticks > 0;
  expect.soft(timeRows, `${row.id}: a Time row only when the shown run took ticks (${row.ticks ?? "no run"})`).toBe(ticked ? 1 : 0);
  if (row.kind === "method") expect.soft(timeRows, `${row.id}: no Time row on a method challenge`).toBe(0);
  if (row.kind === "drone" && !ticked) row.detail = "drone run of 0 ticks, so no Time row";
}

/** One challenge from an open page; true when it passed (the sheet is open). */
async function play(page: Page, challenge: Challenge, row: Row): Promise<boolean> {
  await expect.soft(page.getByRole("group", { name: goalName(challenge.goal) }), `${challenge.id}: goal sign`).toBeVisible();
  const code = trimEnd(challenge.solution);
  await pasteCode(page, code);
  const xpBefore = await xpTotal(page);
  const { response, sent, startedAt } = await run(page);
  expect.soft(trimEnd(sent), `${challenge.id}: the run sent the solution as pasted`).toBe(code);
  const expected = challenge.wrapper === "none" ? "method" : "drone";
  row.kind = response.run === null ? expected : response.run.call !== null ? "method" : "drone";
  row.ticks = response.run?.ticks ?? null;
  expect.soft(row.kind, `${challenge.id}: kind against its wrapper (${challenge.wrapper})`).toBe(expected);
  if (runNote(response).kind !== "passed") {
    row.detail = await failureDetail(page, response);
    return false;
  }
  await page.waitForFunction(() => document.querySelector('[data-kit-part="results"]')?.hasAttribute("inert") === false, null, { polling: "raf", timeout: RUN_TIMEOUT_MS });
  row.seconds = Math.round((Date.now() - startedAt) / 100) / 10;
  await expect(results(page).locator("li").last()).toHaveClass(/is-in/);
  row.result = "pass";
  await checkSheet(page, row, response, xpBefore);
  return true;
}

/** Next challenge from an open sheet; false when there was none to press or it did not open the next one. */
async function pressNext(page: Page, next: Challenge, row: Row): Promise<boolean> {
  const button = results(page).getByRole("button", { name: KIT_ISLAND_COPY.nextChallenge });
  if ((await button.count()) === 0) {
    row.detail = `${row.detail} no Next challenge on the sheet`.trim();
    return false;
  }
  await button.click();
  const opened = new URL(page.url()).searchParams.get("challenge") === next.id;
  expect.soft(opened, `Next from ${row.id} names ${next.id} in the address`).toBe(true);
  return opened;
}

function markdown(rows: readonly Row[], motion: string): string {
  const head = ["| # | id | kind | result | hidden tests | XP paid | s Run to sheet | ticks | reached | detail |", "|---|---|---|---|---|---|---|---|---|---|"];
  const lines = rows.map((r) => `| ${r.n} | ${r.id} | ${r.kind} | ${r.result} | ${r.hiddenTests} | ${r.xp ?? "-"} | ${r.seconds ?? "-"} | ${r.ticks ?? "-"} | ${r.reached} | ${r.detail} |`);
  return [`All 25 Home Farm challenges in a row, ${new Date().toISOString()}, motion: ${motion}`, "", ...head, ...lines, ""].join("\n");
}

test.use({ reducedMotion: "reduce" });

test.beforeAll(() => {
  if (process.env.FARM_BOTS_RUNNER !== "local") {
    throw new Error("e2e/ui/allChallenges.pw.ts runs real code: start it with FARM_BOTS_RUNNER=local so next start uses the LocalRunner.");
  }
});

test("all 25 Home Farm challenges pass in a row, each opened with Next challenge", async ({ page }) => {
  test.setTimeout(WHOLE_TEST_MS);
  const all = challenges();
  expect(all).toHaveLength(25);
  const rows: Row[] = [];
  await openAt(page, "");
  let reached: Row["reached"] = "start";
  for (const [index, challenge] of all.entries()) {
    const row: Row = { n: challenge.n, id: challenge.id, kind: challenge.wrapper === "none" ? "method" : "drone", ticks: null, result: "fail", hiddenTests: "-", xp: null, seconds: null, reached, detail: "" };
    rows.push(row);
    const next = all[index + 1] ?? null;
    const passed = await play(page, challenge, row).catch((error: unknown) => {
      row.detail = `stopped: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`;
      return false;
    });
    if (next === null) {
      if (passed) expect.soft(await results(page).getByRole("button").allTextContents(), "test-the-packer's sheet").toEqual([KIT_COPY.runAgain, KIT_COPY.close]);
      break;
    }
    const nextOpened = passed && (await pressNext(page, next, row).catch(() => false));
    reached = nextOpened ? "next" : "address";
    if (!nextOpened) await openAt(page, `?challenge=${next.id}`);
  }
  const motion = "reduced (prefers-reduced-motion: reduce)";
  writeFileSync(test.info().outputPath("all-challenges.json"), `${JSON.stringify({ motion, rows }, null, 2)}\n`);
  writeFileSync(test.info().outputPath("all-challenges.md"), markdown(rows, motion));
  const failed = rows.filter((row) => row.result !== "pass").map((row) => `${row.n} ${row.id}: ${row.detail}`);
  expect(failed, "challenges that did not pass").toEqual([]);
});
