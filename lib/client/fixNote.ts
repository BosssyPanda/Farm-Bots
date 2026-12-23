/*
 * The plain sentences for a small typo Bossy repaired or asks about (owner pick "1 Bossy fixes it", 2026-12-23).
 * Pure: no React, no I/O. The shared form (RULES.md): positions are 1-based like the diagnostics.
 *   Fix:  a repair, positions in the REPAIRED text; `from` is "" when something was missing.
 *   Ask:  two words fit; positions in the typed text.
 * The wording is the approved row of the picture; the rest is the same tone, for the owner to read.
 */
export interface Fix {
  readonly file: string;
  readonly line: number;
  readonly col: number;
  readonly endCol: number;
  readonly from: string;
  readonly to: string;
}

export interface Ask {
  readonly file: string;
  readonly line: number;
  readonly col: number;
  readonly endCol: number;
  readonly from: string;
  readonly options: readonly [string, string];
}

/** Where a fix sits: "line" for code, "blank" for a Fill blank (the fix's `line` is then the blank's number). */
export type FixWhere = "line" | "blank";

export function fixLine(fix: Fix, where: FixWhere): string {
  const place = `${where} ${fix.line}`;
  if (fix.from !== "") return `Small typo fixed in ${place}: ${fix.from} is now ${fix.to}.`;
  return fix.to === ";"
    ? `Small typo fixed in ${place}: a ; was missing at the end.`
    : `Small typo fixed in ${place}: a ${fix.to} was missing.`;
}

/** One line per repair, in the order given; the same word repaired twice on a line is said once. */
export function fixLines(fixes: readonly Fix[], where: FixWhere): string[] {
  return [...new Set(fixes.map((fix) => fixLine(fix, where)))];
}

export function askLine(ask: Ask, where: FixWhere = "line"): string {
  const place = where === "line" ? `Line ${ask.line}` : `Blank ${ask.line}`;
  return `${place}: did you mean ${ask.options[0]} or ${ask.options[1]}?`;
}
