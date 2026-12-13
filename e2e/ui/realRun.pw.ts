import { expect, test, type Page, type Request } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { KIT_COPY } from "../../components/screens/kit/copy";
import { KIT_ISLAND_COPY } from "../../components/screens/kitIsland/copy";
import { islandSceneLabel } from "../../components/world/worldStrings";
import { runNote } from "../../lib/client/runNote";
import type { RunResponseV2 } from "../../lib/runner/contract";
import { runAxe, WCAG22_AA_TAGS } from "../qa/lib/axe";

/**
 * /island/home-farm with real runs (brief-ui-w5-kitprep Update 5 item 4): the player's route on the live kit,
 * Run posting to /api/run, which runs the code on this machine's JDK 17 (LocalRunner, build/farmbots/farmbots.jar).
 * 1. First Sprout's reference solution (content/islands/home-farm/objectives/first-sprout/solution/Strategy.java),
 *    typed into the editor with the keyboard, passes: Ready, Running, Passed, each shot; the request carries the
 *    typed code, the save lands in browser storage, and no FIXTURE wording shows. The results card opens once
 *    the celebration has played (2.8 s after the result; at once under reduced motion), and the step waits for it.
 * 2. The starter with one ; removed does not compile: the clipboard shows backend runNote's real line and marks
 *    the line.
 * 3. The starter as given runs and fails its hidden tests: the clipboard reads "Not yet" with backend runNote's
 *    line for the reply the server sent (the words go to <width>-4-not-passed.txt beside the shot); no card.
 * 4. The first click goes straight into the code: on a fresh page a marker typed at once, before the editor has
 *    loaded, lands in the editor once, on the clicked line, and the run posts it.
 * 5. A select-all made before the full editor takes over replaces the code (coordinator's walkthrough of d668df1,
 *    finding 1): on a fresh page, with Monaco's files held back until the keys are done, click the code, select all,
 *    type First Sprout's solution at once; the editor holds exactly the solution and the run passes. Both key paths:
 *    Playwright's press (which adds the selectAll editing command on macOS) and a raw CDP Meta+A with no commands
 *    (what automation and a browser pane send).
 * Needs FARM_BOTS_RUNNER=local in the server's environment (Playwright's webServer inherits it). After `next build`:
 *   FARM_BOTS_RUNNER=local heavy.sh 1800 npx playwright test e2e/ui/realRun.pw.ts --project=w1440
 */
const ROUTE = "/island/home-farm";
const SHOTS_DIR = path.join(process.cwd(), "proof", "M2", "play", "ui", "work", "real");
const OBJECTIVE_DIR = path.join(process.cwd(), "content", "islands", "home-farm", "objectives", "first-sprout");
const SOLUTION = readFileSync(path.join(OBJECTIVE_DIR, "solution", "Strategy.java"), "utf8");
const STARTER = readFileSync(path.join(OBJECTIVE_DIR, "starter", "Strategy.java"), "utf8");
/** The starter's last line loses its ;, so javac reports "';' expected" on line 4. */
const BROKEN_STARTER = STARTER.replace("drone.plant(Crop.WHEAT);\n", "drone.plant(Crop.WHEAT)\n");
const BROKEN_LINE = 4;
const SAVE_KEY = "farmbots.save.v2";
/** The block island builds in its worker and draws its first frame (e2e/world/blocky.pw.ts READY_TIMEOUT_MS). */
const WORLD_TIMEOUT_MS = 90_000;
/** The camera's opening glide and the clipboard reserve settle (e2e/world/blocky.pw.ts GLIDE_SETTLE_MS). */
const GLIDE_SETTLE_MS = 5_000;
/** Monaco loads when the pointer first reaches the clipboard. */
const EDITOR_TIMEOUT_MS = 30_000;
/** A real run: the JVM starts, compiles and runs 20 hidden cases, then the island replays the reply at 1x. */
const RUN_TIMEOUT_MS = 90_000;
/**
 * The running shot is taken mid-replay, while Bossy is on the field (coordinator, 2026-12-13). It is timed from
 * the reply's arrival, not from the click: a local run returns in about a second and first-sprout's replay is
 * 7 frames at 150 ms, so a fixed 3 s after Run already reads Passed.
 */
const RUNNING_SHOT_AFTER_REPLY_MS = 450;
/** Typed at the end of line 1 (a comment) at the first click, so the code still runs as the starter does. */
const FIRST_CLICK_MARKER = "FIRSTCLICK";
/** Monaco's self-hosted files (lib/editor/monacoLoad.ts MONACO_VS_PATH): held back so the full editor cannot take over early. */
const MONACO_FILES = "**/monaco/vs/**";
/** CDP Input.dispatchKeyEvent modifier bits. */
const CDP_CTRL = 2;
const CDP_META = 4;

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  return errors;
}

const status = (page: Page) => page.locator('[data-kit-part="card"] [role="status"]');
const results = (page: Page) => page.locator('[data-kit-part="results"]');
const editorHost = (page: Page) => page.locator('[data-kit-part="card"] [data-kit="code-wrap"]');

async function shot(page: Page, name: string): Promise<void> {
  const width = page.viewportSize()?.width ?? 0;
  await page.screenshot({ path: path.join(SHOTS_DIR, `${width}-${name}.png`) });
}

async function expectCleanAxe(page: Page, name: string): Promise<void> {
  const axe = await runAxe(page, { tags: WCAG22_AA_TAGS });
  const found = axe.rules.join("; ") || "none";
  expect.soft(axe.critical, `${name}: critical axe findings: ${found}`).toBe(0);
  expect.soft(axe.serious, `${name}: serious axe findings: ${found}`).toBe(0);
}

/** The code as compared: each line without its edge spaces (Monaco indents as it likes), no blank lines at the end. */
function normalized(code: string): string {
  return code
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n+$/, "");
}

async function openIsland(page: Page): Promise<void> {
  await page.goto(ROUTE);
  await expect(page.getByRole("application", { name: islandSceneLabel("Home Farm") })).toHaveAttribute("aria-busy", "false", {
    timeout: WORLD_TIMEOUT_MS,
  });
  await page.waitForTimeout(GLIDE_SETTLE_MS);
  await expect(status(page)).toHaveText(KIT_ISLAND_COPY.statusReady);
}

/**
 * Types `code` into the clipboard's editor with the keyboard, as a player would: select all, delete, then each
 * line with its indentation left to Monaco. Monaco closes ( and " as they are typed and the typed closer steps
 * over them; anything it closed that was not stepped over sits after the caret, so the end deletes it.
 */
async function typeCode(page: Page, code: string): Promise<void> {
  await editorHost(page).hover();
  const editor = editorHost(page).locator(".monaco-editor");
  await expect(editor).toBeVisible({ timeout: EDITOR_TIMEOUT_MS });
  await editor.locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  const lines = code.replace(/\n+$/, "").split("\n");
  for (const [index, line] of lines.entries()) {
    if (index > 0) await page.keyboard.press("Enter");
    await page.keyboard.type(line.trimStart());
  }
  await page.keyboard.press(process.platform === "darwin" ? "Meta+Shift+ArrowDown" : "Control+Shift+End");
  await page.keyboard.press("Delete");
}

const isRunPost = (request: Request): boolean => request.url().endsWith("/api/run") && request.method() === "POST";

/** Presses Run and answers what the page posted to /api/run. */
async function runAndCapture(page: Page): Promise<{ readonly files: readonly { readonly name: string; readonly content: string }[] }> {
  const posted = page.waitForRequest(isRunPost);
  await page.getByRole("button", { name: KIT_COPY.run }).click();
  return (await posted).postDataJSON() as { files: { name: string; content: string }[] };
}

test.beforeAll(() => {
  if (process.env.FARM_BOTS_RUNNER !== "local") {
    throw new Error("e2e/ui/realRun.pw.ts runs real code: start it with FARM_BOTS_RUNNER=local so next start uses the LocalRunner.");
  }
  mkdirSync(SHOTS_DIR, { recursive: true });
});

test("the reference solution, typed in, passes on a real run: Ready, Running, Passed, saved in browser storage", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await openIsland(page);
  const clipboard = page.getByRole("complementary", { name: "Strategy.java" });
  await expect(clipboard.getByText(KIT_ISLAND_COPY.fixtureTag)).toHaveCount(0);
  await expect(page.getByText(/fixture/i)).toHaveCount(0);
  await expect(page.getByText("Plant wheat on just the 3 tiles east of Bossy.").first()).toBeVisible();

  await typeCode(page, SOLUTION);
  await expect(status(page)).toHaveText(KIT_ISLAND_COPY.statusReady);
  await page.mouse.move(720, 120);
  await shot(page, "1-ready");
  await expectCleanAxe(page, "ready");

  const replied = page.waitForResponse((response) => isRunPost(response.request()), { timeout: RUN_TIMEOUT_MS });
  const sent = await runAndCapture(page);
  await replied;
  await page.waitForTimeout(RUNNING_SHOT_AFTER_REPLY_MS);
  await expect(status(page)).toHaveText(KIT_ISLAND_COPY.statusRunning);
  await shot(page, "2-running");
  expect(sent.files.map((file) => file.name)).toEqual(["Strategy.java"]);
  expect(normalized(sent.files[0]?.content ?? "")).toBe(normalized(SOLUTION));

  // The card opens once the celebration has played; its rows stagger in, and the shot waits for the last one.
  await expect(results(page)).not.toHaveAttribute("inert", { timeout: RUN_TIMEOUT_MS });
  await expect(results(page).getByText(KIT_COPY.resultsTitle, { exact: true })).toBeVisible();
  await expect(status(page)).toHaveText(KIT_ISLAND_COPY.statusPassed);
  await expect(results(page).locator("li").last()).toHaveClass(/is-in/);
  await shot(page, "3-passed");
  await expectCleanAxe(page, "passed");

  const stored = await page.evaluate((key) => window.localStorage.getItem(key), SAVE_KEY);
  const save = JSON.parse(stored ?? "null") as { progress: { objectives: Record<string, { status: string }> } } | null;
  expect(save?.progress.objectives["first-sprout"]?.status).toBe("passed");
  expect(errors, "page or console errors").toEqual([]);
});

test("the starter missing a ; does not compile: backend's real line on the clipboard, the line marked", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await openIsland(page);
  await typeCode(page, BROKEN_STARTER);
  const sent = await runAndCapture(page);
  expect(normalized(sent.files[0]?.content ?? "")).toBe(normalized(BROKEN_STARTER));
  const card = page.locator('[data-kit-part="card"]');
  await expect(card.getByText(`Line ${BROKEN_LINE} is missing a ; at the end`)).toBeVisible({ timeout: RUN_TIMEOUT_MS });
  // The static view marks the <li>; Monaco puts the kit's marked-number class on the line number.
  await expect(card.locator(`[data-line="${BROKEN_LINE}"][data-marked="true"], [class*="markedNumber"]`).first()).toBeAttached();
  await page.mouse.move(720, 120);
  await shot(page, "4-compile-error");
  await expectCleanAxe(page, "compile error");
  expect(errors, "page or console errors").toEqual([]);
});

test("the starter as given runs and fails its hidden tests: the clipboard reads Not yet with backend's note", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await openIsland(page);
  const replied = page.waitForResponse((response) => isRunPost(response.request()), { timeout: RUN_TIMEOUT_MS });
  const sent = await runAndCapture(page);
  expect(normalized(sent.files[0]?.content ?? "")).toBe(normalized(STARTER));
  // The words are backend's runNote for the reply this run got, never written out here.
  const note = runNote((await (await replied).json()) as RunResponseV2);
  expect(note.kind === "not-yet" ? note.reason : note.kind).toBe("checks-failed");
  const line = note.kind === "not-yet" ? note.line : "";
  await expect(status(page)).toHaveAttribute("data-kind", "fail", { timeout: RUN_TIMEOUT_MS });
  await expect(status(page)).toContainText(KIT_COPY.notYet);
  await expect(status(page).getByText(line, { exact: true })).toBeVisible();
  await expect(results(page)).toHaveAttribute("inert");
  const width = page.viewportSize()?.width ?? 0;
  writeFileSync(path.join(SHOTS_DIR, `${width}-4-not-passed.txt`), `${KIT_COPY.notYet}: ${line}\n`);
  await page.mouse.move(720, 120);
  await shot(page, "4-not-passed");
  await expectCleanAxe(page, "not passed");
  expect(errors, "page or console errors").toEqual([]);
});

/** The editor's text as it shows: its view lines top to bottom, joined (a wrapped line's parts join up again). */
async function editorText(page: Page): Promise<string> {
  return editorHost(page)
    .locator(".view-line")
    .evaluateAll((nodes) =>
      nodes
        .map((node) => ({ top: Number.parseFloat((node as HTMLElement).style.top), text: (node.textContent ?? "").replace(/\u00a0/g, " ") }))
        .sort((a, b) => a.top - b.top)
        .map((line) => line.text)
        .join(""),
    );
}

const occurrences = (text: string, part: string): number => text.split(part).length - 1;

test("the first click goes straight into the code: a marker typed at once lands in the editor once, on the clicked line", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await openIsland(page);
  await expect(editorHost(page).locator(".monaco-editor")).toHaveCount(0);
  const firstLine = editorHost(page).locator('li[data-line="1"]');
  const box = await firstLine.boundingBox();
  if (box === null) throw new Error("the code's first line has no box");
  // Click at the right end of line 1, then type at once: no wait for the editor.
  await page.mouse.click(box.x + box.width - 4, box.y + Math.min(box.height, 22) / 2);
  await page.keyboard.type(` ${FIRST_CLICK_MARKER}`);
  await expect(editorHost(page).locator(".monaco-editor")).toBeVisible({ timeout: EDITOR_TIMEOUT_MS });
  // The textarea that took the typing (KitEditor TypeAhead) has handed over and gone.
  await expect(editorHost(page).locator('textarea[class*="typeInput"]')).toHaveCount(0);
  expect(occurrences(await editorText(page), FIRST_CLICK_MARKER)).toBe(1);
  await page.mouse.move(720, 120);
  await shot(page, "7-first-click");

  const replied = page.waitForResponse((response) => isRunPost(response.request()), { timeout: RUN_TIMEOUT_MS });
  const sent = await runAndCapture(page);
  const content = sent.files[0]?.content ?? "";
  expect(occurrences(content, FIRST_CLICK_MARKER)).toBe(1);
  expect(content.split("\n")[0]).toContain(FIRST_CLICK_MARKER);
  expect(normalized(content.replace(` ${FIRST_CLICK_MARKER}`, ""))).toBe(normalized(STARTER));
  // A comment more changes nothing: the run fails its hidden tests as the starter does.
  const note = runNote((await (await replied).json()) as RunResponseV2);
  expect(note.kind === "not-yet" ? note.reason : note.kind).toBe("checks-failed");
  await expect(status(page)).toHaveAttribute("data-kind", "fail", { timeout: RUN_TIMEOUT_MS });
  await expect(status(page).getByText(note.kind === "not-yet" ? note.line : "", { exact: true })).toBeVisible();
  expect(errors, "page or console errors").toEqual([]);
});

/** Holds Monaco's files until the returned release is called, so the code stays the textarea's until then. */
async function holdEditor(page: Page): Promise<() => void> {
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(MONACO_FILES, async (route) => {
    await held;
    await route.continue();
  });
  return release;
}

type SelectAllPath = "press" | "cdp";

/**
 * Mod+A. "press" is Playwright's, which on macOS also sends the selectAll editing command; "cdp" is the bare key
 * events with no commands, as automation and a browser pane send them: on macOS nothing then selects for you.
 */
async function selectAll(page: Page, path: SelectAllPath): Promise<void> {
  if (path === "press") {
    await page.keyboard.press("ControlOrMeta+A");
    return;
  }
  const mac = process.platform === "darwin";
  const modifier = mac ? { key: "Meta", code: "MetaLeft", windowsVirtualKeyCode: 91 } : { key: "Control", code: "ControlLeft", windowsVirtualKeyCode: 17 };
  const bit = mac ? CDP_META : CDP_CTRL;
  const letter = { key: "a", code: "KeyA", windowsVirtualKeyCode: 65 };
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", modifiers: bit, ...modifier });
  await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", modifiers: bit, ...letter });
  await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", modifiers: bit, ...letter });
  await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", modifiers: 0, ...modifier });
  await cdp.detach();
}

for (const path of ["press", "cdp"] as const) {
  test(`a select-all made before the full editor takes over replaces the code (${path}): the editor holds exactly the typed solution and it passes`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = collectErrors(page);
    const release = await holdEditor(page);
    await openIsland(page);
    await expect(editorHost(page).locator(".monaco-editor")).toHaveCount(0);
    const line = editorHost(page).locator('li[data-line="3"]');
    const box = await line.boundingBox();
    if (box === null) throw new Error("the code's third line has no box");
    await page.mouse.click(box.x + box.width - 4, box.y + Math.min(box.height, 22) / 2);
    await selectAll(page, path);
    await page.keyboard.type(SOLUTION.replace(/\n+$/, ""));
    release();
    await expect(editorHost(page).locator(".monaco-editor")).toBeVisible({ timeout: EDITOR_TIMEOUT_MS });
    await expect(editorHost(page).locator('textarea[class*="typeInput"]')).toHaveCount(0);
    expect(await editorText(page)).toBe(SOLUTION.replace(/\n+$/, "").split("\n").join(""));
    await page.mouse.move(720, 120);
    await shot(page, `8-select-all-${path}`);

    const replied = page.waitForResponse((response) => isRunPost(response.request()), { timeout: RUN_TIMEOUT_MS });
    const sent = await runAndCapture(page);
    expect(sent.files[0]?.content.replace(/\n+$/, "")).toBe(SOLUTION.replace(/\n+$/, ""));
    const note = runNote((await (await replied).json()) as RunResponseV2);
    expect(note.kind, note.kind === "not-yet" ? note.line : note.kind).toBe("passed");
    expect(errors, "page or console errors").toEqual([]);
  });
}

/** Pixels each code line's text reaches past the code area's right edge; 0 when nothing is clipped. */
async function clippedPx(page: Page, textSelector: string): Promise<number> {
  return editorHost(page).evaluate((host, selector) => {
    const right = host.getBoundingClientRect().right;
    const reach = [...host.querySelectorAll(selector)].map((element) => element.getBoundingClientRect().right - right);
    return Math.max(0, host.scrollWidth - host.clientWidth, ...reach);
  }, textSelector);
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
]) {
  test(`no code is clipped at ${viewport.width} x ${viewport.height}: the static view and the editor wrap long lines`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize(viewport);
    await openIsland(page);
    // Before the pointer reaches the clipboard, the static view shows the starter, one <li> per line.
    await expect(editorHost(page).locator("li[data-line]")).toHaveCount(STARTER.split("\n").length);
    expect(await clippedPx(page, "li[data-line] code")).toBe(0);
    await page.screenshot({ path: path.join(SHOTS_DIR, `${viewport.width}-5-wrap-static.png`) });
    await editorHost(page).hover();
    await expect(editorHost(page).locator(".monaco-editor")).toBeVisible({ timeout: EDITOR_TIMEOUT_MS });
    await expect(editorHost(page).locator(".view-line").first()).toBeVisible();
    expect(await clippedPx(page, ".view-line > span")).toBe(0);
    await page.screenshot({ path: path.join(SHOTS_DIR, `${viewport.width}-6-wrap-editor.png`) });
  });
}
