/*
 * SaveV2 (`farmbots.save.v2`, AGENTS.md §5.6; M1 step 9, first-pass scope "progress first", user ruling
 * 2026-12-12): the types, limits and keys. Pure data, no I/O, no Node or browser API, so the client, the
 * tests and later the server can share it.
 *
 * First-pass scope. Live fields: progress (passes, concept credits, recap state, the worked-solution unlock),
 * code (the latest submission per objective), practice (drill progress), settings. Empty slots, present and
 * validated but with no behaviour until the deeper pass and balance checkpoint C1: `world`, `economy`,
 * `research`. Filling them later needs no migration: the shapes below already hold their data.
 *
 * Additions to the §5.6 sketch (each is state the credit and help rules need and cannot re-derive once
 * history is capped):
 * - PassRecord.credited: whether that pass earned a credit.
 * - ObjectiveProgress.failedRuns, lastRunHash, solutionUnlocked, assistNext: the help flow.
 * - ConceptProgress.mastered: the stored result of the mastery rule.
 */

import type { SourceFileV2, Wrapper } from "@/fixtures/engine/backend/lib/runner/contract";

/** The schema version this build writes. */
export const SAVE_SCHEMA = 2;
/** The localStorage key of the live save. */
export const SAVE_KEY = "farmbots.save.v2";
/** Set (to "v1-reset") when a first load found v1 keys and started fresh; the UI reads it, shows the notice, clears it. */
export const NOTICE_KEY = "farmbots.save.v2.notice";
/** Prefix of the keys the v1 save is copied to, once, kept one release. */
export const V1_BACKUP_PREFIX = "farmbots.v1backup:";
/** Prefix of the keys that keep the text of a save that would not load (suffix: the time of the load). */
export const CORRUPT_BACKUP_PREFIX = "farmbots.save.v2.corrupt:";
/** The key the current save is copied to just before an import replaces it. */
export const PRE_IMPORT_BACKUP_KEY = "farmbots.save.v2.before-import";

/** Every v1 key: exact names, plus the per-objective code prefix. Leave them alone (step 10 does the cutover). */
export const V1_KEYS: ReadonlyArray<string> = ["mm-farm-state", "fwr_layout", "fwr_practice"];
export const V1_CODE_PREFIX = "mm-strategy-code:";

/** The export file (AGENTS.md §5.6): at most 2 MB (2 x 1,048,576 UTF-8 bytes). */
export const MAX_EXPORT_BYTES = 2 * 1_048_576;
export const EXPORT_FORMAT = "farmbots-save";

export const MAX_OBJECTIVES = 256;
export const MAX_CONCEPTS = 256;
export const MAX_PASSES_PER_OBJECTIVE = 200;
export const MAX_DRILLS = 2_000;
export const MAX_SETTINGS = 64;
export const MAX_SETTING_STRING_CHARS = 4_096;
export const MAX_RESEARCH = 512;
export const MAX_RESOURCES = 64;
/** A concept recap is offered after this many failed runs in a row on the concept (AGENTS.md §5.6). */
export const RECAP_STREAK = 3;
/** The worked solution unlocks after this many failed runs on an objective. */
export const SOLUTION_UNLOCK_FAILS = 5;
/** Credits that master a concept. */
export const MASTERY_CREDITS = 3;

/** A JSON value, for the opaque slots (`world.islands`). */
export type JsonValue = null | boolean | number | string | ReadonlyArray<JsonValue> | { readonly [key: string]: JsonValue };

/** A setting's value: a JSON primitive. The play lane owns the keys. */
export type SettingValue = string | number | boolean | null;

/** One pass of an objective. */
export interface PassRecord {
  /** When it happened: epoch milliseconds. */
  readonly at: number;
  /** The graded code's hash (Verdict.codeHash). */
  readonly codeHash: string;
  /** The hidden-test seed of the run (Verdict.seed): the variant. */
  readonly seed: number;
  /** True when the worked solution was viewed first: an assisted pass never earns credit. */
  readonly assisted: boolean;
  /** True when this pass earned a credit. */
  readonly credited: boolean;
}

/** `open`: attempted, not yet passed. `passed`: passed at least once. */
export type ObjectiveStatus = "open" | "passed";

export interface ObjectiveProgress {
  readonly status: ObjectiveStatus;
  /** Oldest first, at most MAX_PASSES_PER_OBJECTIVE. */
  readonly passes: ReadonlyArray<PassRecord>;
  /** Failed runs counted so far (see progress.ts for what counts). */
  readonly failedRuns: number;
  /** runHash (game/progress.ts) of the files of the objective's previous counted or `ok` run; null before the first. */
  readonly lastRunHash: string | null;
  /** True once failedRuns reached SOLUTION_UNLOCK_FAILS; never reset. */
  readonly solutionUnlocked: boolean;
  /** True after the solution was viewed, until the next pass: that pass is `assisted`. */
  readonly assistNext: boolean;
}

export interface ConceptProgress {
  /** Credited passes over the objectives that cover the concept. */
  readonly credits: number;
  /** Failed runs in a row on the concept; any pass resets it. */
  readonly failStreak: number;
  /** True once failStreak reached RECAP_STREAK, until the player dismisses the recap. */
  readonly recapDue: boolean;
  /** The mastery rule's result (see progress.ts). Never reverts. */
  readonly mastered: boolean;
}

export interface SavedCode {
  readonly wrapper: Wrapper;
  readonly files: ReadonlyArray<SourceFileV2>;
}

/**
 * Drill progress for one drill id. Minimal first-pass shape: the drill pack (M2) can read it as "seen"
 * (attempts > 0), "solved" and a success rate. It never feeds mastery (v1's golden rule).
 */
export interface DrillProgress {
  readonly attempts: number;
  readonly correct: number;
  /** Whether the most recent attempt was correct. */
  readonly solved: boolean;
  readonly lastAt: number;
}

export interface SaveV2 {
  readonly schema: 2;
  /** Identifies this save across exports: `^[A-Za-z0-9_-]{1,64}$`. */
  readonly saveId: string;
  /** Epoch milliseconds of the last change. */
  readonly updatedAt: number;
  /** Empty slot (deeper pass). `tick` is a JS number: the "long tick". */
  readonly world: { readonly tick: number; readonly islands: { readonly [islandId: string]: JsonValue } };
  /** Empty slot (balance checkpoint C1). Each crop is its own resource. */
  readonly economy: { readonly resources: { readonly [resource: string]: number } };
  /** Empty slot (deeper pass). */
  readonly research: { readonly completed: ReadonlyArray<string> };
  readonly progress: {
    readonly objectives: { readonly [objectiveId: string]: ObjectiveProgress };
    /** Keyed by IB concept code (the registry's), such as `B2.2.2`. */
    readonly concepts: { readonly [conceptCode: string]: ConceptProgress };
    /** The objective the player is on, or null. */
    readonly current: string | null;
  };
  /** The latest submission per objective. */
  readonly code: { readonly [objectiveId: string]: SavedCode };
  readonly practice: { readonly [drillId: string]: DrillProgress };
  /** At most MAX_SETTINGS keys, JSON-primitive values. */
  readonly settings: { readonly [key: string]: SettingValue };
}

export type SaveErrorCode =
  | "bad-json"
  | "invalid"
  | "newer-schema"
  | "unsupported-schema"
  | "too-large"
  | "bad-format"
  | "bad-checksum"
  | "storage-failed"
  | "rejected";

/** A typed failure: never thrown for bad input. `path` names the offending field when one is known. */
export interface SaveError {
  readonly code: SaveErrorCode;
  readonly message: string;
  readonly path?: string;
}

export type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: SaveError };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function fail<T>(code: SaveErrorCode, message: string, path?: string): Result<T> {
  return { ok: false, error: path === undefined ? { code, message } : { code, message, path } };
}
