import { expect, type Page } from "@playwright/test";

/**
 * The kit screen's layout by bounding boxes (the board and layout specs: resultsBoard.pw.ts, layoutBossy.pw.ts and
 * layoutMethod.pw.ts). Each part on screen is measured as its border box grown by any frame drawn with box-shadow (no
 * blur, a spread): the pass sheet's wooden frame is a 13 px shadow, so its border box alone would understate it. A
 * ledge (an offset with no spread) sits under its own part, as the clipboard's does under the printout that hangs
 * from it, and a soft shadow is not part of the drawing, so neither counts. A part counts when it is on screen now:
 * not display none, not visibility hidden and not transparent, as the screen audit has it (helpers/screenAudit.ts).
 * Measurements wait until the layout stops moving (the clipboard folds, the Run plank steps away, the printout's
 * clipboard rides up). Rules: the signboard keeps BOARD_GAP_PX from every other part; no two other parts overlap
 * (more than 1 px each way, the screen audit's tolerance for sub-pixel edges). Parts of one thing are not compared
 * with each other: the clipboard and its tab, the Run plank and its phase line, the top bar's signs.
 */
export const BOARD_GAP_PX = 12;
const OVERLAP_TOLERANCE_PX = 1;
/** Two reads this far apart that give the same boxes (to 0.5 px) mean the layout has stopped moving. */
const SETTLE_STEP_MS = 120;
const SETTLE_TIMEOUT_MS = 10_000;
/** How long a part named as on screen may take to appear (a printout after its reply, a sheet after a pass). */
const PART_TIMEOUT_MS = 15_000;

/** The parts, by data-kit-part, and the name each goes by in the brief. */
export const LAYOUT_PARTS = {
  island: "top bar",
  objective: "top bar",
  level: "top bar",
  coins: "top bar",
  crops: "top bar",
  sky: "top bar",
  sound: "top bar",
  card: "clipboard",
  cardTab: "clipboard",
  printout: "printout",
  results: "pass sheet",
  board: "signboard",
  runPhase: "Run plank",
  run: "Run plank",
  tour: "Tour plank",
  reset: "Reset view plank",
  help: "help label",
} as const;

export type LayoutPart = keyof typeof LAYOUT_PARTS;

export interface PartBox {
  readonly part: LayoutPart;
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** The parts on screen now, each with its box (see the file comment). */
export function layoutBoxes(page: Page): Promise<readonly PartBox[]> {
  return page.evaluate((parts): PartBox[] => {
    const root = document.querySelector("[data-kit-root]");
    if (root === null) throw new Error("no [data-kit-root] on the page");
    const shown = (el: Element): boolean => {
      if (el.getClientRects().length === 0) return false;
      for (let node: Element | null = el; node !== null; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) < 0.05) return false;
      }
      return true;
    };
    // Computed box-shadow lists each layer as "<color> <x> <y> <blur> <spread> [inset]", colours as rgb()/rgba().
    // Only a frame counts: no blur and a spread (see the file comment).
    const frame = (el: Element): { left: number; top: number; right: number; bottom: number } => {
      const grown = { left: 0, top: 0, right: 0, bottom: 0 };
      const value = getComputedStyle(el).boxShadow;
      if (value === "none") return grown;
      for (const layer of value.split(/,(?![^(]*\))/)) {
        if (/\binset\b/.test(layer)) continue;
        const [x = 0, y = 0, blur = 0, spread = 0] = layer.replace(/rgba?\([^)]*\)/g, "").trim().split(/\s+/).map((part) => parseFloat(part));
        if (blur > 0 || spread <= 0) continue;
        grown.left = Math.max(grown.left, spread - x);
        grown.right = Math.max(grown.right, spread + x);
        grown.top = Math.max(grown.top, spread - y);
        grown.bottom = Math.max(grown.bottom, spread + y);
      }
      return grown;
    };
    const boxes: PartBox[] = [];
    for (const part of parts) {
      const el = root.querySelector(`[data-kit-part="${part}"]`);
      if (el === null || !shown(el)) continue;
      if (part === "runPhase" && (el.textContent ?? "").trim() === "") continue;
      const rect = el.getBoundingClientRect();
      const grown = frame(el);
      boxes.push({ part, left: rect.left - grown.left, top: rect.top - grown.top, right: rect.right + grown.right, bottom: rect.bottom + grown.bottom });
    }
    return boxes;
  }, Object.keys(LAYOUT_PARTS) as LayoutPart[]);
}

const sameBoxes = (a: readonly PartBox[], b: readonly PartBox[]): boolean => {
  const key = (boxes: readonly PartBox[]): string =>
    boxes.map((box) => [box.part, box.left, box.top, box.right, box.bottom].map((value) => (typeof value === "number" ? Math.round(value * 2) / 2 : value)).join(" ")).join("; ");
  return key(a) === key(b);
};

/** The parts on screen once the layout has stopped moving; settled is false if it was still moving at the timeout. */
export async function settledBoxes(page: Page): Promise<{ readonly boxes: readonly PartBox[]; readonly settled: boolean }> {
  const deadline = Date.now() + SETTLE_TIMEOUT_MS;
  let boxes = await layoutBoxes(page);
  for (;;) {
    await page.waitForTimeout(SETTLE_STEP_MS);
    const next = await layoutBoxes(page);
    if (sameBoxes(boxes, next)) return { boxes: next, settled: true };
    boxes = next;
    if (Date.now() >= deadline) return { boxes, settled: false };
  }
}

/**
 * The layout at a moment of a spec: waits for each named part to be on screen and for the layout to stop moving,
 * both as soft checks, so a miss is reported and the spec goes on to its other moments.
 */
export async function measureLayout(page: Page, moment: string, mustShow: readonly LayoutPart[]): Promise<readonly PartBox[]> {
  for (const part of mustShow) {
    await expect.soft(page.locator(`[data-kit-root] [data-kit-part="${part}"]`).first(), `${moment}: ${part} on screen`).toBeVisible({ timeout: PART_TIMEOUT_MS });
  }
  const { boxes, settled } = await settledBoxes(page);
  expect.soft(settled, `${moment}: the layout stops moving within ${SETTLE_TIMEOUT_MS} ms`).toBe(true);
  for (const part of mustShow) expect.soft(partsShown(boxes), `${moment}: ${part} measured on screen`).toContain(part);
  return boxes;
}

/** The clear space between two boxes along the axis that separates them most; negative when they overlap. */
export function gapBetween(a: PartBox, b: PartBox): number {
  const across = Math.max(b.left - a.right, a.left - b.right);
  const down = Math.max(b.top - a.bottom, a.top - b.bottom);
  return Math.max(across, down);
}

const named = (box: PartBox): string => `${LAYOUT_PARTS[box.part]} (${box.part})`;
const px = (value: number): string => `${Math.round(value * 10) / 10} px`;

/** Every pair that breaks a rule, with its measured gap or overlap; empty when the layout holds. */
export function layoutProblems(boxes: readonly PartBox[]): string[] {
  const problems: string[] = [];
  boxes.forEach((a, index) => {
    for (const b of boxes.slice(index + 1)) {
      if (LAYOUT_PARTS[a.part] === LAYOUT_PARTS[b.part]) continue;
      const gap = gapBetween(a, b);
      if (a.part === "board" || b.part === "board") {
        if (gap < BOARD_GAP_PX) problems.push(`${named(a)} and ${named(b)} are ${px(gap)} apart, under ${BOARD_GAP_PX} px`);
      } else if (gap < -OVERLAP_TOLERANCE_PX) {
        problems.push(`${named(a)} and ${named(b)} overlap by ${px(-gap)}`);
      }
    }
  });
  return problems;
}

/** The signboard's measured gap to each other part on screen, rounded to 0.1 px; empty without a signboard. */
export function boardGaps(boxes: readonly PartBox[]): Readonly<Record<string, number>> {
  const board = boxes.find((box) => box.part === "board");
  if (board === undefined) return {};
  return Object.fromEntries(boxes.filter((box) => box !== board).map((box) => [box.part, Math.round(gapBetween(board, box) * 10) / 10]));
}

/** The parts on screen, by data-kit-part. */
export function partsShown(boxes: readonly PartBox[]): readonly LayoutPart[] {
  return boxes.map((box) => box.part);
}
