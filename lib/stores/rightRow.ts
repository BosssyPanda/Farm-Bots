/*
 * The row of right answers this session. Each right answer on the first try (a lesson step, a challenge, practice) raises it by 1, to 5;
 * a wrong try ends it silently; the next right answer is the 1st again. It brings more sparkles and a higher tone, never extra XP,
 * so 1 mistake never costs anything. A right answer that was not on the first try counts as the 1st and never higher.
 */
export const MAX_ROW = 5;
const SPARKS_BASE = 14;
const SPARKS_STEP = 4;

let row = 0;

export function currentRow(): number {
  return row;
}

/** A right answer on the first try: the row grows; returns the new row (1 to 5). */
export function rightFirstTry(): number {
  row = Math.min(MAX_ROW, row + 1);
  return row;
}

/** A right answer after a wrong try: it counts as the 1st. */
export function rightLate(): number {
  row = 1;
  return row;
}

/** A wrong try: the row ends, with no sound and no loss. */
export function breakRow(): void {
  row = 0;
}

/** Sparkles of a win in the row: 14, 18, 22, 26, 30, then it stays. */
export function sparksFor(inRow: number): number {
  return SPARKS_BASE + SPARKS_STEP * (Math.min(MAX_ROW, Math.max(1, inRow)) - 1);
}

/** The synth's name for the right tone of a row position: "right", then "right2" to "right5", each a step higher. */
export function toneFor(inRow: number): "right" | "right2" | "right3" | "right4" | "right5" {
  const n = Math.min(MAX_ROW, Math.max(1, inRow));
  return n === 1 ? "right" : (`right${n}` as "right2" | "right3" | "right4" | "right5");
}
