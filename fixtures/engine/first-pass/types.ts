// Play lane copy of backend's handoff 1b types (first-pass contract), byte-identical below this header.
// Source: ~/Developer/farm-bots-handoff/first-pass-1b/types/first-pass.ts, sha256 03336c049981cb919777f9c6f901bfcea0a862d3c2418a5b110c4e28f4d5299d, copied 2026-12-12 (adds StartFrame, RunPartStart).
// Replaced by backend's lib/content and lib/game/progress types in the integration PR; never edit by hand.

// Farm Bots: first-pass contract types, handoff 1b (backend lane, 2026-12-08).
//
// For the play lane's lesson -> challenge -> run -> results loop and its SQL and logic-gate editors, until the
// real catalog, saves and browser runtimes land (M1 steps 9-10 and the breadth pass). Self-contained: it needs
// nothing from handoff 1's contract.ts, and RuntimeVerdict is a structural subset of that file's Verdict, so a
// Java verdict is also a RuntimeVerdict.
//
// Stability:
// - STABLE: the catalog types that content:gen already emits (Catalog, CatalogIsland, CatalogObjective, IbTag,
//   PlayerFile, CatalogCrop, CatalogFeature). Fields are only ever added.
// - @unstable: everything marked so. The shape is the backend's plan; names may still change before the real
//   API lands, and play hears of every change first.
//
// User rulings behind this file: breadth-first first pass (2026-12-08): a short lesson plus one challenge per IB
// code, hidden tests decide; every island open from the start, with the next one in unlock order suggested
// (2026-12-08); 50-seed reference checks stay. The unlock order is AGENTS.md §3's island order (order 1-9).

// ---------------------------------------------------------------------------------------------------------------
// Catalog: lib/content/catalog.generated.json (content:gen; bundled at build from M1 step 10)
// ---------------------------------------------------------------------------------------------------------------

/** The 9 islands, in unlock order (CatalogIsland.order 1-9; Hedge Maze and Observatory are HL). */
export type IslandId =
  | "home-farm"
  | "market-town"
  | "harbor-warehouse"
  | "clockwork-workshop"
  | "archive-tower"
  | "signal-lighthouse"
  | "windmill-works"
  | "hedge-maze"
  | "observatory";

/** An IB DP CS understanding code, such as "B2.3.1" (/^[AB][1-4]\.\d\.\d+$/). */
export type IbCode = string;

export interface Catalog {
  readonly catalogVersion: 1;
  /** All 9 islands, sorted by order. */
  readonly islands: readonly CatalogIsland[];
  /** Every objective (challenge), in curriculum order: island order, then the island's own order. */
  readonly objectives: readonly CatalogObjective[];
  /** Gated Java features and the objective that unlocks each. Empty today: no v1 objective unlocks one. */
  readonly features: readonly CatalogFeature[];
  readonly crops: readonly CatalogCrop[];
  /** The player API (farmbots.api), for autocomplete and the codex. */
  readonly api: readonly unknown[];
  /** Empty in the first pass: research and the economy come in the deeper pass. */
  readonly research: readonly unknown[];
  /** @unstable Arrives with the breadth pass: one entry per in-scope IB code. */
  readonly concepts?: readonly Concept[];
  /** @unstable Arrives with the breadth pass: one lesson per in-scope IB code. */
  readonly lessons?: readonly Lesson[];
}

export interface CatalogIsland {
  readonly id: IslandId;
  readonly name: string;
  /** Unlock order, 1-9 (AGENTS.md §3). */
  readonly order: number;
  readonly goal: string;
  readonly hlOnly: boolean;
  /** The island's objective ids, in curriculum order. */
  readonly objectives: readonly string[];
}

export interface CatalogObjective {
  readonly id: string;
  readonly island: IslandId;
  readonly title: string;
  /** The sign's short goal: one sentence, at most 48 characters (AGENTS.md §5.8); null where content has none yet. */
  readonly goal: string | null;
  readonly ib: IbTag;
  /** "strategy-body": the player writes a method body; "none": whole files, the harness calls a method. */
  readonly wrapper: "strategy-body" | "none";
  /** Gated features open in this objective (derived by content:gen from earlier objectives' unlocks). */
  readonly featuresUnlocked: readonly string[];
  /** Gated features this objective unlocks. */
  readonly unlocks: readonly string[];
  /** Hidden cases per run, 20-40. */
  readonly caseCount: number;
  /** Markdown briefing; it ends with a line "Lesson: [Topic](lesson:<IbCode>)". */
  readonly briefing: string;
  /** Exactly 3: what to look at, the approach, a skeleton whose blanks are 8 underscores each. */
  readonly hints: readonly [string, string, string];
  readonly starter: readonly PlayerFile[];
  /** @unstable Absent means "java" (every objective today); "sql" and "gates" arrive with the breadth pass. */
  readonly runtime?: ChallengeRuntime;
}

export type ChallengeRuntime = "java" | "sql" | "gates";

export interface IbTag {
  readonly primary: IbCode;
  readonly secondary: readonly IbCode[];
  readonly subskills: readonly string[];
}

export interface PlayerFile {
  readonly name: string;
  readonly content: string;
  readonly readOnly: boolean;
}

/** A gated Java feature, such as "java.arraylist", and the objective that unlocks it. */
export interface CatalogFeature {
  readonly id: string;
  /** The unlocking objective's id and title. */
  readonly objective: string;
  readonly title: string;
  /** Its island's id and name, for "unlocks at Market Town". */
  readonly island: IslandId;
  readonly islandName: string;
}

export interface CatalogCrop {
  readonly id: "NONE" | "WHEAT" | "CORN" | "PUMPKIN" | "CARROT";
  readonly growTicks: number;
}

// ---------------------------------------------------------------------------------------------------------------
// Concepts and lessons (@unstable; docs/content/STYLE.md §3 sets the lesson layout)
// ---------------------------------------------------------------------------------------------------------------

/** @unstable One in-scope IB code: its lesson and its challenges (at least 1 in the first pass). */
export interface Concept {
  readonly code: IbCode;
  readonly island: IslandId;
  /** Plain words, such as "Loops". */
  readonly title: string;
  readonly hl: boolean;
  /** The challenge the first pass asks for, then any extra ones, all objective ids. */
  readonly challenges: readonly string[];
}

/** @unstable A short lesson in STYLE.md §3's layout. */
export interface Lesson {
  readonly code: IbCode;
  readonly island: IslandId;
  /** §3.1: the concept in plain words. */
  readonly title: string;
  /** §3.2: 1-2 sentences tying the concept to the island's task. */
  readonly whyHere: string;
  /** §3.3: markdown, reading grade <= 8. */
  readonly explain: string;
  /** §3.4: a complete example that runs; output comes from execution, never typed by hand. */
  readonly example: LessonExample;
  /** §3.5: a walk through the example. */
  readonly walkthrough: readonly WalkStep[];
  /** §3.6: 1-3 common mistakes. */
  readonly watchOut: readonly string[];
}

export type LessonExample =
  | {
      readonly kind: "java";
      readonly wrapper: "strategy-body" | "none";
      readonly files: readonly PlayerFile[];
      /** What the example prints (watch values included), locked by execution; null when it only changes the farm. */
      readonly output: string | null;
    }
  | { readonly kind: "sql"; readonly query: string; readonly result: SqlTable }
  | { readonly kind: "gates"; readonly circuit: Circuit; readonly truthTable: TruthTable };

export interface WalkStep {
  /** The example line this step explains (1-based). */
  readonly line: number;
  readonly text: string;
  /** Variable values after the line, for the auto-built trace table; absent when nothing changes. */
  readonly values?: Readonly<Record<string, string>>;
}

// ---------------------------------------------------------------------------------------------------------------
// Progress and island state (@unstable; derived from SaveV2 by lib/game/progress.ts, AGENTS.md §5.6)
// ---------------------------------------------------------------------------------------------------------------

/** @unstable What the map, island screens and results read. Computed from the save; never stored as is. */
export interface ProgressView {
  /** The island the learner is on now (SaveV2 progress.current). */
  readonly currentIsland: IslandId;
  /** The first island in unlock order with an unfinished concept, or null when all are done (the map highlights it). */
  readonly suggestedNext: IslandId | null;
  /** All 9 islands, in unlock order. */
  readonly islands: readonly IslandProgress[];
}

export interface IslandProgress {
  readonly id: IslandId;
  /** Always false in the first pass: every island is open (user ruling 2026-12-08). Kept for the deeper pass. */
  readonly locked: boolean;
  /** Concepts whose first-pass challenge is passed. */
  readonly conceptsDone: number;
  readonly conceptsTotal: number;
  readonly concepts: readonly ConceptProgress[];
}

export interface ConceptProgress {
  readonly code: IbCode;
  readonly lessonSeen: boolean;
  readonly challenges: readonly ChallengeProgress[];
  /** Mastery credits, 0-3 (AGENTS.md §5.6); 3 means mastered. */
  readonly credits: 0 | 1 | 2 | 3;
  /** 3 failed runs in a row set it; the game offers the lesson as a skippable recap. */
  readonly recapDue: boolean;
}

export interface ChallengeProgress {
  readonly objectiveId: string;
  /** "tried": at least one run, none passed. */
  readonly status: "new" | "tried" | "passed";
  /** The best hidden-test count so far, for "hidden tests 18/20"; null before the first run that got a verdict. */
  readonly bestCases: VerdictCases | null;
}

// ---------------------------------------------------------------------------------------------------------------
// Run start keyframe (@unstable until handoff 3, which brings real objective-run envelopes; M1 step 6)
// ---------------------------------------------------------------------------------------------------------------

/** The same type as handoff 1's contract.ts TileKey: "x,y", such as "3,0". */
export type StartTileKey = `${number},${number}`;

/** The same fields as handoff 1's contract.ts TileState. */
export interface StartTileState {
  readonly crop: "NONE" | "WHEAT" | "CORN" | "PUMPKIN" | "CARROT";
  /** The tick the crop was planted; -1 for an empty tile. May be negative at the start: a crop planted before tick 0. */
  readonly plantedAt: number;
  readonly moisture: number;
}

/**
 * The field before the first action, so a replay starts from the right state: from M1 step 6 every RunPart
 * carries it as `start` (handoff 1's RunPart & RunPartStart), objective runs and free-plot runs alike. A free-
 * plot run starts as {width: 12, height: 8, x: 0, y: 0, d: {}, shelf: null, ledger: null}. Replay oracle:
 * start, then any prefix of the action frames, then the end frame, gives the end state.
 */
export interface StartFrame {
  readonly width: number;
  readonly height: number;
  /** The drone before its first action; (0, 0) today. */
  readonly x: number;
  readonly y: number;
  /**
   * Every tile that is not empty at tick 0 (anything other than {crop: "NONE", plantedAt: -1, moisture: 0}), by
   * "x,y" in row order (y, then x). A tile not listed is empty. harvest-til-done, for example, starts with ripe
   * crops whose plantedAt is minus their grow ticks.
   */
  readonly d: Readonly<Record<StartTileKey, StartTileState>>;
  /** The shelf's items, left to right, when the scenario has a shelf; null otherwise. */
  readonly shelf: ReadonlyArray<number> | null;
  /** The ledger's entries, in order, when the scenario has a ledger; null otherwise. */
  readonly ledger: ReadonlyArray<number> | null;
}

/** What M1 step 6 adds to handoff 1's RunPart: use `RunPart & RunPartStart`. */
export interface RunPartStart {
  readonly start: StartFrame;
}

// ---------------------------------------------------------------------------------------------------------------
// Verdicts shared by every runtime
// ---------------------------------------------------------------------------------------------------------------

/** A structural subset of handoff 1's Verdict: a Java verdict (which adds ops) fits it as is. */
export interface RuntimeVerdict {
  readonly passed: boolean;
  /** In the objective's declaration order; a failed check's message names the category and one counterexample. */
  readonly checks: readonly CheckResult[];
  readonly cases: VerdictCases;
  /** SHA-256 hex of the normalized submission: a pass earns credit only with a new codeHash (AGENTS.md §5.6). */
  readonly codeHash: string;
  /** The seed the hidden cases came from; null for gates, whose truth table is exhaustive. */
  readonly seed: number | null;
}

export interface CheckResult {
  readonly id: string;
  readonly passed: boolean;
  /** null when passed. */
  readonly message: string | null;
}

export interface VerdictCases {
  readonly passed: number;
  readonly total: number;
}

// ---------------------------------------------------------------------------------------------------------------
// SQL (Archive Tower; @unstable): sql.js in a Web Worker, killed at 2 s (AGENTS.md §5.7)
// ---------------------------------------------------------------------------------------------------------------

/** @unstable */
export interface SqlSubmission {
  readonly v: 1;
  readonly objectiveId: string;
  /** The player's SQL, as typed. */
  readonly query: string;
}

/**
 * ok: the query ran; the verdict says whether it is right. sql_error: it did not parse or run (error says where).
 * time_limit: the 2 s worker limit. not_allowed: a statement kind this challenge forbids, such as DROP in a
 * SELECT challenge.
 */
export type SqlStatus = "ok" | "sql_error" | "time_limit" | "not_allowed";

/** @unstable Hidden cases: the visible tables plus 3 seeded variants, compared with the reference query's result. */
export interface SqlResult {
  readonly v: 1;
  readonly objectiveId: string;
  readonly status: SqlStatus;
  /** Present when status is ok. */
  readonly verdict: RuntimeVerdict | null;
  /** The player's result on the visible tables, at most 50 rows; null unless status is ok. */
  readonly preview: SqlTable | null;
  readonly error: SqlError | null;
  readonly elapsedMs: number;
}

export interface SqlTable {
  readonly columns: readonly string[];
  readonly rows: readonly (readonly SqlCell[])[];
  readonly rowCount: number;
  readonly truncated: boolean;
}

export type SqlCell = string | number | null;

export interface SqlError {
  readonly message: string;
  /** 1-based, in the editor's coordinates; null when sql.js gives no position. */
  readonly line: number | null;
  readonly column: number | null;
}

/** @unstable Backend-owned (lib/runtimes/sql); play's editor calls it. A new run cancels the previous one. */
export interface SqlRuntime {
  run(submission: SqlSubmission, signal?: AbortSignal): Promise<SqlResult>;
}

// ---------------------------------------------------------------------------------------------------------------
// Logic gates (Signal Lighthouse; @unstable): a topological evaluator checked by an exhaustive truth table
// ---------------------------------------------------------------------------------------------------------------

export type GateType = "AND" | "OR" | "NOT" | "NAND" | "NOR" | "XOR" | "XNOR";
export type Bit = 0 | 1;

/** @unstable A circuit as the editor builds it: ids are unique across inputs, gates and outputs. */
export interface Circuit {
  /** At most 8 inputs, so the truth table stays exhaustive. */
  readonly inputs: readonly CircuitPin[];
  readonly gates: readonly CircuitGate[];
  readonly outputs: readonly CircuitOutput[];
}

export interface CircuitPin {
  readonly id: string;
  /** Shown on the pin, such as "A". */
  readonly label: string;
}

export interface CircuitGate {
  readonly id: string;
  readonly type: GateType;
  /** Input pin or gate ids: 1 for NOT, 2 for the rest. */
  readonly in: readonly string[];
}

export interface CircuitOutput {
  readonly id: string;
  readonly label: string;
  /** The input pin or gate id that drives this output. */
  readonly from: string;
}

/** @unstable */
export interface GateSubmission {
  readonly v: 1;
  readonly objectiveId: string;
  readonly circuit: Circuit;
}

/** invalid_circuit: a cycle, a dangling or unknown id, a gate with the wrong number of inputs, or too many inputs. */
export type GateStatus = "ok" | "invalid_circuit";

/** @unstable */
export interface GateResult {
  readonly v: 1;
  readonly objectiveId: string;
  readonly status: GateStatus;
  /** Present when status is ok. Checks: matches-truth-table, then any allowed-gates or gate-count rule. */
  readonly verdict: RuntimeVerdict | null;
  /** Every input combination, in binary counting order; null unless status is ok. */
  readonly truthTable: TruthTable | null;
  readonly gateCount: number;
  /** What makes the circuit invalid; empty when status is ok. */
  readonly problems: readonly CircuitProblem[];
}

export interface TruthTable {
  readonly inputs: readonly string[];
  readonly outputs: readonly string[];
  readonly rows: readonly TruthRow[];
}

export interface TruthRow {
  readonly in: readonly Bit[];
  readonly expected: readonly Bit[];
  readonly got: readonly Bit[];
}

export interface CircuitProblem {
  /** The pin, gate or output at fault; null for the circuit as a whole (a cycle names one gate on it). */
  readonly id: string | null;
  readonly message: string;
}

/** @unstable Backend-owned (lib/runtimes/logic); synchronous: 8 inputs mean at most 256 rows. */
export interface GateRuntime {
  evaluate(submission: GateSubmission): GateResult;
}
