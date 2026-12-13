import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { runNote } from "../../lib/client/runNote";
import { challengeCode, openOnChallenge, pasteCode, pointerAway, runOnce, waitForPassSheet } from "./helpers/kitPage";
import { boardGaps, layoutProblems, measureLayout, partsShown, type LayoutPart, type PartBox } from "./helpers/layout";

/**
 * The kit's layout on a method challenge (lead brief 2026-12-13, final board round): Split the Harvest's starter, run
 * for real (LocalRunner), fails (not yet: the clipboard's printout and the signboard on screen); then its reference
 * solution passes, with the signboard and the pass sheet both on screen. Before the run and after each one, no two
 * parts on screen overlap and the signboard keeps 12 px from every other part, by bounding boxes (helpers/layout.ts):
 * the clipboard, the printout, the pass sheet, the signboard, the Run plank, the Tour and Reset view planks and the
 * top bar's signs. Runs at 1024, 1440 and 1920 px (EVERY_WIDTH in playwright.config.ts); reduced motion, so the sheet
 * opens at the result. The measured boxes go to proof/M2/play/ui/work/board-final/layout-method-<width>.json.
 * Needs FARM_BOTS_RUNNER=local, after `next build`:
 *   env -u VERCEL FARM_BOTS_RUNNER=local PLAYWRIGHT_PORT=3013 heavy.sh 1800 npx playwright test e2e/ui/layoutMethod.pw.ts
 */
const OUT_DIR = path.join(process.cwd(), "proof", "M2", "play", "ui", "work", "board-final");
const SPLIT = "split-the-harvest";

interface Measured {
  readonly parts: readonly string[];
  readonly boardGaps: Readonly<Record<string, number>>;
  readonly boxes: readonly PartBox[];
  readonly problems: readonly string[];
}

async function measure(page: Page, moment: string, mustShow: readonly LayoutPart[]): Promise<Measured> {
  await pointerAway(page);
  const boxes = await measureLayout(page, moment, mustShow);
  const parts = partsShown(boxes);
  const problems = layoutProblems(boxes);
  expect.soft(problems, `${moment}: no overlaps, and 12 px around the signboard`).toEqual([]);
  return { parts, boardGaps: boardGaps(boxes), boxes, problems };
}

test.use({ reducedMotion: "reduce" });

test.beforeAll(() => {
  if (process.env.FARM_BOTS_RUNNER !== "local") {
    throw new Error("e2e/ui/layoutMethod.pw.ts runs real code: start it with FARM_BOTS_RUNNER=local so next start uses the LocalRunner.");
  }
  mkdirSync(OUT_DIR, { recursive: true });
});

test("Split the Harvest: not yet, then passed with the signboard and the pass sheet both on screen, and no two parts overlap", async ({ page }) => {
  await openOnChallenge(page, SPLIT);
  const ready = await measure(page, "before the run", ["board", "card", "run", "tour", "reset", "island", "objective"]);
  const failed = await runOnce(page);
  expect(runNote(failed).kind, `status ${failed.status}`).toBe("not-yet");
  const notYet = await measure(page, "not yet", ["board", "card", "printout", "run", "tour", "reset", "island", "objective"]);
  await pasteCode(page, challengeCode(SPLIT, "solution"));
  const reply = await runOnce(page);
  expect(runNote(reply).kind, `status ${reply.status}`).toBe("passed");
  await waitForPassSheet(page);
  const passed = await measure(page, "passed", ["board", "results", "tour", "reset", "island", "objective"]);
  const width = page.viewportSize()?.width ?? 0;
  writeFileSync(path.join(OUT_DIR, `layout-method-${width}.json`), `${JSON.stringify({ ready, notYet, passed }, null, 2)}\n`);
});
