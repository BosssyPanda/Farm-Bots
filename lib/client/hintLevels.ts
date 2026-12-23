/**
 * How many hints a server-run step has and how many a player has earned. Its own small file: the lesson screen needs only these
 * numbers, not the whole step session behind them (stepSession.ts), which loads with the run kit.
 */
/** The kinds that run on the server. */
export type ServerStepKind = "tweak" | "fix" | "write";

const MAX_HINT = { tweak: 1, fix: 3, write: 3 } as const;

/** The most hints a step of this kind can show. */
export function maxHintFor(kind: ServerStepKind): number {
  return MAX_HINT[kind];
}

/** Hints shown after this many wrong runs (assists count as wrong runs here). */
export function hintLevelFor(kind: ServerStepKind, wrongRuns: number): number {
  const earned = kind === "tweak" ? wrongRuns - 1 : wrongRuns;
  return Math.max(0, Math.min(MAX_HINT[kind], earned));
}
