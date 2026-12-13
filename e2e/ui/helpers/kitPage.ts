import { expect, type Page, type Request } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { KIT_COPY, TIME_OPTIONS } from "../../../components/screens/kit/copy";
import { islandSceneLabel } from "../../../components/world/worldStrings";
import type { RunResponseV2 } from "../../../lib/runner/contract";

/**
 * The real Home Farm route for the board and layout specs (resultsBoard.pw.ts, layoutBossy.pw.ts and
 * layoutMethod.pw.ts): open a challenge, hold Golden hour, paste code into the full editor, press Run and read the
 * real reply (LocalRunner), hold a reply back for a picture, and wait for the pass sheet. Code comes from content
 * (each challenge's starter and reference solution), never typed out here.
 */
export const HOME_FARM = "/island/home-farm";
export const RUN_TIMEOUT_MS = 90_000;
const ISLAND_DIR = path.join(process.cwd(), "content", "islands", "home-farm");
const WORLD_TIMEOUT_MS = 90_000;
const EDITOR_TIMEOUT_MS = 30_000;
const PASTE_TIMEOUT_MS = 5_000;
const GOLDEN_HOUR = TIME_OPTIONS[0].label;
const XP_CHIP = /^\+\d+ XP$/;

export const plank = (page: Page) => page.locator('[data-kit-part="run"] button');
export const passSheet = (page: Page) => page.locator('[data-kit-part="results"]');
const editorHost = (page: Page) => page.locator('[data-kit-part="card"] [data-kit="code-wrap"]');
const isRunPost = (request: Request): boolean => request.url().endsWith("/api/run") && request.method() === "POST";

interface MonacoGlobal {
  readonly editor: { getEditors(): readonly { hasTextFocus(): boolean; getValue(): string }[] };
}

/** A Home Farm challenge's Strategy.java from content, its starter or its reference solution, trailing newlines cut. */
export function challengeCode(id: string, kind: "starter" | "solution"): string {
  return readFileSync(path.join(ISLAND_DIR, "objectives", id, kind, "Strategy.java"), "utf8").replace(/\n+$/, "");
}

/** A Home Farm challenge's goal line from its spec. */
export function challengeGoal(id: string): string {
  const spec = JSON.parse(readFileSync(path.join(ISLAND_DIR, "objectives", id, "spec.json"), "utf8")) as { goal: string };
  return spec.goal.trim();
}

/** Opens the challenge by its address and waits until the island is drawn. */
export async function openOnChallenge(page: Page, id: string): Promise<void> {
  await page.goto(`${HOME_FARM}?challenge=${id}`);
  await expect(page.getByRole("application", { name: islandSceneLabel("Home Farm") })).toHaveAttribute("aria-busy", "false", { timeout: WORLD_TIMEOUT_MS });
}

/** Golden hour from the Sky popover, which also stops the day cycle, then the popover closed again. */
export async function holdGoldenHour(page: Page): Promise<void> {
  const skyButton = page.getByRole("button", { name: KIT_COPY.skyButton, exact: true });
  await skyButton.click();
  const panel = page.getByRole("dialog", { name: KIT_COPY.skyDialog });
  await panel.getByRole("radio", { name: GOLDEN_HOUR }).click();
  await expect(panel.getByRole("switch", { name: KIT_COPY.cycleLabel })).toHaveAttribute("aria-checked", "false");
  await skyButton.click();
  await expect(page.locator('[data-kit-part="skyPanel"]')).toHaveAttribute("inert", "");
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
 * Pastes the code over the whole file in the full editor: select all, then a paste event into the focused input, so it
 * takes Monaco's own paste path (no auto-indent, no bracket closing); the editor must then hold the code exactly.
 */
export async function pasteCode(page: Page, code: string): Promise<void> {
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

/** Moves the pointer off every control (to the top edge, mid window), so no hover shows in a measurement or picture. */
export async function pointerAway(page: Page): Promise<void> {
  await page.mouse.move((page.viewportSize()?.width ?? 0) / 2, 4);
}

/** Presses Run and gives the real reply once the run is over (the plank is free again). */
export async function runOnce(page: Page): Promise<RunResponseV2> {
  await expect(plank(page)).toHaveAttribute("aria-disabled", "false", { timeout: RUN_TIMEOUT_MS });
  const replied = page.waitForResponse((response) => isRunPost(response.request()), { timeout: RUN_TIMEOUT_MS });
  await plank(page).click();
  const reply = (await (await replied).json()) as RunResponseV2;
  await expect(plank(page)).toHaveAttribute("aria-disabled", "false", { timeout: RUN_TIMEOUT_MS });
  return reply;
}

export interface HeldReply {
  /** Lets the held reply through, untouched, and gives it once the page has it. */
  readonly release: () => Promise<RunResponseV2>;
}

/**
 * Holds the next run's reply back so the page stays in its running state for a picture: the request goes to the
 * server and runs for real; only the delivery to the page waits until release.
 */
export async function holdNextReply(page: Page): Promise<HeldReply> {
  let open: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  await page.route(
    "**/api/run",
    async (route) => {
      const response = await route.fetch({ timeout: RUN_TIMEOUT_MS });
      await gate;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  return {
    release: async () => {
      const replied = page.waitForResponse((response) => isRunPost(response.request()), { timeout: RUN_TIMEOUT_MS });
      open();
      const reply = (await (await replied).json()) as RunResponseV2;
      await page.unroute("**/api/run");
      await expect(plank(page)).toHaveAttribute("aria-disabled", "false", { timeout: RUN_TIMEOUT_MS });
      return reply;
    },
  };
}

/** The pass sheet open with every row in and its XP chip shown. */
export async function waitForPassSheet(page: Page): Promise<void> {
  await page.waitForFunction(() => document.querySelector('[data-kit-part="results"]')?.hasAttribute("inert") === false, null, { polling: "raf", timeout: RUN_TIMEOUT_MS });
  await expect(passSheet(page).locator("li").last()).toHaveClass(/is-in/);
  await expect(passSheet(page).getByText(XP_CHIP)).toBeVisible();
}
