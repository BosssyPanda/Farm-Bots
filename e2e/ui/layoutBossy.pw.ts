import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { goalName } from "../../components/screens/kit/copy";
import { KIT_ISLAND_COPY } from "../../components/screens/kitIsland/copy";
import { runNote } from "../../lib/client/runNote";
import { challengeCode, challengeGoal, openOnChallenge, passSheet, pasteCode, pointerAway, runOnce, waitForPassSheet } from "./helpers/kitPage";
import { layoutProblems, measureLayout, partsShown, type LayoutPart, type PartBox } from "./helpers/layout";

/**
 * The kit's layout on a challenge where Bossy acts (lead brief 2026-12-13, final board round): First Sprout's
 * reference solution, run for real (LocalRunner), must pass and open the pass sheet; Next challenge must open Store the
 * Reading in place (the address and the goal sign name it, and the sheet closes). Before the run, with the sheet open
 * and after Next, no two parts on screen overlap, by bounding boxes (helpers/layout.ts): the clipboard, the printout,
 * the pass sheet, the Run plank, the Tour and Reset view planks and the top bar's signs. A Bossy challenge has no
 * signboard. Runs at 1024, 1440 and 1920 px (EVERY_WIDTH in playwright.config.ts); reduced motion, so the sheet opens
 * at the result. The measured boxes go to proof/M2/play/ui/work/board-final/layout-bossy-<width>.json.
 * Needs FARM_BOTS_RUNNER=local, after `next build`:
 *   env -u VERCEL FARM_BOTS_RUNNER=local PLAYWRIGHT_PORT=3013 heavy.sh 1800 npx playwright test e2e/ui/layoutBossy.pw.ts
 */
const OUT_DIR = path.join(process.cwd(), "proof", "M2", "play", "ui", "work", "board-final");
const FIRST = "first-sprout";
const NEXT = "store-the-reading";

interface Measured {
  readonly parts: readonly string[];
  readonly boxes: readonly PartBox[];
  readonly problems: readonly string[];
}

async function measure(page: Page, moment: string, mustShow: readonly LayoutPart[]): Promise<Measured> {
  await pointerAway(page);
  const boxes = await measureLayout(page, moment, mustShow);
  const parts = partsShown(boxes);
  expect.soft(parts, `${moment}: no signboard where Bossy acts`).not.toContain("board");
  const problems = layoutProblems(boxes);
  expect.soft(problems, `${moment}: no two parts overlap`).toEqual([]);
  return { parts, boxes, problems };
}

test.use({ reducedMotion: "reduce" });

test.beforeAll(() => {
  if (process.env.FARM_BOTS_RUNNER !== "local") {
    throw new Error("e2e/ui/layoutBossy.pw.ts runs real code: start it with FARM_BOTS_RUNNER=local so next start uses the LocalRunner.");
  }
  mkdirSync(OUT_DIR, { recursive: true });
});

test("First Sprout: the reference passes, the pass sheet opens, Next challenge opens the next one, and no two parts overlap", async ({ page }) => {
  await openOnChallenge(page, FIRST);
  const ready = await measure(page, "before the run", ["card", "run", "tour", "reset", "island", "objective"]);
  await pasteCode(page, challengeCode(FIRST, "solution"));
  const reply = await runOnce(page);
  expect(runNote(reply).kind, `status ${reply.status}`).toBe("passed");
  await waitForPassSheet(page);
  const open = await measure(page, "pass sheet open", ["results", "tour", "reset", "island", "objective"]);
  await passSheet(page).getByRole("button", { name: KIT_ISLAND_COPY.nextChallenge }).click();
  await expect(page).toHaveURL(new RegExp(`[?&]challenge=${NEXT}(&|$)`));
  await expect(page.getByRole("group", { name: goalName(challengeGoal(NEXT)) })).toBeVisible();
  await expect(passSheet(page)).toHaveAttribute("inert", "");
  const next = await measure(page, "after Next challenge", ["card", "run", "tour", "reset", "island", "objective"]);
  const width = page.viewportSize()?.width ?? 0;
  writeFileSync(path.join(OUT_DIR, `layout-bossy-${width}.json`), `${JSON.stringify({ status: reply.status, ready, open, next }, null, 2)}\n`);
});
