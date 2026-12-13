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

export interface RunResults {
  readonly rows: readonly ResultRow[];
  /** A method challenge's visible call and what it returned; null on a strategy objective. */
  readonly call: VisibleCall | null;
  /** What the pass paid (RunDone.reward), for the sheet's chip; null when it paid nothing or has no reward. */
  readonly xp: number | null;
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
  return { rows: rows.filter((row): row is ResultRow => row !== null), call: run?.call ?? null, xp };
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
