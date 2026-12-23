/*
 * The save's types, limits and keys (`farmbots.save.v2` is the storage key; the `schema` field is the
 * version). Pure data, no I/O, no Node or browser API, so the client, the tests and later the server can
 * share it.
 *
 * Schema 3 (SaveV3, also exported as `Save`) is the current save: universe brief v2 section 7.1, item U1. It
 * keeps schema 2's progress, code, practice and settings and adds steps, xp, daily, streak, coins, bests,
 * unlocks, farm, cosmetics, album and notices; the empty slots `world`, `economy` and `research` are gone.
 * SaveV2 stays below only as the input of the 2-to-3 migration (lib/save/storage.ts, MIGRATIONS[2]).
 *
 * Schema 2 (M1 step 9, first-pass scope "progress first", user ruling 2026-12-12). Live fields: progress (passes, concept credits, recap state, the worked-solution unlock),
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

import type { DailyGoal } from "@/content/economy/params";
import type { SourceFileV2, Wrapper } from "@/lib/runner/contract";

/** The schema version this build writes. */
export const SAVE_SCHEMA = 3;
/** The schema the 2-to-3 migration reads. */
export const SAVE_SCHEMA_V2 = 2;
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
/** The 1 file a database challenge's run leaves in the save: its query. Every other saved file is Java. */
export const SQL_CODE_FILE = "query.sql";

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
/** The worked solution unlocks after this many failed runs on an objective (founder 2026-12-22: 2; a challenge's Show me also waits for its last hint). */
export const SOLUTION_UNLOCK_FAILS = 2;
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
  /**
   * Every run that was not right and was the player's own: a failing verdict, a crash, a program that runs too long, and
   * (since the founder's "Typos count too", 23 Dec 2026) a program that does not start (compile_error) or that the rules
   * refuse (gate_error). Only the opening of Show me reads it; recaps and notes keep reading failedRuns. Saves written
   * before it existed read it as their failedRuns.
   */
  readonly notRightRuns: number;
  /** runHash (game/progress.ts) of the files of the objective's previous counted or `ok` run; null before the first. */
  readonly lastRunHash: string | null;
  /** True once notRightRuns reached SOLUTION_UNLOCK_FAILS; never reset. */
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

/** The schema 2 save: kept as the migration's input only. */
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

// ---------------------------------------------------------------------------------------------------
// Schema 3 (universe brief v2 section 7.1, item U1)
// ---------------------------------------------------------------------------------------------------

/** A lesson step's id: one to three `/`-separated parts (island/concept/step), opaque to the save. */
export const STEP_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}(\/[A-Za-z0-9._-]{1,64}){0,2}$/;
/** A crop's name as the engine's `Crop` enum writes it: new crops need no schema change. */
export const CROP_ID_PATTERN = /^[A-Z][A-Z0-9_]{0,31}$/;
/** An unlock id: `feature:`, `command:`, `crop:` or `machine:` and the id. */
export const UNLOCK_ID_PATTERN = /^(feature|command|crop|machine):[A-Za-z0-9._-]{1,64}$/;
/** A skin, decoration, set reward, album, badge, notice or island id. */
export const ITEM_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
/** A day key: the local calendar date after the 04:00 shift, `YYYY-MM-DD`. */
export const DAY_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const MAX_STEP_RECORDS = 1_024;
export const MAX_XP_SOURCES = 4_096;
export const MAX_CROP_IDS = 64;
export const MAX_UNLOCK_IDS = 1_024;
export const MAX_ISLANDS = 16;
export const MAX_SKINS = 64;
export const MAX_DECORATION_ITEMS = 128;
export const MAX_SET_REWARDS = 16;
export const MAX_ALBUM_SEEN = 1_024;
export const MAX_ALBUM_SETS = 16;
export const MAX_BADGES = 256;
export const MAX_NOTICES = 64;

/** One lesson step's record. `skipped` is set when passing the concept's gate challenge covered the step. */
export interface StepRecord {
  readonly done: boolean;
  /** Which try solved it (1 = first); null until solved. */
  readonly solvedOnTry: number | null;
  /** XP this step paid; 0 when skipped, or replayed, or not done. */
  readonly xpPaid: number;
  readonly answerShown: boolean;
  readonly skipped: "test-out" | null;
}

export interface StepsGroup {
  readonly records: { readonly [stepId: string]: StepRecord };
  /** The step the player stopped on, or null. */
  readonly current: string | null;
}

/** XP: the total (level is derived from it, never stored) and what each keyed source paid. */
export interface XpGroup {
  readonly total: number;
  /** Keys `step:<stepId>`, `challenge:<objectiveId>`, `mastery:<conceptCode>`: each pays once. Daily Review XP is not keyed. */
  readonly paid: { readonly [sourceKey: string]: number };
}

export interface DailyGroup {
  readonly goal: DailyGoal;
  /** The day key the counters below belong to; null before the first action. */
  readonly day: string | null;
  /** Learning XP earned today (steps, challenges, mastery, Daily Review). */
  readonly xp: number;
  readonly goalMet: boolean;
  /** Daily Review cards done today, 0 to 3. */
  readonly reviewCards: number;
  /** Farm runs done today, for the pay schedule. */
  readonly farmRuns: number;
}

export interface ComebackState {
  /** The streak count the comeback restores; 0 when none is on offer. */
  readonly oldCount: number;
  /** Epoch ms of the opening at which the comeback was offered; null when none is on offer. */
  readonly offeredAt: number | null;
  /** XP earned since it was offered. */
  readonly xp: number;
  /** The day key of the last comeback used. */
  readonly lastUsedDay: string | null;
}

export interface StreakGroup {
  readonly count: number;
  readonly best: number;
  /** The last day the streak covers: counted, or held by a freeze or the rest day. */
  readonly lastDay: string | null;
  /** Freezes held, 0 to 2. */
  readonly freezes: number;
  /** The highest multiple of 7 that has paid a freeze already. */
  readonly freezePaidAt: number;
  /** The rest weekday, 0 (Sunday) to 6 (Saturday), or null. */
  readonly restWeekday: number | null;
  /** The day key the rest weekday was last changed. */
  readonly restChangedDay: string | null;
  readonly comeback: ComebackState;
  /** The streak counts whose reward moment played (3, 7, 30, 100), ascending. */
  readonly moments: ReadonlyArray<number>;
}

export interface CoinsGroup {
  readonly count: number;
  readonly lifetime: number;
  /** Epoch ms of each crop's first harvest, by crop id. */
  readonly firstHarvest: { readonly [cropId: string]: number };
  /** Lifetime crops harvested by farm runs, by crop id. */
  readonly harvested: { readonly [cropId: string]: number };
  /** Every ripe crop harvested in a run the player saw on the field (lessons, challenges, later the own farm): the crop sign's ALL TIME. Counts no coins. */
  readonly cropsSeen: number;
}

/** A personal best: lower is better; `at` is epoch ms. */
export interface BestValue {
  readonly value: number;
  readonly at: number;
}

export interface ObjectiveBests {
  readonly ticks: BestValue | null;
  readonly compares: BestValue | null;
  readonly swaps: BestValue | null;
  readonly probes: BestValue | null;
}

export const BEST_METRICS = ["ticks", "compares", "swaps", "probes"] as const;
export type BestMetric = (typeof BEST_METRICS)[number];

export interface UnlocksGroup {
  readonly ids: ReadonlyArray<string>;
  readonly fieldLevel: number;
  /** Opened island ids, in game order. */
  readonly islands: ReadonlyArray<string>;
}

export interface FarmTile {
  readonly crop: string | null;
  readonly plantedAt: number;
  readonly growth: number;
  /** The number on a berry, petal flower or melon, 0 to 9 (a save made before 2026-12-23 has none: read as 0). */
  readonly number?: number;
  /** 0 to 100. */
  readonly moisture: number;
}

export interface FarmGroup {
  /** The long tick: a non-negative safe integer. */
  readonly tick: number;
  readonly width: number;
  readonly height: number;
  /** width x height tiles, row by row. */
  readonly tiles: ReadonlyArray<FarmTile>;
  /** The Farm Program: the same shape as saved code. */
  readonly program: SavedCode | null;
}

export interface PlacedItem {
  readonly item: string;
  /** 0 to 59, unique among the placed items. */
  readonly slot: number;
  /** Offsets in 0.5 m blocks. */
  readonly x: number;
  readonly y: number;
  /** Quarter turns, 0 to 3. */
  readonly rotation: number;
}

export interface CosmeticsGroup {
  readonly skins: ReadonlyArray<string>;
  readonly equipped: string | null;
  /** Owned copies of each decoration, at least 1. */
  readonly decorations: { readonly [itemId: string]: number };
  /** One-of-a-kind set rewards, owned once. */
  readonly setRewards: ReadonlyArray<string>;
  readonly placed: ReadonlyArray<PlacedItem>;
}

export interface Badge {
  readonly id: string;
  readonly at: number;
}

export interface AlbumGroup {
  readonly seen: ReadonlyArray<string>;
  /** Completed set page ids. */
  readonly sets: ReadonlyArray<string>;
  readonly badges: ReadonlyArray<Badge>;
}

export interface NoticesGroup {
  readonly shown: ReadonlyArray<string>;
  /** Epoch ms after which the "export your save" reminder is due; null when none is scheduled. */
  readonly exportReminderAt: number | null;
}

/**
 * Practice ("what you got wrong comes back", lib/game/practice.ts). One entry per topic that has returns still to come:
 * stage 1 is the exact missed step, 2 the topic's predict-2, 3 its fill-2. A topic that was answered right on all 3 leaves
 * `topics` and goes into `learned`. `seen` holds the last day a topic was practised, for the filler cards. A save without this
 * group loads with it empty, and its missed steps become due bit by bit (3 a day).
 */
export interface ReviewTopic {
  readonly stage: 1 | 2 | 3;
  /** Stage 2 and 3: the day key from which the next return is due. */
  readonly due: string;
  /** Stage 1: the exact step is due once the player has finished this many lessons in all (0: at once). */
  readonly lessons: number;
  /** The missed step that comes back first (stage 1). */
  readonly step: string;
  /** How many tries the miss took (Show me counts as a large number), to put the hardest first. */
  readonly tries: number;
}

export interface ReviewGroup {
  readonly topics: { readonly [concept: string]: ReviewTopic };
  readonly learned: ReadonlyArray<string>;
  readonly seen: { readonly [concept: string]: string };
  /** The day the "Quick practice" card was last offered after a lesson (once a day); null: never. */
  readonly offered: string | null;
  /** "Go for gold" notes, one per topic (lib/game/gold.ts); an older save loads with none. */
  readonly gold: { readonly [concept: string]: GoldNote };
}

/** A topic on its way to the gold stamp: its challenge was passed without Show me, which of the 2 practice questions were right on the first try, and the day of the last wrong answer. */
export interface GoldNote {
  readonly clean: boolean;
  readonly predict: boolean;
  readonly fill: boolean;
  readonly retry: string | null;
}

export const MAX_REVIEW_TOPICS = 256;

/** The current save. */
export interface SaveV3 {
  readonly schema: 3;
  /** Identifies this save across exports: `^[A-Za-z0-9_-]{1,64}$`. */
  readonly saveId: string;
  /** Epoch milliseconds of the last change. */
  readonly updatedAt: number;
  /** Epoch milliseconds of the last time the game was opened. */
  readonly openedAt: number;
  readonly progress: SaveV2["progress"];
  /** The latest submission per objective. */
  readonly code: SaveV2["code"];
  readonly practice: SaveV2["practice"];
  /** At most MAX_SETTINGS keys, JSON-primitive values. */
  readonly settings: SaveV2["settings"];
  readonly steps: StepsGroup;
  readonly xp: XpGroup;
  readonly daily: DailyGroup;
  readonly streak: StreakGroup;
  readonly coins: CoinsGroup;
  /** Per objective id. */
  readonly bests: { readonly [objectiveId: string]: ObjectiveBests };
  readonly unlocks: UnlocksGroup;
  readonly farm: FarmGroup;
  readonly cosmetics: CosmeticsGroup;
  readonly album: AlbumGroup;
  readonly notices: NoticesGroup;
  /** Practice returns (see ReviewGroup); an older save without it loads with it empty. */
  readonly review: ReviewGroup;
}

/** The save the game reads and writes today. */
export type Save = SaveV3;
