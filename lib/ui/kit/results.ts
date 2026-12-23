/**
 * The stamped results sheet's rows (a pass only), each from a field the run reply carries; a row with no real
 * source is left out, never filled. The rows hold numbers, no words: their labels are copy.
 */
import type { CatalogObjective } from "@/fixtures/engine/first-pass/types";
import type { RunDone, RunPart, RunSubmissionV2, VisibleCall } from "@/lib/ui/runTypes";

export type ResultRow =
  | { readonly kind: "hidden-tests"; readonly passed: number; readonly total: number }
  | { readonly kind: "crops"; readonly harvested: number }
  | { readonly kind: "ticks"; readonly ticks: number; readonly limit: number }
  | { readonly kind: "lines"; readonly lines: number };

/** The extras a pass brings to the results paper: the personal best, the row of right answers, the topics it mastered. */
export interface PassExtras {
  /** The fewest steps Bossy ever needed here after this run; `newBest` when this run beat an earlier best; null when the reply had no steps. */
  readonly best: { readonly steps: number; readonly newBest: boolean; readonly oldBest: number | null } | null;
  /** Right answers in a row this session, this one included (effects only, never XP). */
  readonly rightRow: number;
  /** Concept codes this pass mastered (the gold stamp). */
  readonly mastered: readonly string[];
}

export const NO_EXTRAS: PassExtras = { best: null, rightRow: 0, mastered: [] };

/** What the reward says about bests, the row and mastery; empty extras without a reward. */
export function passExtras(reward: RunDone["reward"]): PassExtras {
  if (reward === null) return NO_EXTRAS;
  const { ticks, oldBestTicks } = reward;
  const beat = ticks !== null && oldBestTicks !== null && ticks < oldBestTicks;
  const best = ticks === null ? null : { steps: oldBestTicks === null ? ticks : Math.min(ticks, oldBestTicks), newBest: beat, oldBest: oldBestTicks };
  return { best, rightRow: reward.rightRow, mastered: reward.mastered };
}

export interface RunResults {
  readonly rows: readonly ResultRow[];
  /** A method challenge's visible call and what it returned; null on a strategy objective. */
  readonly call: VisibleCall | null;
  /** What the pass paid (RunDone.reward), for the sheet's chip; null when it paid nothing or has no reward. */
  readonly xp: number | null;
  readonly extras: PassExtras;
}

const LINE_COMMENT = /^\s*\/\//;

export function runResults(done: RunDone, objective: Pick<CatalogObjective, "starter">): RunResults {
  const { verdict, run } = done.response;
  const crops = run === null ? null : harvestedCrops(run);
  const rows: readonly (ResultRow | null)[] = [
    verdict === null ? null : { kind: "hidden-tests", passed: verdict.cases.passed, total: verdict.cases.total },
    crops === null || crops === 0 ? null : { kind: "crops", harvested: crops },
    run === null || run.ticks === 0 ? null : { kind: "ticks", ticks: run.ticks, limit: run.tickLimit },
    { kind: "lines", lines: codeLines(done.submission, readOnlyNames(objective)) },
  ];
  const xp = done.reward !== null && done.reward.xp > 0 ? done.reward.xp : null;
  return { rows: rows.filter((row): row is ResultRow => row !== null), call: run?.call ?? null, xp, extras: passExtras(done.reward) };
}

/**
 * Crops the visible case harvested: harvest frames that took a crop (a frame's `d` holds the tile only
 * then). Null when the replay was cut short, because the stored frames are not the whole run.
 */
export function harvestedCrops(run: RunPart): number | null {
  if (run.framesTruncated) return null;
  return run.frames.filter((frame) => frame.a === "harvest" && Object.keys(frame.d).length > 0).length;
}

/** Lines of the player's own code: the editable files' lines that are neither blank nor only a // comment. */
export function codeLines(submission: RunSubmissionV2, readOnly: ReadonlySet<string>): number {
  return submission.files
    .filter((file) => !readOnly.has(file.name))
    .flatMap((file) => file.content.split("\n"))
    .filter((line) => line.trim().length > 0 && !LINE_COMMENT.test(line)).length;
}

function readOnlyNames(objective: Pick<CatalogObjective, "starter">): ReadonlySet<string> {
  return new Set(objective.starter.filter((file) => file.readOnly).map((file) => file.name));
}
