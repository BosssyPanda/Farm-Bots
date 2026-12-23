/*
 * Farm Bots contract v2 (M1 step 6): the run submission the server accepts, the request the engine reads, the
 * envelope it writes and the response the run API answers, with the limits and checks the server applies. It
 * replaces contract handoff 1's types stub (2026-12-07); the run API, the runners and (from M1 step 10) the
 * client share it.
 *
 * Mirrors the engine and AGENTS.md §5.2 (execution and statuses), §5.4 (step debugger) and §5.5 (contract v2)
 * as of M1 step 6. Each type names the engine source it mirrors. The types are handoff 1's, name for name and
 * shape for shape, plus the additions the lead approved for M1 step 6: the start keyframe (RunPart.start,
 * handoff 1b's StartFrame), the shelf and ledger frames (compare, swap, probe) and the end frame's shelf.
 *
 * The runtime code uses no Node API, so the client can import this file. mintRunId and interpretEngineExit
 * are for the server only: the server mints every runId, and only a runner reads an engine's exit.
 *
 * Stability: every field says "Stable." or carries an @unstable tag that names what changes and when.
 * Units: KB = 1,024 bytes; byte counts are UTF-8 bytes; character counts are Unicode code points. A cut
 * text keeps its first (cap - 1) characters and ends in "…" (U+2026), cap characters in all.
 */

// ---------------------------------------------------------------------------------------------------
// Statuses (AGENTS.md §5.2; engine/src/farmbots/core/Status.java)
// ---------------------------------------------------------------------------------------------------

/**
 * The 8 statuses of the engine's own enum (Status.java). Stable.
 *
 * Engine exit codes: 0 with an envelope for every status but infra_error; 2 with an infra_error
 * envelope; 3 when the JVM runs out of heap under -XX:+ExitOnOutOfMemoryError, with no envelope at all.
 * The runner maps exit 3 to memory_limit after the stderr marker line and to compile_error before it
 * ({@link interpretEngineExit}).
 */
export type EngineStatus =
  | "ok"
  | "gate_error"
  | "compile_error"
  | "runtime_error"
  | "time_limit"
  | "memory_limit"
  | "objective_locked"
  | "infra_error";

/**
 * The 2 statuses only the run API and the runners produce: no engine runs for them. Stable names. Their
 * response is built by {@link runApiResponse}; the HTTP status that carries each is {@link RUN_API_HTTP_STATUS}.
 */
export type RunnerStatus = "runner_busy" | "quota_exhausted";

/**
 * How a run ended: the 10 statuses of AGENTS.md §5.2. Stable.
 *
 * - `ok`: the program returned, or it spent the day's ticks (reaching `run.tickLimit` ends a day
 *   normally). `run` present; no diagnostics. Not a pass on its own: see {@link PassingRunResponse}.
 * - `gate_error`: the Gate refused the code after javac's analysis, before anything ran (codes
 *   `not-allowed`, `feature-locked`, the IB-style language rules, the structure rules such as
 *   `requires-method`). `run` null; 1 to 50 diagnostics.
 * - `compile_error`: javac's errors, a missing entry point (`entry-point`) or a compiler crash
 *   (`compiler.crash`). `run` null; 1 to 50 diagnostics. The runner also reports exit 3 before the
 *   marker line (javac ran out of memory) as compile_error, with one `compiler.crash` diagnostic.
 * - `runtime_error`: the program threw. `run` present, with the frames up to the throw and
 *   `run.runtimeError` set; no diagnostics. On an objective run the visible case threw; the verdict
 *   still comes from the hidden cases.
 * - `time_limit`: the wall-clock deadline (run mode 6 s, drill mode 3 s) counted from JVM start, which never
 *   strikes before the player's code has started: from the marker line the player has until the later of that
 *   deadline and 4 s (run mode) or 2 s (drill mode) after the marker; 1,000,000 engine calls on the free plot; or, on an objective's visible case, the limits every hidden
 *   case has (250 ms and 200,000 engine calls). `run` present with the partial frames recorded so far.
 *   `run` is null (with one `time-limit` diagnostic on the free plot) only when the limit struck before the
 *   player's own program began, now only a step's reference phase or a gap just after the marker: the client
 *   treats it as the server's trouble (infra_error's words), not as the player's loop.
 * - `memory_limit`: the 384 MB heap ran out after player code started (exit 3, no envelope). The runner
 *   builds this response: runId and objectiveId echoed, `run` and `verdict` null, one `memory-limit`
 *   diagnostic.
 * - `objective_locked`: the objective's island is not live yet. The run API answers it (HTTP 409) before
 *   any engine runs, only on the production deployment (`VERCEL_ENV` is `production`; previews and
 *   development run every registered objective); the engine never writes it. The response is built by
 *   {@link runApiResponse}: `runId` null, `objectiveId` the submission's, `run` and `verdict` null, one
 *   diagnostic with code `objective-locked`, `engineHash` "".
 * - `runner_busy`: no run slot is free (8 per server instance, no queue), or Vercel Sandbox refused to
 *   create a sandbox for rate or concurrency reasons. HTTP 429. Same shape, diagnostic code `runner-busy`.
 *   The RunController also builds it for a 429 that carries no contract body (a firewall rate-limit page).
 * - `quota_exhausted`: the month's Vercel Sandbox quota is spent; runs pause until the next cycle. HTTP
 *   429. Same shape, diagnostic code `quota-exhausted`. Reserved: no runner produces it until the Sandbox
 *   API's quota error is identified (M1 step 8 found no evidence of how it reports a spent quota).
 * - None of the three counts as a run: they never change the save (lib/game/progress.ts).
 * - `infra_error`: a request, runner or engine failure, never the player's code. `runId` and
 *   `objectiveId` null, `run` and `verdict` null, one diagnostic: `infra-request` (the request, from the
 *   engine's exit 2 or the run API), `infra-engine` (the engine's exit 2) or `infra-runner` (the runner:
 *   its configuration, a malformed or oversized envelope, a JVM that died or was stopped). The sandbox
 *   runner adds sandbox and transport failures (M1 steps 7-8).
 */
export type RunStatus = EngineStatus | RunnerStatus;

// ---------------------------------------------------------------------------------------------------
// Request (AGENTS.md §5.5; engine/src/farmbots/cli/RunRequest.java, core/Limits.java)
// ---------------------------------------------------------------------------------------------------

/**
 * The engine mode.
 * - `run`: runs the program on the field and returns the replay (`run` present). On a registered objective
 *   the field is the objective's visible case and the response adds the hidden cases' verdict (M1 step 6).
 * - `drill`: a lesson step's run (U2: Tweak, Fix, Write). `objectiveId` carries the step id (`B2.3.1/tweak`), `save` is
 *   null. The engine compares the program with the step's reference on 3 mini-cases and returns the case 0 replay in
 *   `run` plus a verdict (`completes`, `matches-goal`).
 * - `farm`: one run of the player's own farm (Farm Program on the saved field, 600 ticks, a living world).
 *   `objectiveId` is `farm`; `save` is {@link FarmRunSave}; the reply's `run.farm` carries the field afterwards and the
 *   harvest events when the run ended ok (engine/src/farmbots/cli/FarmCommand.java).
 * - `debug`: runs with statement probes and returns a trace (§5.4).
 * @unstable The engine has no debug mode until M2 step 5: a debug request ends infra_error (LocalRunner
 * answers it without starting the engine).
 */
export type RunMode = "run" | "debug" | "drill" | "farm";

/**
 * How the files become a program (verify/Wrapper.java). Stable.
 * - `strategy-body`: beginner islands. Exactly one file, `Strategy.java`, holding only the body of
 *   `public void run(Drone drone, Farm farm)`. The engine wraps it on line 1 without a newline, so the
 *   editor's line numbers are javac's.
 * - `none`: OOP islands. Complete files, one top-level type each. On the free plot, `public class Strategy`
 *   with `public void run(Drone drone, Farm farm)` and a public no-argument constructor is the entry point.
 *   An objective run calls what the objective's cases call: Strategy.run, or a method the objective
 *   requires, such as `int find(Ledger ledger, int target)`.
 */
export type Wrapper = "strategy-body" | "none";

/** One editor tab (verify/SourceFile.java). Stable. */
export interface SourceFileV2 {
  /** The file name: matches `^[A-Z]\w{0,40}\.java$`; unique within the request. Stable. */
  readonly name: string;
  /** The tab's full text. All files together: at most 40 KB (40,960 UTF-8 bytes). Stable. */
  readonly content: string;
}

/**
 * The request the engine reads (RunRequest.java). Every key is required and no other key is allowed:
 * anything else ends infra_error with code `infra-request`. The whole JSON text: at most 256 KB
 * (262,144 bytes), UTF-8 without a byte order mark. Stable.
 */
export interface RunRequestV2 {
  /** The contract version: always 2. Stable. */
  readonly v: 2;
  /**
   * The run's id: matches `^[A-Za-z0-9_-]{1,64}$`. The server mints it with a cryptographically random
   * value for every run ({@link mintRunId}); the hidden-test seed derives from it (SHA-256), so a
   * client-chosen value never reaches the engine. Stable.
   */
  readonly runId: string;
  /** The engine mode. See {@link RunMode}. */
  readonly mode: RunMode;
  /**
   * The objective: lowercase words joined by hyphens (`^[a-z0-9]+(-[a-z0-9]+)*$`), at most 64
   * characters. In run mode a registered objective runs its visible case and its hidden cases (M1 step 6);
   * exactly {@link FREE_PLOT_ID} runs on the free plot (12 x 8, empty, no shelf, no ledger) and is echoed.
   * The run API refuses every other id with HTTP 400 and `infra-request` (M1 step 8). In drill mode the id is a
   * step id instead ({@link STEP_ID_PATTERN}, at most 128 characters; the name is historical): an objective id and
   * `free-plot` are refused there. On the production deployment a registered objective of an island that is not
   * live answers objective_locked. Stable.
   */
  readonly objectiveId: string;
  /** How the files become a program. See {@link Wrapper}. Stable. */
  readonly wrapper: Wrapper;
  /** The editor tabs: 1 to 12 files; exactly one (`Strategy.java`) for `strategy-body`. Stable. */
  readonly files: ReadonlyArray<SourceFileV2>;
  /**
   * The player's save, or null.
   * @unstable SaveV2 (M1 step 9) defines it; until then the engine only checks it is an object or null.
   */
  readonly save: Readonly<Record<string, unknown>> | null;
}

/**
 * The /api/run body (M1 step 6), what the client hands to the RunController: the request without `runId`,
 * which the server mints; a body that carries one is refused. {@link parseRunSubmission} applies the
 * engine's rules before any engine starts. Stable.
 */
export type RunSubmissionV2 = Omit<RunRequestV2, "runId">;

// ---------------------------------------------------------------------------------------------------
// Response: envelope v2 (AGENTS.md §5.5; engine/src/farmbots/core/Envelope.java)
// ---------------------------------------------------------------------------------------------------

/**
 * What the client receives from /api/run: the engine's envelope v2 (Envelope.java: one line of JSON plus one
 * newline, keys in this order, at most 2,000,000 bytes, the newline not counted), or a response a runner or
 * the run API built without an envelope (memory_limit, compile_error from exit 3, infra_error). Stable.
 */
export interface RunResponseV2 {
  /** The contract version: always 2. Stable. */
  readonly v: 2;
  /**
   * The request's runId, echoed. null on infra_error (it never echoes request values) and on a
   * time_limit written before the request was read. Stable.
   */
  readonly runId: string | null;
  /** The request's objectiveId, echoed; null in the same cases as runId. Never "". Stable. */
  readonly objectiveId: string | null;
  /** How the run ended. See {@link RunStatus}. Stable. */
  readonly status: RunStatus;
  /**
   * Problems with the code or the request, in editor coordinates, sorted by file (request order) and
   * position: the first is the primary one. At most 50. Empty for ok and runtime_error. Stable.
   */
  readonly diagnostics: ReadonlyArray<Diagnostic>;
  /**
   * What ran on the field: the replay, its ticks and the program's output. On an objective run it is the
   * visible case (a typical case, one past the hidden ones, from the objective's fixed visible seed: the
   * same on every run and never a pinned edge case), run exactly as
   * the harness runs a hidden case: display only, the verdict decides. null when nothing ran on the field:
   * gate_error, compile_error, infra_error, a time_limit before player code started (a step drill's reference phase
   * included), and the
   * statuses built without an engine envelope (memory_limit, objective_locked, runner_busy,
   * quota_exhausted). Stable.
   */
  readonly run: RunPart | null;
  /**
   * The hidden harness's verdict, seeded by runId: present in drill mode (a step run) and in run mode on a registered
   * objective (from M1 step 6); null on the free plot, when nothing compiled or the Gate refused the code,
   * and on infra_error. A time_limit response carries the verdict as it stood (the unfinished cases fail
   * `completes`). Stable.
   */
  readonly verdict: Verdict | null;
  /**
   * @unstable Reserved by AGENTS.md §5.5 and never written yet. Its shape is defined with SaveV2
   * (M1 step 9); until then it is absent.
   */
  readonly delta?: unknown;
  /** The step debugger's trace, in mode `debug` on a run that compiled; absent otherwise. Stable since 2026-12-23. */
  readonly trace?: DebugTrace;
  /**
   * Autocorrect (user pick "Bossy fixes it", 2026-12-23): the small typos the engine repaired before it ran the player's
   * files, 1 to 3, in text order; present only when it repaired something, with `repaired`. Positions are 1-based
   * in the REPAIRED text; `from` is "" when something was missing (a ; ) or ()). Stable.
   */
  readonly fixes?: ReadonlyArray<RepairFix>;
  /** The files autocorrect changed, with their whole repaired text; present exactly when `fixes` is. Stable. */
  readonly repaired?: ReadonlyArray<RepairedFile>;
  /**
   * Autocorrect found two words that fit equally well and repaired nothing: the run is the compile_error as it was.
   * Positions are in the typed text. Never together with `fixes`. Stable.
   */
  readonly ask?: RepairAsk;
  /** The engine's identity and sizes. Stable. */
  readonly meta: RunMeta;
}

/** One repaired typo (Repairer.Fix). */
export interface RepairFix {
  readonly file: string;
  readonly line: number;
  readonly col: number;
  readonly endCol: number;
  readonly from: string;
  readonly to: string;
}

/** A file autocorrect changed. */
export interface RepairedFile {
  readonly name: string;
  readonly content: string;
}

/** The question when 2 words fit equally well (Repairer.Ask). */
export interface RepairAsk {
  readonly file: string;
  readonly line: number;
  readonly col: number;
  readonly endCol: number;
  readonly from: string;
  readonly options: readonly [string, string];
}

/** Envelope `meta` (Envelope.java). Stable. */
export interface RunMeta {
  /**
   * The engine build: the first 16 hex characters of SHA-256 over the engine sources, the --release level
   * and the javac version. A response a runner built carries the build it ran; one built before any engine
   * was known (the run API's request and configuration errors, a runner without a JDK or a jar) has "".
   * Stable.
   */
  readonly engineHash: string;
  /**
   * Milliseconds from the JVM's start to the envelope, JVM boot and compile included; 0 when the start is
   * unknown. A response a runner built has the runner's own time from the run's start; one the run API
   * built, the API's. Varies from run to run: never drive gameplay or the wait timer with it. Stable.
   */
  readonly elapsedMs: number;
  /**
   * UTF-8 bytes of the `run.frames` array text exactly as the engine wrote it; 0 when `run` is null.
   * Re-serializing the parsed frames can give another number (the engine writes `0.0` where JSON.stringify
   * writes `0`). Stable.
   */
  readonly frameBytes: number;
}

/** One problem, in editor coordinates (core/Diagnostic.java). Stable. */
export interface Diagnostic {
  /**
   * The kind of problem. Gate: `not-allowed` (the safety denylist and anything outside the Java the game
   * teaches), `feature-locked`, language rules such as `var`, `lambda`, `record`, `switch-arrow`,
   * `catch-throwable`, and structure rules `requires-method`, `requires-recursion`,
   * `requires-nested-loop`, `forbidden-symbol`. javac: its message key, such as
   * `compiler.err.cant.resolve.location`. Engine: `entry-point`, `compiler.crash`, `time-limit`,
   * `infra-request`, `infra-engine`. Runner and run API: `memory-limit`, `compiler.crash` (exit 3 before the
   * marker line), `infra-request`, `infra-runner`. Stable field.
   * @unstable The list grows as rules are added; show `message`, never a text keyed on `code` alone.
   */
  readonly code: string;
  /** The player file, such as `Strategy.java`; null when the problem has no place in the code. Stable. */
  readonly file: string | null;
  /**
   * Start line, 1-based, in editor coordinates: what the player typed (the hidden line-1 prefix is not
   * counted). 0 means no position. Stable.
   */
  readonly line: number;
  /** Start column, 1-based; a tab counts as one column. 0 means no position. Stable. */
  readonly col: number;
  /** End line of the span, 1-based. 0 means no position. Stable. */
  readonly endLine: number;
  /**
   * End column, exclusive: the column just after the span's last character (as Monaco's endColumn).
   * 0 means no position. Stable.
   */
  readonly endCol: number;
  /** Plain English for the player, at most 1,000 characters (cut with "…"). Stable. */
  readonly message: string;
  /** Only on `feature-locked`: the feature id, such as `java.arraylist`. Absent otherwise. Stable. */
  readonly feature?: string;
  /**
   * Only on `feature-locked`, when the content registry names the objective that unlocks the feature.
   * Absent otherwise. Stable.
   */
  readonly unlockedBy?: string;
}

/** The same type as {@link TileKey}: "x,y", such as "3,0" (contract handoff 1b's name). Stable (M1 step 6). */
export type StartTileKey = TileKey;

/** The same fields as {@link TileState} (contract handoff 1b's name). Stable (M1 step 6). */
export type StartTileState = TileState;

/**
 * The field before the first action (Frame.startJson, M1 step 6), so a replay starts from the right state. A
 * free-plot run starts as {width: 12, height: 8, x: 0, y: 0, d: {}, shelf: null, ledger: null}; an objective
 * run starts from its visible case's plot. Replay oracle: the start, then any prefix of the stored frames,
 * then the end frame, gives the run's final state. It counts toward the envelope's 2,000,000 bytes, and the
 * engine never drops it. Stable.
 */
export interface StartFrame {
  /** Columns of the field. Stable. */
  readonly width: number;
  /** Rows of the field. Stable. */
  readonly height: number;
  /** The drone's column before its first action (0 on every field so far). Stable. */
  readonly x: number;
  /** The drone's row before its first action (0 on every field so far). Stable. */
  readonly y: number;
  /**
   * Every tile that is not empty at tick 0 (anything other than {crop: "NONE", plantedAt: -1, moisture: 0}),
   * by `"x,y"` in row order (y, then x). A tile not listed is empty. plantedAt may be negative: a crop
   * planted before tick 0 (harvest-til-done starts with ripe crops planted their grow ticks before it).
   * Stable.
   */
  readonly d: Readonly<Record<StartTileKey, StartTileState>>;
  /** The shelf's items, left to right, when the field has a shelf; null otherwise. Stable. */
  readonly shelf: ReadonlyArray<number> | null;
  /** The ledger's entries, in order, when the field has a ledger; null otherwise. The ledger never changes. Stable. */
  readonly ledger: ReadonlyArray<number> | null;
}

/** One tile of the farm, in the shape of the save's farm group (lib/save/types.ts FarmTile). */
export interface FarmFieldTile {
  readonly crop: Exclude<CropName, "NONE"> | null;
  readonly plantedAt: number;
  /** Half ticks of growth: 2 for each tick at full speed; ripe at twice the crop's grow ticks. */
  readonly growth: number;
  /** The number on a berry (sweetness), petal flower (height) or melon (size), 1 to 9; 0 elsewhere. Absent in a save made before 2026-12-23. */
  readonly number?: number;
  readonly moisture: number;
}

/**
 * Which rule a harvest met: corn on (x + y) % 2 == 0 pays double (checkerboard), a full ripe pumpkin row +20 (row), a ripe sunflower
 * strip of the season's length +10 (strip), a gourd of a group harvested whole pays double (group); unpaid: a berry not higher than
 * the berries west of it, a petal flower that is not the row's tallest, a melon not bigger than those harvested before: it pays nothing.
 */
export type FarmBonus = "checkerboard" | "row" | "strip" | "unpaid" | "group";

/** One harvested crop; `t` is the farm clock after the harvest. */
export interface FarmHarvest {
  readonly t: number;
  readonly x: number;
  readonly y: number;
  readonly crop: Exclude<CropName, "NONE">;
  readonly bonus: FarmBonus | null;
  /** Extra coins: 1 for each clover touching the crop (0 elsewhere). */
  readonly plus: number;
}

/** One Packing Press call that made packs. */
export interface FarmPack {
  readonly t: number;
  readonly crops: number;
  readonly packs: number;
}

/** A payment that is not a crop or a pack: the Bin Silo (crops kept), the Price Board (probes made), the Crate Stacker (crates in turn). */
export interface FarmDeal {
  readonly t: number;
  readonly what: "silo" | "board" | "stacker";
  readonly count: number;
}

/** run.farm (core/FarmResult.java). Coins are not counted by the engine: lib/game/farmPay.ts adds them up. */
export interface FarmPart {
  readonly field: { readonly tick: number; readonly width: number; readonly height: number; readonly tiles: ReadonlyArray<FarmFieldTile> };
  readonly harvests: ReadonlyArray<FarmHarvest>;
  readonly packs: ReadonlyArray<FarmPack>;
  readonly deals: ReadonlyArray<FarmDeal>;
}

/** The `save` of a farm request (cli/FarmRequest.java): the saved field and the unlock ids (crop:corn, machine:row-cart, feature:...). */
export interface FarmRunSave {
  readonly farm: { readonly tick: number; readonly width: number; readonly height: number; readonly tiles: ReadonlyArray<FarmFieldTile> };
  readonly unlocks: ReadonlyArray<string>;
}

/** What M1 step 6 added to handoff 1's RunPart (contract handoff 1b's name); RunPart includes it. Stable. */
export interface RunPartStart {
  readonly start: StartFrame;
}

/** What ran (Envelope.RunPart). Stable. */
export interface RunPart {
  /** The field before the first action: always the first key. See {@link StartFrame}. Stable (M1 step 6). */
  readonly start: StartFrame;
  /**
   * The replay: one frame per drone action and per shelf or ledger operation, in order, then the end frame,
   * always last. At most 5,000 frames and 2,000,000 bytes of envelope: when the run produced more, the
   * engine keeps the longest prefix that fits plus the end frame and sets framesTruncated. As a last resort
   * (the end frame alone over the byte cap) the array is empty. Stable.
   */
  readonly frames: ReadonlyArray<Frame>;
  /** Every frame the run produced, stored or not, the end frame included. Stable. */
  readonly frameCount: number;
  /** True exactly when `frames` holds fewer frames than `frameCount`. Stable. */
  readonly framesTruncated: boolean;
  /** World ticks the run spent: the authoritative count. Never above tickLimit. Stable. */
  readonly ticks: number;
  /**
   * The counted operations of the run on the field: on an objective run, the visible case's, on the
   * objective's fixed visible seed, so one program counts the same whatever the runId (this is the number a
   * personal best compares; `verdict.ops` sums the hidden cases and changes with every run); on a free-plot
   * run, the run's own (zeros: the free plot has no shelf or ledger). Stable.
   */
  readonly ops: VerdictOps;
  /**
   * The day's tick budget; reaching it ends the run as ok. 5,000 on the free plot; an objective run has its
   * visible case's own. Read it, never hard-code it. Stable.
   */
  readonly tickLimit: number;
  /**
   * What the program printed to System.out and System.err, interleaved in order: the first 16 KB
   * (16,384 UTF-8 bytes), never ending in a broken character. On an objective run, only the visible case's
   * output. Stable.
   */
  readonly stdout: string;
  /** True when the program printed more than 16 KB. Stable. */
  readonly stdoutTruncated: boolean;
  /** The exception that ended the run: non-null exactly when status is runtime_error. Stable. */
  readonly runtimeError: RuntimeError | null;
  /** Distinct watch names ignored because 32 names were already watched, counted up to 1,000. Stable. */
  readonly watchNamesDropped: number;
  /**
   * The visible call of a method challenge, such as `splitHarvest(12, 5) returned 2`: non-null exactly when
   * the visible case calls a Strategy method that the objective's structure rules declare (a HARNESS
   * requiresMethod rule), whatever the run's status, so a runtime_error inside the call still shows it.
   * Null on a strategy-body objective (the visible case calls Strategy.run) and on the free plot. Only the
   * visible case appears; hidden cases never reach the envelope. The key is always written. Stable (M1 step 10).
   */
  readonly call: VisibleCall | null;
  /**
   * The tiles of the visible field that ended other than the goal says, in reading order (row by row from the top),
   * at most {@link MAX_WRONG_TILES}: null when nothing differs, the visible run passed or did not finish, or the
   * objective names no single right field (today the Home Farm challenges that plant a fixed pattern, and every lesson
   * step). Only the visible case ever fills it, never a hidden one. The engine always writes the key; it is optional
   * here only so replies recorded before 2026-12-22 still read. Stable (2026-12-22).
   */
  readonly wrongTiles?: ReadonlyArray<WrongTile> | null;
  /**
   * Only on a farm run that ended ok (mode `farm`): the field afterwards and one event per harvested crop. Absent on
   * every other run, and on a farm run that crashed or timed out: then the browser keeps the field as it was. Stable.
   */
  readonly farm?: FarmPart;
}

/** A tile of the visible field that ended wrong: where it is and the crop the goal has there (`NONE`: it should be empty). */
export interface WrongTile {
  readonly x: number;
  readonly y: number;
  readonly crop: CropName;
}

/**
 * The visible case's call of a method challenge (Envelope.VisibleCall). Every argument and the return value
 * is a Java source literal, written by the engine from the value (never by player code):
 * - int `12`, `-3`; long `12L`; boolean `true`, `false`; null `null`.
 * - double: Java's Double.toString (`3.5`, `-0.0`, `1.0E-5`); `Double.NaN`, `Double.POSITIVE_INFINITY` and
 *   `Double.NEGATIVE_INFINITY` when not finite.
 * - String: double-quoted with Java escapes `\"`, `\\`, `\n`, `\t`, `\r`; every other control character and every
 *   non-ASCII character (each UTF-16 unit) as `\uXXXX` with uppercase hex digits. A String is therefore pure ASCII.
 * - arrays as initializers: `{3, 1, 2}`, `{}`, `{"a", "b"}`, `{{1, 2}, {3}}`.
 * Stable (M1 step 10).
 */
export interface VisibleCall {
  /** The Strategy method's name, such as `splitHarvest`. */
  readonly method: string;
  /**
   * One literal per argument, in order, as the case passed them (an array argument shows its contents before the
   * call, even if the method changed it). An engine object appears as its lowercase type name: `shelf`, `ledger`,
   * `farm` or `drone`; its contents are in `run.start`. Never capped.
   */
  readonly args: ReadonlyArray<string>;
  /**
   * The return value as a literal, by the method's declared return type; null when the method is void, and also
   * when it did not return (it threw, or the run hit time_limit or memory_limit inside it: the status says
   * which). The return value is player-made, so a literal longer than 1,000 characters is cut at 1,000 characters,
   * never inside an escape sequence, and "…" (U+2026) is appended: at most 1,001 characters. The formatter
   * escapes every non-ASCII character, so a raw "…" only ever appears as this marker.
   */
  readonly returned: string | null;
  /**
   * The one right return value for this call, as a literal of the same kind as `returned` (same rules, same cap),
   * for the results board's "what was expected" (founder ruling 2026-12-13). Null when the objective's checks name
   * no single right value: today every method challenge that returns an array or nothing (void), and an answer
   * many values satisfy, such as test-the-packer's test plans. The engine writes it from the checks, never from
   * player code, and the content tests hold it equal to what the reference solution returns. A double may differ
   * from a passing `returned` in its last digits, since the checks allow a relative tolerance of 1e-6. The key is
   * always written. Stable (2026-12-13).
   */
  readonly expected: string | null;
}

/**
 * A drone action (core/Frame.java, Frame.Kind). Stable.
 * @unstable M1 step 9 adds `water` (drone.water()), additively. Replay an unknown action as a plain
 * delta: apply `d` and `w` and put the drone at `x`, `y`.
 */
export type DroneAction = "move" | "plant" | "harvest" | "scan" | "water" | "rest" | "load" | "pack" | "shuffle";

/**
 * What a frame records: a drone action, a shelf or ledger operation (M1 step 6), then `end`. Stable.
 * @unstable The drone actions grow: see {@link DroneAction}.
 */
export type FrameAction = DroneAction | "compare" | "swap" | "probe" | "end";

/** A tile key: `"x,y"`, such as `"3,0"`. Stable. */
export type TileKey = `${number},${number}`;

/** The keys every frame has (core/Frame.java; core/FrameRecorder.java). Stable. */
interface FrameFields {
  /**
   * The world tick after the action. Never decreases, but does not step by 1: a scan costs 0 ticks (the
   * same t as the frame before), a move 1, a plant or a harvest 2, Shelf.compare, Shelf.swap and
   * Ledger.probe 1 each; a truncated replay skips frames. Map a tick to the last frame whose t is at most
   * that tick. The end frame's t equals `run.ticks`, except when the run ended inside an action (a limit
   * struck it), where `run.ticks` is larger. Stable.
   */
  readonly t: number;
  /** The action; `end` only on the last frame. See {@link FrameAction}. Stable. */
  readonly a: FrameAction;
  /** The drone's column after the action: 0-based, left to right. A shelf or ledger frame leaves it as it was. Stable. */
  readonly x: number;
  /** The drone's row after the action: 0-based, top to bottom (NORTH is y - 1, SOUTH y + 1). Stable. */
  readonly y: number;
  /**
   * Tiles that changed, by `"x,y"`. An action frame holds at most the one tile its action changed (a
   * plant; a harvest that took a ripe crop), else `{}`: a move, a scan and a harvest of an empty or unripe
   * tile change nothing, and a shelf or ledger frame always holds `{}`. The end frame holds every tile
   * changed during the run, in row order (y, then x), so any prefix of the frames followed by the end frame
   * replays to the run's final state. Stable.
   */
  readonly d: Readonly<Record<TileKey, TileState>>;
  /**
   * Watched values that changed since the previous stored frame. watch() records no frame: its changes
   * ride on the next frame. The end frame holds every watched value (at most 32 names), in the order the
   * names were first watched. Display only: grading never reads watches. Stable.
   */
  readonly w: Readonly<Record<string, WatchValue>>;
  /**
   * Only on a farm run, only on a frame a Tractor made (Tractor Bench): the tractor of row `who - 1`, 1 to 8. Absent for Bossy.
   * The frames of all tractors are merged in the order of `t`. For a tractor, `x` and `y` are that tractor's tile.
   */
  readonly who?: number;
}

/** A drone frame: a move, plant, harvest or scan. Stable. */
export interface DroneFrame extends FrameFields {
  readonly a: DroneAction;
}

/**
 * A shelf frame (M1 step 6), recorded once the operation happened: a refused call (an index off the shelf)
 * and Shelf.size() record nothing. Replay: a compare's result is sign(shelf[i] - shelf[j]) on the replayed
 * shelf; a swap exchanges shelf[i] and shelf[j]. Stable.
 */
export interface ShelfFrame extends FrameFields {
  readonly a: "compare" | "swap";
  /** The first item's index, 0-based. Stable. */
  readonly i: number;
  /** The second item's index, 0-based. Stable. */
  readonly j: number;
}

/**
 * A ledger frame (M1 step 6): a probe of entry i, recorded once it happened (a refused call records
 * nothing). Replay: the probed value is start.ledger[i]. Stable.
 */
export interface LedgerFrame extends FrameFields {
  readonly a: "probe";
  /** The entry's index, 0-based. Stable. */
  readonly i: number;
}

/** The end frame, always last: every changed tile and every watched value, then the shelf. Stable. */
export interface EndFrame extends FrameFields {
  readonly a: "end";
  /**
   * The shelf's final order, its last key (M1 step 6): the start's items as the swaps left them, or null
   * when the field has no shelf. The ledger never changes, so the end frame carries none. Stable.
   */
  readonly shelf: ReadonlyArray<number> | null;
}

/** One replay frame (core/Frame.java; core/FrameRecorder.java): a union on `a`. Stable. */
export type Frame = DroneFrame | ShelfFrame | LedgerFrame | EndFrame;

/**
 * A crop's name (farmbots.api.Crop). Grow ticks: WHEAT 4, CORN 6, PUMPKIN 10, CARROT 5; they reach the
 * client through the content catalog.
 * @unstable Later islands add crops, additively.
 */
export type CropName = "NONE" | "WHEAT" | "CORN" | "PUMPKIN" | "CARROT" | "SUNFLOWER" | "BERRY" | "PETAL" | "MELON" | "CLOVER" | "GOURD";

/** A tile's state: a `d` entry (Frame.TileState). Stable. */
export interface TileState {
  /** The crop growing there; `NONE` when the tile is empty. Stable. */
  readonly crop: CropName;
  /**
   * The tick the crop was planted (the plant frame's t), or -1 when the tile is empty; negative in a start
   * tile planted before tick 0. The crop is ripe once the tick minus plantedAt reaches its grow ticks.
   * Stable.
   */
  readonly plantedAt: number;
  /**
   * Soil moisture.
   * @unstable 0 on every field so far. M1 step 9 adds moisture decay (1 per 10 ticks) and drone.water()
   * (+40), additively.
   */
  readonly moisture: number;
}

/**
 * A watched value (core/DroneImpl.java watch overloads). Stable.
 * - int: a JSON integer.
 * - double: a JSON number as Java prints it (`0.0`, `0.25`, `1.0E10`), except NaN, Infinity and
 *   -Infinity, which arrive as the strings "NaN", "Infinity" and "-Infinity".
 * - boolean: true or false.
 * - String: a JSON string cut to 120 characters; null for a null String.
 *
 * Watch names are cut to 40 characters; names equal after the cut are one watch. At most 32 names per
 * run, kept in first-watched order; later new names are dropped and counted in watchNamesDropped.
 * @unstable The 40-character name cap is provisional (core/Limits.java).
 */
export type WatchValue = number | boolean | string | null;

/** The exception that ended a run (Envelope.RuntimeError). Stable. */
export interface RuntimeError {
  /**
   * The exception class's simple name, such as `IllegalStateException`, `ArithmeticException` or
   * `StackOverflowError`; at most 1,000 characters. Stable.
   */
  readonly type: string;
  /** Its message, at most 1,000 characters (cut with "…"); "" when it has none. Stable. */
  readonly message: string;
  /** The player file of the innermost player stack frame; null (with line) when unknown. Stable. */
  readonly file: string | null;
  /** The editor line in that file, 1-based; null (with file) when unknown. Stable. */
  readonly line: number | null;
}

// ---------------------------------------------------------------------------------------------------
// Verdict and the pass rule (AGENTS.md §5.5; engine/src/farmbots/harness/Verdict.java)
// ---------------------------------------------------------------------------------------------------

/** One check of a verdict (Verdict.CheckVerdict): a passed check has no message, a failed one has one. Stable. */
export type VerdictCheck =
  | { readonly id: string; readonly passed: true; readonly message: null }
  | { readonly id: string; readonly passed: false; readonly message: string };

/**
 * Counted operations (Verdict.Ops): summed over the hidden cases that ran in `verdict.ops`, the visible
 * case's own in `run.ops`. Stable.
 */
export interface VerdictOps {
  /** Shelf.compare calls. Stable. */
  readonly compares: number;
  /** Shelf.swap calls. Stable. */
  readonly swaps: number;
  /** Ledger.probe calls. Stable. */
  readonly probes: number;
}

/**
 * The hidden harness's verdict (harness/Verdict.java). Deterministic: the same seed and code give
 * byte-identical verdict JSON. Stable.
 */
export interface Verdict {
  /**
   * True exactly when every check passed (there is always at least one). Not a pass on its own: see
   * {@link PassingRunResponse}. Stable.
   */
  readonly passed: boolean;
  /**
   * One entry per check, not per hidden case: `completes` first (every case finished without an error
   * or a limit), then the objective's checks in declaration order. A failed check's message names the
   * category and its first failing case (rule R5), or says the case could not be checked; at most 1,000
   * characters. Case counts are in `cases`. Stable.
   */
  readonly checks: ReadonlyArray<VerdictCheck>;
  /** The run's hidden-test seed: 0 to 2^53 - 1 (a safe JavaScript integer), from runId via SHA-256. Stable. */
  readonly seed: number;
  /**
   * The graded code: the first 16 hex characters of SHA-256 over the wrapper and every file's name and
   * content, in request order. Mastery credit needs a new codeHash (AGENTS.md §5.6). Stable.
   */
  readonly codeHash: string;
  /** Shelf and ledger operations counted over the cases that ran. Stable. */
  readonly ops: VerdictOps;
  /**
   * Hidden cases: how many passed every check, out of the objective's total. This feeds the Results
   * screen's "hidden tests x/y" (AGENTS.md §6.4). A case that never ran (time_limit) counts in the total
   * but not as passed. Stable.
   */
  readonly cases: VerdictCases;
}

/** Hidden-case counts of a verdict. Stable. */
export interface VerdictCases {
  /** Cases that passed every check. Stable. */
  readonly passed: number;
  /** All the objective's cases: 10 to 40 (content uses 20 to 40). Stable. */
  readonly total: number;
}

/**
 * A response that passes: status `ok` and `verdict.passed` (AGENTS.md §5.5). Anything else is not a
 * pass, including a time_limit response whose finished cases all passed. See {@link isPassingRunResponse}.
 * Stable.
 */
export type PassingRunResponse = RunResponseV2 & {
  readonly status: "ok";
  readonly verdict: Verdict & { readonly passed: true };
};

// ---------------------------------------------------------------------------------------------------
// RunController: the client side of a run (M1 step 10, lib/client/runController.ts). Interfaces only.
// ---------------------------------------------------------------------------------------------------

/** Nothing in flight and no reply held. Stable. */
export interface RunIdle {
  readonly phase: "idle";
}

/** One run in flight. Stable. */
export interface RunRunning {
  readonly phase: "running";
  /** What submit() accepted. Stable. */
  readonly submission: RunSubmissionV2;
  /** performance.now() when submit() accepted the run. Stable. */
  readonly startedAt: number;
  /**
   * Milliseconds since submit() accepted the run, on the monotonic clock (performance.now()): the
   * source of the run bar's "Checking your code · 3.2 s". Read it from the timer's own frame loop: the
   * controller does not notify subscribers as time passes. Stable.
   */
  elapsedMs(): number;
}

/** The run's one reply has arrived. Stable. */
export interface RunDone {
  readonly phase: "done";
  /** What submit() accepted. Stable. */
  readonly submission: RunSubmissionV2;
  /**
   * The server's one reply, or the response the controller built for a transport or HTTP failure.
   * Stable.
   */
  readonly response: RunResponseV2;
  /**
   * True exactly when this reply changed the save (lib/game/progress.ts applyRun), always for
   * `submission.objectiveId` in mode `run`: a status `ok` reply, or a runtime_error, time_limit or
   * memory_limit reply whose code changed since the objective's previous run, which moves only the help
   * counters (AGENTS.md §2 "Crash runs", user ruling 2026-12-12). Every other reply leaves the save as
   * it was, and no reply ever changes passes, mastery, saved code or the world unless it is `ok`
   * (regression C15). The controller makes the change; UI code never writes the save from a response.
   * Stable.
   */
  readonly saveCommitted: boolean;
  /**
   * What this reply's pass paid, when the reply committed a pass to the save; null for every other reply, a
   * failed run included. The pass sheet's "+N XP" and level-up read it. Stable.
   */
  readonly reward: RunReward | null;
}

/**
 * What a committed pass paid (lib/game/progress.ts applyRun): the XP it added to the save (the challenge's XP on its
 * first pass, plus mastery XP for each concept the pass mastered, so 0 on a repeat pass that masters nothing), the
 * levels it crossed as [from, to] or null, and whether it was the challenge's first pass. Stable.
 */
export interface RunReward {
  readonly xp: number;
  readonly levelUp: readonly [number, number] | null;
  readonly firstPass: boolean;
  /** The steps of this run's visible case (null when none) and the best before it (null when it had no best). A new best is ticks < oldBestTicks, or any ticks with no old best. */
  readonly ticks: number | null;
  readonly oldBestTicks: number | null;
  /** Topics (concept codes) this pass mastered: the gold stamp. */
  readonly mastered: ReadonlyArray<string>;
  /** Right answers in a row this session: passes since the last run that was not right. Effects only, never XP. */
  readonly rightRow: number;
}

/** The controller's state: idle, running or done. Stable. */
export type RunControllerState = RunIdle | RunRunning | RunDone;

/** How a submitted run ended: its reply arrived, or abort() cancelled it. Stable. */
export type RunEnd = { readonly kind: "done"; readonly state: RunDone } | { readonly kind: "aborted" };

/**
 * What submit() returns: accepted, with a promise that settles once when the run ends (it never
 * rejects), or refused because a run is in flight. Stable.
 */
export type SubmitResult =
  | { readonly accepted: true; readonly ended: Promise<RunEnd> }
  | { readonly accepted: false; readonly reason: "already-running" };

/**
 * The client side of a run (M1 step 10), implemented by `createRunController` in lib/client/runController.ts.
 *
 * - Single flight: at most one run is in flight. submit() while running is refused and changes
 *   nothing; it never queues.
 * - One server reply per run, no streaming (AGENTS.md §2, "Run wait", user ruling 2026-12-07):
 *   nothing arrives before the reply. The UI shows Bossy's prep animation and the timer from
 *   RunRunning.elapsedMs(), then replays `response.run.frames` from `response.run.start`.
 * - The save changes only on an `ok` response for the same objectiveId, or on a crash reply that
 *   moves the help counters (C15 and AGENTS.md §2 "Crash runs"): see RunDone.saveCommitted.
 * - The server mints `runId`; the client never sends one (RunSubmissionV2).
 * - An outcome never throws or rejects: transport and HTTP failures become a RunResponseV2 the
 *   controller builds. A contract reply (infra_error, objective_locked, runner_busy, quota_exhausted) passes
 *   through as it is. Without a contract body: no answer at all is `infra-network`; HTTP 429 is a
 *   controller-built runner_busy (code `runner-busy`, {@link RUNNER_BUSY_MESSAGE}), because Vercel's
 *   firewall rate limit answers with its own page; every other unreadable reply is `infra-reply`.
 */
export interface RunController {
  /** The current state. Stable. */
  getState(): RunControllerState;
  /**
   * Calls listener after every phase change: idle to running, running to done, running to idle
   * (abort), done to running (the next submit). Never as time passes. Returns the unsubscribe function.
   * Stable.
   */
  subscribe(listener: (state: RunControllerState) => void): () => void;
  /**
   * Submits a run from idle or done (a held reply is replaced). Refused with
   * `{accepted: false, reason: "already-running"}` while a run is in flight. Stable.
   */
  submit(submission: RunSubmissionV2): SubmitResult;
  /**
   * Cancels the run in flight: aborts the request, returns to idle at once and settles that run's
   * `ended` promise with `{kind: "aborted"}`. A reply that still arrives is dropped and the save does
   * not change. Does nothing when no run is in flight. Whether the server also ends the sandbox early
   * is the run API's concern (M1 step 7). Stable.
   */
  abort(): void;
}

// ---------------------------------------------------------------------------------------------------
// Debug trace (AGENTS.md §5.4)
// ---------------------------------------------------------------------------------------------------

/** What a line of the player's program did (Step by step, 2026-12-23). */
export type TraceKind = "set" | "test" | "call" | "return" | "end" | "stop";

/** A variable a line changed; `was` is left out when the variable is new. Values as Java prints them (arrays `{7, 8, 9}`, at most 60 letters). */
export interface TraceChange {
  readonly n: string;
  readonly to: string;
  readonly was?: string;
}

/**
 * One executed line of a debug run (mode `debug`, engine Instrumenter and TraceRecorder). One step per executed line:
 * a `for` line gives its start (`set`), then one `test` step per question; the `x++` belongs to the next question's step and
 * shows `x` as changed. The state of all variables at a step is the sum of the `v` parts of the steps of the same call.
 */
export interface TraceStep {
  /** Index into the request's files. */
  readonly f: number;
  /** The player's own line, from 1. */
  readonly l: number;
  /** Depth of calls (0 = the first method). */
  readonly d: number;
  /** The method name. */
  readonly m: string;
  readonly k: TraceKind;
  /** The variables the line changed. */
  readonly v?: ReadonlyArray<TraceChange>;
  /** What the farm answered on this line: the call as written and its value. */
  readonly r?: ReadonlyArray<{ readonly q: string; readonly a: string }>;
  /** The question of an if, for or while: as written, with the values in it, and the answer. */
  readonly t?: { readonly q: string; readonly as: string; readonly a: boolean };
  /** The value a `return` gives back. */
  readonly g?: string;
  /** The variables that no longer exist at this step: a block ended and took them with it. */
  readonly x?: ReadonlyArray<string>;
  /** The plain error line of a `stop`. */
  readonly e?: string;
  /** Index of the last frame of `run.frames` that has happened after this step (-1 before the first). */
  readonly i: number;
}

/** The trace of a debug run: `more` is true when a limit cut it (20,000 steps, 10 s or 1.5 MB). */
export interface DebugTrace {
  readonly steps: ReadonlyArray<TraceStep>;
  readonly more: boolean;
}

// ---------------------------------------------------------------------------------------------------
// Limits (core/Limits.java) and wire constants
// ---------------------------------------------------------------------------------------------------

export const CONTRACT_VERSION = 2;
/** The whole engine request: at most 256 KB. The run API applies the same cap to the body it accepts. */
export const MAX_REQUEST_BYTES = 262_144;
export const MAX_FILES = 12;
/** All files' content together, in UTF-8 bytes. */
export const MAX_SOURCE_BYTES = 40_960;
/** The envelope text, its newline not counted. */
export const MAX_ENVELOPE_BYTES = 2_000_000;
export const MAX_DIAGNOSTICS = 50;
export const MAX_FRAMES = 5_000;
export const MAX_OBJECTIVE_ID_CHARS = 64;
export const MAX_WATCH_NAMES_DROPPED = 1_000;
/** run.call.returned is cut at this many characters before its "…" marker. */
export const MAX_CALL_RETURNED_CHARS = 1_000;
/** The most tiles run.wrongTiles lists (engine Limits.MAX_WRONG_TILES). */
export const MAX_WRONG_TILES = 24;
export const MIN_CASES = 10;
/** A step run (a drill) judges 3 mini-cases (engine Limits.STEP_CASES), so its verdict counts fewer than an objective's. */
export const STEP_CASES = 3;
export const MAX_CASES = 40;
export const MAX_SEED = Number.MAX_SAFE_INTEGER;
export const FILE_NAME_PATTERN = /^[A-Z]\w{0,40}\.java$/;
export const RUN_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
export const OBJECTIVE_ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** A step id as a drill request names it: concept code, a slash, the step's kind (engine Limits.STEP_RUN_ID_PATTERN). */
export const STEP_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}\/[a-z]+(-[0-9]+)?$/;
export const MAX_STEP_ID_CHARS = 128;
export const STRATEGY_FILE = "Strategy.java";
/** The stderr line the engine writes just before player code starts (EngineCommand.PLAYER_CODE_MARKER). */
export const PLAYER_CODE_MARKER = "farmbots-marker: player code starts";
/** The engine's exit codes: an envelope, an infra_error envelope, or out of heap with no envelope. */
export const ENGINE_EXIT = { ENVELOPE: 0, INFRA: 2, OUT_OF_MEMORY: 3 } as const;
/** Diagnostic codes of the infra_error responses: the request, the engine, the runner. */
export const INFRA_REQUEST = "infra-request";
export const INFRA_ENGINE = "infra-engine";
export const INFRA_RUNNER = "infra-runner";
/** The objective id that runs on the free plot: the only id besides the registered ones the run API accepts (M1 step 8). */
export const FREE_PLOT_ID = "free-plot";

/** The objectiveId of a farm run (mode `farm`); the reply echoes it. */
export const FARM_ID = "farm";

export const RUN_MODES: ReadonlyArray<RunMode> = ["run", "debug", "drill", "farm"];
export const WRAPPERS: ReadonlyArray<Wrapper> = ["strategy-body", "none"];
export const ENGINE_STATUSES: ReadonlyArray<EngineStatus> = [
  "ok",
  "gate_error",
  "compile_error",
  "runtime_error",
  "time_limit",
  "memory_limit",
  "objective_locked",
  "infra_error",
];
export const DRONE_ACTIONS: ReadonlyArray<DroneAction> = ["move", "plant", "harvest", "scan"];
export const CROP_NAMES: ReadonlyArray<CropName> = ["NONE", "WHEAT", "CORN", "PUMPKIN", "CARROT", "SUNFLOWER", "BERRY", "PETAL", "MELON", "CLOVER", "GOURD"];

const SUBMISSION_KEYS = ["v", "mode", "objectiveId", "wrapper", "files", "save"] as const;
const FILE_KEYS = ["name", "content"] as const;
const ENVELOPE_KEYS = ["v", "runId", "objectiveId", "status", "diagnostics", "run", "verdict", "meta"] as const;
/** Autocorrect's optional reply fields (Repairer.Result.json()). */
const REPAIR_KEYS = ["fixes", "repaired", "ask", "trace"] as const;
const TRACE_KINDS = ["set", "test", "call", "return", "end", "stop"] as const;
const MAX_TRACE_STEPS = 20_000;
const FIX_KEYS = ["file", "line", "col", "endCol", "from", "to"] as const;
const REPAIRED_KEYS = ["name", "content"] as const;
const ASK_KEYS = ["file", "line", "col", "endCol", "from", "options"] as const;
const MAX_FIXES = 3;
const RUN_KEYS = [
  "start",
  "frames",
  "frameCount",
  "framesTruncated",
  "ticks",
  "ops",
  "tickLimit",
  "stdout",
  "stdoutTruncated",
  "runtimeError",
  "watchNamesDropped",
  "call",
] as const;
const OPS_KEYS = ["compares", "swaps", "probes"] as const;
const CALL_KEYS = ["method", "args", "returned", "expected"] as const;
const WRONG_TILE_KEYS = ["x", "y", "crop"] as const;
const START_KEYS = ["width", "height", "x", "y", "d", "shelf", "ledger"] as const;
const FRAME_KEYS = ["t", "a", "x", "y", "d", "w"] as const;
const TILE_KEYS = ["crop", "plantedAt", "moisture"] as const;
const DIAGNOSTIC_KEYS = ["code", "file", "line", "col", "endLine", "endCol", "message"] as const;
const RUNTIME_ERROR_KEYS = ["type", "message", "file", "line"] as const;
const VERDICT_KEYS = ["passed", "checks", "seed", "codeHash", "ops", "cases"] as const;
const META_KEYS = ["engineHash", "elapsedMs", "frameBytes"] as const;
const HEX16 = /^[0-9a-f]{16}$/;
const TILE_KEY = /^(0|[1-9]\d*),(0|[1-9]\d*)$/;
const ECHO_CHARS = 40;

// ---------------------------------------------------------------------------------------------------
// Results and text helpers
// ---------------------------------------------------------------------------------------------------

/** A checked value, or why it was refused. */
export type Parsed<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly message: string };

const accept = <T>(value: T): Parsed<T> => ({ ok: true, value });
const refuse = <T>(message: string): Parsed<T> => ({ ok: false, message });

/** UTF-8 bytes of the text; a lone surrogate counts 3 bytes, as the replacement character it is written as. */
export function utf8Length(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (unit < 0x80) {
      bytes += 1;
    } else if (unit < 0x800) {
      bytes += 2;
    } else if (unit >= 0xd800 && unit <= 0xdbff && i + 1 < text.length && (text.charCodeAt(i + 1) & 0xfc00) === 0xdc00) {
      bytes += 4;
      i++;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/** True when the text holds a surrogate without its partner: it is not valid Unicode and would change in UTF-8. */
function hasLoneSurrogate(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      if (i + 1 < text.length && (text.charCodeAt(i + 1) & 0xfc00) === 0xdc00) {
        i++;
        continue;
      }
      return true;
    }
    if (unit >= 0xdc00 && unit <= 0xdfff) {
      return true;
    }
  }
  return false;
}

/** A value quoted for a message, cut to 40 characters, as the engine echoes request values. */
function echo(value: unknown): string {
  const text = typeof value === "string" ? value : String(value);
  return JSON.stringify(text.length > ECHO_CHARS ? `${text.slice(0, ECHO_CHARS - 1)}…` : text);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOwn(value: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

// ---------------------------------------------------------------------------------------------------
// The submission the server accepts, and the request it hands the engine
// ---------------------------------------------------------------------------------------------------

/**
 * Checks a /api/run body against the contract, with the engine's own rules (RunRequest.java), so a bad
 * request is refused before any engine starts: exactly the keys v, mode, objectiveId, wrapper, files, save; a
 * client `runId` is refused, because the server mints it; 1 to 12 files named `^[A-Z]\w{0,40}\.java$`, each
 * name once, all content together at most 40,960 UTF-8 bytes and valid Unicode; `strategy-body` carries
 * exactly one file, `Strategy.java`; save is an object or null. Returns a fresh value with only those keys.
 */
export function parseRunSubmission(body: unknown): Parsed<RunSubmissionV2> {
  if (!isRecord(body)) {
    return refuse("the request body must be a JSON object");
  }
  if (hasOwn(body, "runId")) {
    return refuse("the request must not carry a runId: the server mints one for every run");
  }
  for (const key of Object.keys(body)) {
    if (!(SUBMISSION_KEYS as ReadonlyArray<string>).includes(key)) {
      return refuse(`unknown key ${echo(key)} in the request`);
    }
  }
  for (const key of SUBMISSION_KEYS) {
    if (!hasOwn(body, key)) {
      return refuse(`missing key "${key}" in the request`);
    }
  }
  if (body.v !== CONTRACT_VERSION) {
    return refuse("v must be the integer 2");
  }
  const mode = body.mode;
  if (typeof mode !== "string" || !(RUN_MODES as ReadonlyArray<string>).includes(mode)) {
    return refuse(`mode must be "run", "debug", "drill" or "farm", not ${echo(mode)}`);
  }
  const objectiveId = body.objectiveId;
  if (mode === "farm") {
    if (objectiveId !== FARM_ID) {
      return refuse(`a farm request's objectiveId must be "${FARM_ID}"`);
    }
  } else if (mode === "drill") {
    if (typeof objectiveId !== "string" || objectiveId.length > MAX_STEP_ID_CHARS || !STEP_ID_PATTERN.test(objectiveId)) {
      return refuse(`a drill's objectiveId must be a step id such as B2.3.1/tweak, at most ${MAX_STEP_ID_CHARS} characters`);
    }
  } else if (typeof objectiveId !== "string" || objectiveId.length > MAX_OBJECTIVE_ID_CHARS || !OBJECTIVE_ID_PATTERN.test(objectiveId)) {
    return refuse(`objectiveId must be lowercase words joined by hyphens, at most ${MAX_OBJECTIVE_ID_CHARS} characters`);
  }
  const wrapper = body.wrapper;
  if (typeof wrapper !== "string" || !(WRAPPERS as ReadonlyArray<string>).includes(wrapper)) {
    return refuse(`wrapper must be "strategy-body" or "none", not ${echo(wrapper)}`);
  }
  const files = parseFiles(body.files, wrapper as Wrapper);
  if (!files.ok) {
    return refuse(files.message);
  }
  const save = body.save;
  if (save !== null && !isRecord(save)) {
    return refuse("save must be an object or null");
  }
  if (mode === "farm" && save === null) {
    return refuse("a farm request carries save: the farm and the unlocks");
  }
  if (mode === "debug" && objectiveId === FARM_ID && save === null) {
    return refuse("a debug request on the farm carries save: the farm and the unlocks of the run it looks back at");
  }
  if (mode === "drill" && save !== null) {
    return refuse("a drill carries save: null (a step run never reads the save)");
  }
  return accept({ v: CONTRACT_VERSION, mode: mode as RunMode, objectiveId, wrapper: wrapper as Wrapper, files: files.value, save });
}

function parseFiles(value: unknown, wrapper: Wrapper): Parsed<ReadonlyArray<SourceFileV2>> {
  if (!Array.isArray(value)) {
    return refuse("files must be an array");
  }
  if (value.length < 1 || value.length > MAX_FILES) {
    return refuse(`files must hold 1 to ${MAX_FILES} files, not ${value.length}`);
  }
  const names = new Set<string>();
  const files: SourceFileV2[] = [];
  let sourceBytes = 0;
  for (let index = 0; index < value.length; index++) {
    const entry: unknown = value[index];
    const where = `files[${index}]`;
    if (!isRecord(entry)) {
      return refuse(`${where} must be an object`);
    }
    for (const key of Object.keys(entry)) {
      if (!(FILE_KEYS as ReadonlyArray<string>).includes(key)) {
        return refuse(`unknown key ${echo(key)} in ${where}`);
      }
    }
    const { name, content } = entry;
    if (typeof name !== "string" || !FILE_NAME_PATTERN.test(name)) {
      return refuse(`${where}.name must match ${FILE_NAME_PATTERN.source}, not ${echo(name)}`);
    }
    if (names.has(name)) {
      return refuse(`two files are named ${name}`);
    }
    names.add(name);
    if (typeof content !== "string") {
      return refuse(`${where}.content must be a string`);
    }
    if (hasLoneSurrogate(content)) {
      return refuse(`${where}.content is not valid Unicode text`);
    }
    sourceBytes += utf8Length(content);
    files.push({ name, content });
  }
  if (sourceBytes > MAX_SOURCE_BYTES) {
    return refuse(`the files hold ${sourceBytes} bytes of source in total, over the ${MAX_SOURCE_BYTES}-byte limit`);
  }
  if (wrapper === "strategy-body" && (files.length !== 1 || files[0].name !== STRATEGY_FILE)) {
    return refuse(`a strategy-body request carries exactly one file, ${STRATEGY_FILE}`);
  }
  return accept(files);
}

/** The engine request for a checked submission and the runId the server minted, keys in the engine's order. */
export function toRunRequest(submission: RunSubmissionV2, runId: string): RunRequestV2 {
  if (!RUN_ID_PATTERN.test(runId)) {
    throw new Error(`runId must match ${RUN_ID_PATTERN.source}`);
  }
  return {
    v: CONTRACT_VERSION,
    runId,
    mode: submission.mode,
    objectiveId: submission.objectiveId,
    wrapper: submission.wrapper,
    files: submission.files.map((file) => ({ name: file.name, content: file.content })),
    save: submission.save,
  };
}

/** UTF-8 bytes of the request as a runner writes it: at most {@link MAX_REQUEST_BYTES} for the engine to read it. */
export function requestBytes(request: RunRequestV2): number {
  return utf8Length(JSON.stringify(request));
}

const BASE64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const RUN_ID_BYTES = 18;

/**
 * A new runId for one run, server side only: 18 bytes from the platform's cryptographic random source
 * (crypto.getRandomValues), as 24 base64url characters. The hidden-test seed derives from it, so a player
 * cannot choose or replay a seed.
 */
export function mintRunId(): string {
  const bytes = new Uint8Array(RUN_ID_BYTES);
  globalThis.crypto.getRandomValues(bytes);
  let id = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const triple = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    id += BASE64URL[(triple >> 18) & 63] + BASE64URL[(triple >> 12) & 63] + BASE64URL[(triple >> 6) & 63] + BASE64URL[triple & 63];
  }
  return id;
}

// ---------------------------------------------------------------------------------------------------
// The envelope the server accepts from an engine
// ---------------------------------------------------------------------------------------------------

class ShapeError extends Error {}

function shape(path: string, problem: string): never {
  throw new ShapeError(`${path} ${problem}`);
}

function record(value: unknown, path: string, required: ReadonlyArray<string>, optional: ReadonlyArray<string> = []): Record<string, unknown> {
  if (!isRecord(value)) {
    shape(path, "is not an object");
  }
  for (const key of Object.keys(value)) {
    if (!required.includes(key) && !optional.includes(key)) {
      shape(path, `has an unknown key ${echo(key)}`);
    }
  }
  for (const key of required) {
    if (!hasOwn(value, key)) {
      shape(path, `lacks the key "${key}"`);
    }
  }
  return value;
}

function integer(value: unknown, path: string, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    shape(path, `is not an integer from ${min} to ${max}`);
  }
  return value;
}

function string(value: unknown, path: string): string {
  if (typeof value !== "string") {
    shape(path, "is not a string");
  }
  return value;
}

function stringOrNull(value: unknown, path: string): string | null {
  return value === null ? null : string(value, path);
}

function boolean(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") {
    shape(path, "is not a boolean");
  }
  return value;
}

function array(value: unknown, path: string, max = Number.MAX_SAFE_INTEGER): ReadonlyArray<unknown> {
  if (!Array.isArray(value)) {
    shape(path, "is not an array");
  }
  if (value.length > max) {
    shape(path, `holds more than ${max} entries`);
  }
  return value;
}

function oneOf<T extends string>(value: unknown, path: string, options: ReadonlyArray<T>): T {
  if (typeof value !== "string" || !(options as ReadonlyArray<string>).includes(value)) {
    shape(path, `is not one of ${options.join(", ")}`);
  }
  return value as T;
}

function integers(value: unknown, path: string, min = Number.MIN_SAFE_INTEGER): ReadonlyArray<number> | null {
  if (value === null) {
    return null;
  }
  return array(value, path).map((entry, index) => integer(entry, `${path}[${index}]`, min));
}

function checkDiagnostic(value: unknown, path: string): void {
  const d = record(value, path, DIAGNOSTIC_KEYS, ["feature", "unlockedBy"]);
  string(d.code, `${path}.code`);
  stringOrNull(d.file, `${path}.file`);
  for (const key of ["line", "col", "endLine", "endCol"]) {
    integer(d[key], `${path}.${key}`);
  }
  string(d.message, `${path}.message`);
  if (hasOwn(d, "feature")) {
    string(d.feature, `${path}.feature`);
  }
  if (hasOwn(d, "unlockedBy")) {
    string(d.unlockedBy, `${path}.unlockedBy`);
  }
}

function checkTile(value: unknown, path: string): void {
  const tile = record(value, path, TILE_KEYS);
  const crop = oneOf(tile.crop, `${path}.crop`, CROP_NAMES);
  const plantedAt = integer(tile.plantedAt, `${path}.plantedAt`, Number.MIN_SAFE_INTEGER);
  integer(tile.moisture, `${path}.moisture`);
  if (crop === "NONE" && plantedAt !== -1) {
    shape(path, "is empty but has a planting tick");
  }
}

function checkTiles(value: unknown, path: string, start: StartFrame): void {
  if (!isRecord(value)) {
    shape(path, "is not an object");
  }
  for (const [key, tile] of Object.entries(value)) {
    const match = TILE_KEY.exec(key);
    if (!match || Number(match[1]) >= start.width || Number(match[2]) >= start.height) {
      shape(path, `has a tile key ${echo(key)} off the ${start.width} x ${start.height} field`);
    }
    checkTile(tile, `${path}["${key}"]`);
  }
}

function checkStart(value: unknown, path: string): StartFrame {
  const start = record(value, path, START_KEYS);
  const width = integer(start.width, `${path}.width`, 1);
  const height = integer(start.height, `${path}.height`, 1);
  const x = integer(start.x, `${path}.x`, 0, width - 1);
  const y = integer(start.y, `${path}.y`, 0, height - 1);
  const shelf = integers(start.shelf, `${path}.shelf`);
  const ledger = integers(start.ledger, `${path}.ledger`);
  const frame: StartFrame = { width, height, x, y, d: {}, shelf, ledger };
  checkTiles(start.d, `${path}.d`, frame);
  for (const [, tile] of Object.entries(start.d as Record<string, unknown>)) {
    const state = tile as TileState;
    if (state.crop === "NONE" && state.plantedAt === -1 && state.moisture === 0) {
      shape(`${path}.d`, "lists an empty tile");
    }
  }
  return frame;
}

function checkWatches(value: unknown, path: string): void {
  if (!isRecord(value)) {
    shape(path, "is not an object");
  }
  for (const [name, watched] of Object.entries(value)) {
    if (watched !== null && typeof watched !== "number" && typeof watched !== "boolean" && typeof watched !== "string") {
      shape(path, `has a watched value ${echo(name)} that is not a number, boolean, string or null`);
    }
  }
}

function sameItems(a: ReadonlyArray<number>, b: ReadonlyArray<number>): boolean {
  if (a.length !== b.length) {
    return false;
  }
  const left = [...a].sort((p, q) => p - q);
  const right = [...b].sort((p, q) => p - q);
  return left.every((item, index) => item === right[index]);
}

function checkFrames(value: unknown, path: string, start: StartFrame, ticks: number, farmRun = false): void {
  const frames = array(value, path, MAX_FRAMES);
  let previous = 0;
  frames.forEach((entry, index) => {
    const where = `${path}[${index}]`;
    if (!isRecord(entry)) {
      shape(where, "is not an object");
    }
    const action = oneOf(entry.a, `${where}.a`, ["move", "plant", "harvest", "scan", "water", "rest", "load", "pack", "shuffle", "compare", "swap", "probe", "end"] as const);
    const extra = action === "compare" || action === "swap" ? ["i", "j"] : action === "probe" ? ["i"] : action === "end" ? ["shelf"] : [];
    const frame = record(entry, where, [...FRAME_KEYS, ...extra], ["who"]);
    // On the player's own farm the frame clock is the farm clock, which keeps counting from run to run: it may pass this run's ticks.
    const t = integer(frame.t, `${where}.t`, previous, farmRun ? Number.MAX_SAFE_INTEGER : ticks);
    if (hasOwn(frame, "who")) {
      integer(frame.who, `${where}.who`, 1, 8);
    }
    previous = t;
    integer(frame.x, `${where}.x`, 0, start.width - 1);
    integer(frame.y, `${where}.y`, 0, start.height - 1);
    checkTiles(frame.d, `${where}.d`, start);
    checkWatches(frame.w, `${where}.w`);
    const last = index === frames.length - 1;
    if ((action === "end") !== last) {
      shape(where, action === "end" ? "is an end frame before the last frame" : "is the last frame but not the end frame");
    }
    if (action === "compare" || action === "swap") {
      if (start.shelf === null) {
        shape(where, "is a shelf frame on a field without a shelf");
      }
      integer(frame.i, `${where}.i`, 0, start.shelf.length - 1);
      integer(frame.j, `${where}.j`, 0, start.shelf.length - 1);
    } else if (action === "probe") {
      if (start.ledger === null) {
        shape(where, "is a ledger frame on a field without a ledger");
      }
      integer(frame.i, `${where}.i`, 0, start.ledger.length - 1);
    } else if (action === "end") {
      const shelf = integers(frame.shelf, `${where}.shelf`);
      if ((shelf === null) !== (start.shelf === null) || (shelf !== null && start.shelf !== null && !sameItems(shelf, start.shelf))) {
        shape(`${where}.shelf`, "is not the start shelf's items in some order");
      }
    }
    if ((action === "compare" || action === "swap" || action === "probe") && Object.keys(frame.d as Record<string, unknown>).length > 0) {
      shape(`${where}.d`, "changes a tile on a shelf or ledger frame");
    }
  });
}

function checkRuntimeError(value: unknown, path: string): RuntimeError | null {
  if (value === null) {
    return null;
  }
  const error = record(value, path, RUNTIME_ERROR_KEYS);
  string(error.type, `${path}.type`);
  string(error.message, `${path}.message`);
  const file = stringOrNull(error.file, `${path}.file`);
  const line = error.line === null ? null : integer(error.line, `${path}.line`, 1);
  if ((file === null) !== (line === null)) {
    shape(path, "has a file without a line or a line without a file");
  }
  return error as unknown as RuntimeError;
}

function checkRunPart(value: unknown, path: string, farmRun = false): RunPart {
  const part = record(value, path, RUN_KEYS, ["wrongTiles", "farm"]);
  const start = checkStart(part.start, `${path}.start`);
  const tickLimit = integer(part.tickLimit, `${path}.tickLimit`, 1);
  const ticks = integer(part.ticks, `${path}.ticks`, 0, tickLimit);
  checkOps(part.ops, `${path}.ops`);
  checkFrames(part.frames, `${path}.frames`, start, ticks, farmRun);
  const stored = (part.frames as ReadonlyArray<unknown>).length;
  const frameCount = integer(part.frameCount, `${path}.frameCount`, stored);
  if (boolean(part.framesTruncated, `${path}.framesTruncated`) !== stored < frameCount) {
    shape(`${path}.framesTruncated`, "disagrees with frames and frameCount");
  }
  string(part.stdout, `${path}.stdout`);
  boolean(part.stdoutTruncated, `${path}.stdoutTruncated`);
  checkRuntimeError(part.runtimeError, `${path}.runtimeError`);
  integer(part.watchNamesDropped, `${path}.watchNamesDropped`, 0, MAX_WATCH_NAMES_DROPPED);
  checkVisibleCall(part.call, `${path}.call`);
  checkWrongTiles(part.wrongTiles, `${path}.wrongTiles`, start);
  if (hasOwn(part, "farm")) {
    checkFarm(part.farm, `${path}.farm`);
  }
  return part as unknown as RunPart;
}

const FARM_PART_KEYS = ["field", "harvests", "packs", "deals"] as const;
const FARM_DEAL_KEYS = ["t", "what", "count"] as const;
const FARM_FIELD_KEYS = ["tick", "width", "height", "tiles"] as const;
const FARM_TILE_KEYS = ["crop", "plantedAt", "growth", "number", "moisture"] as const;
const FARM_HARVEST_KEYS = ["t", "x", "y", "crop", "bonus", "plus"] as const;
const FARM_PACK_KEYS = ["t", "crops", "packs"] as const;
const FARM_BONUSES = ["checkerboard", "row", "strip", "unpaid", "group"] as const;
const FARM_MAX_EVENTS = 1_000;

function checkFarm(value: unknown, path: string): void {
  const farm = record(value, path, FARM_PART_KEYS);
  const field = record(farm.field, `${path}.field`, FARM_FIELD_KEYS);
  integer(field.tick, `${path}.field.tick`);
  const width = integer(field.width, `${path}.field.width`, 1);
  const height = integer(field.height, `${path}.field.height`, 1);
  const tiles = array(field.tiles, `${path}.field.tiles`);
  if (tiles.length !== width * height) {
    shape(`${path}.field.tiles`, "is not width x height tiles");
  }
  tiles.forEach((entry, index) => {
    const where = `${path}.field.tiles[${index}]`;
    const tile = record(entry, where, FARM_TILE_KEYS);
    if (tile.crop !== null) {
      const crop = oneOf(tile.crop, `${where}.crop`, CROP_NAMES);
      if (crop === "NONE") {
        shape(`${where}.crop`, "is NONE: an empty tile has crop null");
      }
    }
    integer(tile.plantedAt, `${where}.plantedAt`, Number.MIN_SAFE_INTEGER);
    integer(tile.growth, `${where}.growth`);
    integer(tile.number, `${where}.number`, 0, 9);
    integer(tile.moisture, `${where}.moisture`, 0, 100);
  });
  array(farm.harvests, `${path}.harvests`, FARM_MAX_EVENTS).forEach((entry, index) => {
    const where = `${path}.harvests[${index}]`;
    const harvest = record(entry, where, FARM_HARVEST_KEYS);
    integer(harvest.t, `${where}.t`);
    integer(harvest.x, `${where}.x`, 0, width - 1);
    integer(harvest.y, `${where}.y`, 0, height - 1);
    if (oneOf(harvest.crop, `${where}.crop`, CROP_NAMES) === "NONE") {
      shape(`${where}.crop`, "is NONE");
    }
    if (harvest.bonus !== null) {
      oneOf(harvest.bonus, `${where}.bonus`, FARM_BONUSES);
    }
    integer(harvest.plus, `${where}.plus`, 0, 4);
  });
  array(farm.deals, `${path}.deals`, FARM_MAX_EVENTS).forEach((entry, index) => {
    const where = `${path}.deals[${index}]`;
    const deal = record(entry, where, FARM_DEAL_KEYS);
    integer(deal.t, `${where}.t`);
    oneOf(deal.what, `${where}.what`, ["silo", "board", "stacker"] as const);
    integer(deal.count, `${where}.count`);
  });
  array(farm.packs, `${path}.packs`, FARM_MAX_EVENTS).forEach((entry, index) => {
    const where = `${path}.packs[${index}]`;
    const pack = record(entry, where, FARM_PACK_KEYS);
    integer(pack.t, `${where}.t`);
    integer(pack.crops, `${where}.crops`);
    integer(pack.packs, `${where}.packs`);
  });
}

function checkOps(value: unknown, path: string): void {
  const ops = record(value, path, OPS_KEYS);
  for (const key of OPS_KEYS) {
    integer(ops[key], `${path}.${key}`);
  }
}

/** run.wrongTiles: absent or null, else 1 to 24 distinct tiles inside the field, in reading order, each with a crop name. */
function checkWrongTiles(value: unknown, path: string, start: StartFrame): void {
  if (value === undefined || value === null) {
    return;
  }
  const tiles = array(value, path);
  if (tiles.length < 1 || tiles.length > MAX_WRONG_TILES) {
    shape(path, `holds ${tiles.length} tiles, not 1 to ${MAX_WRONG_TILES}`);
  }
  let before = -1;
  tiles.forEach((entry, index) => {
    const where = `${path}[${index}]`;
    const tile = record(entry, where, WRONG_TILE_KEYS);
    const y = integer(tile.y, `${where}.y`, 0, start.height - 1);
    const x = integer(tile.x, `${where}.x`, 0, start.width - 1);
    oneOf(tile.crop, `${where}.crop`, CROP_NAMES);
    const position = y * start.width + x;
    if (position <= before) {
      shape(where, "is not after the tile before it in reading order");
    }
    before = position;
  });
}

function checkVisibleCall(value: unknown, path: string): void {
  if (value === null) {
    return;
  }
  const call = record(value, path, CALL_KEYS);
  string(call.method, `${path}.method`);
  array(call.args, `${path}.args`).forEach((entry, index) => string(entry, `${path}.args[${index}]`));
  for (const key of ["returned", "expected"] as const) {
    const literal = stringOrNull(call[key], `${path}.${key}`);
    if (literal !== null && literal.length > MAX_CALL_RETURNED_CHARS + 1) {
      shape(`${path}.${key}`, `is longer than ${MAX_CALL_RETURNED_CHARS} characters and its marker`);
    }
  }
}

function checkVerdict(value: unknown, path: string, minCases: number): Verdict {
  const verdict = record(value, path, VERDICT_KEYS);
  const passed = boolean(verdict.passed, `${path}.passed`);
  const checks = array(verdict.checks, `${path}.checks`);
  if (checks.length === 0) {
    shape(`${path}.checks`, "is empty");
  }
  let allPassed = true;
  checks.forEach((entry, index) => {
    const where = `${path}.checks[${index}]`;
    const check = record(entry, where, ["id", "passed", "message"]);
    const id = string(check.id, `${where}.id`);
    if (index === 0 && id !== "completes") {
      shape(where, "is not the completes check");
    }
    if (boolean(check.passed, `${where}.passed`)) {
      if (check.message !== null) {
        shape(`${where}.message`, "is not null on a passed check");
      }
    } else {
      allPassed = false;
      string(check.message, `${where}.message`);
    }
  });
  if (passed !== allPassed) {
    shape(`${path}.passed`, "disagrees with its checks");
  }
  integer(verdict.seed, `${path}.seed`, 0, MAX_SEED);
  if (typeof verdict.codeHash !== "string" || !HEX16.test(verdict.codeHash)) {
    shape(`${path}.codeHash`, "is not 16 lowercase hex characters");
  }
  checkOps(verdict.ops, `${path}.ops`);
  const cases = record(verdict.cases, `${path}.cases`, ["passed", "total"]);
  const total = integer(cases.total, `${path}.cases.total`, minCases, MAX_CASES);
  const casesPassed = integer(cases.passed, `${path}.cases.passed`, 0, total);
  if (passed && casesPassed !== total) {
    shape(`${path}.cases`, "counts a failed case in a passed verdict");
  }
  return verdict as unknown as Verdict;
}

/** Autocorrect's fields: fixes with repaired (1 to 3, each file once), or an ask alone with 2 different words; none otherwise. */
function checkRepair(envelope: Record<string, unknown>, status: string): void {
  const hasFixes = hasOwn(envelope, "fixes");
  const hasRepaired = hasOwn(envelope, "repaired");
  const hasAsk = hasOwn(envelope, "ask");
  if (hasFixes !== hasRepaired) {
    shape(hasFixes ? "repaired" : "fixes", "is missing: fixes and repaired come together");
  }
  if (hasFixes && hasAsk) {
    shape("ask", "comes with fixes");
  }
  if (hasFixes) {
    const fixes = array(envelope.fixes, "fixes", MAX_FIXES);
    if (fixes.length === 0) {
      shape("fixes", "is empty");
    }
    fixes.forEach((entry, index) => {
      const where = `fixes[${index}]`;
      const fix = record(entry, where, FIX_KEYS);
      string(fix.file, `${where}.file`);
      integer(fix.line, `${where}.line`, 1);
      const col = integer(fix.col, `${where}.col`, 1);
      if (integer(fix.endCol, `${where}.endCol`, 1) <= col) {
        shape(`${where}.endCol`, "is not after col");
      }
      string(fix.from, `${where}.from`);
      if (string(fix.to, `${where}.to`) === "") {
        shape(`${where}.to`, "is empty");
      }
    });
    const files = array(envelope.repaired, "repaired", MAX_FILES);
    if (files.length === 0) {
      shape("repaired", "is empty");
    }
    const names = new Set<string>();
    files.forEach((entry, index) => {
      const where = `repaired[${index}]`;
      const file = record(entry, where, REPAIRED_KEYS);
      if (names.has(string(file.name, `${where}.name`))) {
        shape(`${where}.name`, "repeats a file");
      }
      names.add(file.name as string);
      string(file.content, `${where}.content`);
    });
  }
  if (hasAsk) {
    if (status !== "compile_error") {
      shape("ask", `comes with ${status}, not compile_error`);
    }
    const ask = record(envelope.ask, "ask", ASK_KEYS);
    string(ask.file, "ask.file");
    integer(ask.line, "ask.line", 1);
    const col = integer(ask.col, "ask.col", 1);
    if (integer(ask.endCol, "ask.endCol", 1) <= col) {
      shape("ask.endCol", "is not after col");
    }
    string(ask.from, "ask.from");
    const options = array(ask.options, "ask.options", 2);
    if (options.length !== 2 || string(options[0], "ask.options[0]") === string(options[1], "ask.options[1]")) {
      shape("ask.options", "is not 2 different words");
    }
  }
}

/** The step debugger's trace: at most 20,000 steps, each with its fixed keys. */
function checkTrace(envelope: Record<string, unknown>): void {
  if (!hasOwn(envelope, "trace")) {
    return;
  }
  const trace = record(envelope.trace, "trace", ["steps", "more"]);
  boolean(trace.more, "trace.more");
  const steps = array(trace.steps, "trace.steps", MAX_TRACE_STEPS);
  steps.forEach((entry, index) => {
    const where = `trace.steps[${index}]`;
    const step = record(entry, where, ["f", "l", "d", "m", "k", "i"], ["v", "r", "t", "g", "e", "x"]);
    integer(step.f, `${where}.f`);
    integer(step.l, `${where}.l`, 1);
    integer(step.d, `${where}.d`);
    string(step.m, `${where}.m`);
    oneOf(step.k, `${where}.k`, TRACE_KINDS);
    integer(step.i, `${where}.i`, -1);
    if (hasOwn(step, "v")) {
      array(step.v, `${where}.v`).forEach((change, at) => {
        const c = record(change, `${where}.v[${at}]`, ["n", "to"], ["was"]);
        string(c.n, `${where}.v[${at}].n`);
        string(c.to, `${where}.v[${at}].to`);
        if (hasOwn(c, "was")) {
          string(c.was, `${where}.v[${at}].was`);
        }
      });
    }
    if (hasOwn(step, "r")) {
      array(step.r, `${where}.r`).forEach((answer, at) => {
        const x = record(answer, `${where}.r[${at}]`, ["q", "a"]);
        string(x.q, `${where}.r[${at}].q`);
        string(x.a, `${where}.r[${at}].a`);
      });
    }
    if (hasOwn(step, "t")) {
      const t = record(step.t, `${where}.t`, ["q", "as", "a"]);
      string(t.q, `${where}.t.q`);
      string(t.as, `${where}.t.as`);
      boolean(t.a, `${where}.t.a`);
    }
    if (hasOwn(step, "g")) {
      string(step.g, `${where}.g`);
    }
    if (hasOwn(step, "x")) {
      array(step.x, `${where}.x`).forEach((name, at) => string(name, `${where}.x[${at}]`));
    }
    if (hasOwn(step, "e")) {
      string(step.e, `${where}.e`);
    }
  });
}

function checkEnvelope(value: unknown, request: RunRequestV2): RunResponseV2 {
  const envelope = record(value, "the envelope", ENVELOPE_KEYS, REPAIR_KEYS);
  if (envelope.v !== CONTRACT_VERSION) {
    shape("v", "is not 2");
  }
  const runId = stringOrNull(envelope.runId, "runId");
  const objectiveId = stringOrNull(envelope.objectiveId, "objectiveId");
  const status = oneOf(envelope.status, "status", ENGINE_STATUSES);
  checkRepair(envelope, status);
  checkTrace(envelope);
  const diagnostics = array(envelope.diagnostics, "diagnostics", MAX_DIAGNOSTICS);
  diagnostics.forEach((entry, index) => checkDiagnostic(entry, `diagnostics[${index}]`));
  // The frames of a farm run, and of its look back, carry the farm's own clock, which runs on from run to run.
  const onFarm = request.mode === "farm" || (request.mode === "debug" && request.objectiveId === FARM_ID);
  const run = envelope.run === null ? null : checkRunPart(envelope.run, "run", onFarm);
  if (request.mode === "debug" && run !== null && hasOwn(run as unknown as Record<string, unknown>, "farm")) {
    shape("run.farm", "is present in a debug reply: a look back never carries the field and the harvests the browser saves and pays from");
  }
  const verdict = envelope.verdict === null ? null : checkVerdict(envelope.verdict, "verdict", request.mode === "drill" ? STEP_CASES : MIN_CASES);
  const meta = record(envelope.meta, "meta", META_KEYS);
  if (typeof meta.engineHash !== "string" || !HEX16.test(meta.engineHash)) {
    shape("meta.engineHash", "is not 16 lowercase hex characters");
  }
  integer(meta.elapsedMs, "meta.elapsedMs");
  const frameBytes = integer(meta.frameBytes, "meta.frameBytes");
  if (run === null && frameBytes !== 0) {
    shape("meta.frameBytes", "is not 0 without a run");
  }
  const idsNull = runId === null && objectiveId === null;
  if (status === "infra_error") {
    if (!idsNull) {
      shape("status", "is infra_error but the envelope echoes the request");
    }
    if (run !== null || verdict !== null || diagnostics.length !== 1) {
      shape("status", "is infra_error with a run, a verdict or other than one diagnostic");
    }
    const code = (diagnostics[0] as Diagnostic).code;
    if (code !== INFRA_REQUEST && code !== INFRA_ENGINE) {
      shape("diagnostics[0].code", "is not an engine infra code");
    }
  } else if (!(idsNull && status === "time_limit") && (runId !== request.runId || objectiveId !== request.objectiveId)) {
    shape("runId", "or objectiveId is not the request's");
  }
  const drill = request.mode === "drill";
  const notStarted = diagnostics.length === 1 && (diagnostics[0] as Diagnostic).code === "time-limit";
  switch (status) {
    case "ok":
    case "runtime_error":
      if (diagnostics.length > 0) {
        shape("status", `is ${status} with diagnostics`);
      }
      // A step drill carries the case 0 replay like a run does; its runtime_error comes with run.runtimeError.
      if (run === null) {
        shape("status", `is ${status} without a run`);
      }
      if ((run.runtimeError !== null) !== (status === "runtime_error")) {
        shape("run.runtimeError", `does not match status ${status}`);
      }
      if (drill && verdict === null) {
        shape("status", `is ${status} in a drill envelope without a verdict`);
      }
      break;
    case "gate_error":
    case "compile_error":
      if (run !== null || verdict !== null || diagnostics.length === 0) {
        shape("status", `is ${status} with a run, a verdict or no diagnostic`);
      }
      break;
    case "time_limit":
      if (run === null && !notStarted && !(drill && verdict !== null)) {
        shape("status", "is time_limit with neither a run, a drill verdict nor one time-limit diagnostic");
      }
      if (run !== null && run.runtimeError !== null) {
        shape("run.runtimeError", "is set on a time_limit");
      }
      break;
    case "memory_limit":
      // Only a JVM without -XX:+ExitOnOutOfMemoryError writes it (the engine's own tests); production exits 3.
      break;
    case "objective_locked":
      shape("status", "is objective_locked, which only the run API answers");
      break;
    case "infra_error":
      break;
  }
  return envelope as unknown as RunResponseV2;
}

/**
 * Checks what an engine wrote to fd 1 against the request it ran: one line of JSON plus a newline, at most
 * 2,000,000 bytes (the newline not counted), in the envelope's exact shape, consistent with its status, and
 * echoing the request's runId and objectiveId (null for infra_error, and for a time_limit written before the
 * request was read). Anything else is refused, and the runner answers infra_error.
 */
export function parseEnvelope(stdout: string, request: RunRequestV2): Parsed<RunResponseV2> {
  if (!stdout.endsWith("\n")) {
    return refuse(stdout.length === 0 ? "the engine wrote no envelope" : "the envelope does not end with a newline");
  }
  const text = stdout.slice(0, -1);
  if (text.includes("\n")) {
    return refuse("the engine wrote more than one line");
  }
  const bytes = utf8Length(text);
  if (bytes > MAX_ENVELOPE_BYTES) {
    return refuse(`the envelope is ${bytes} bytes, over the 2,000,000-byte limit`);
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return refuse("the envelope is not valid JSON");
  }
  try {
    return accept(checkEnvelope(value, request));
  } catch (error) {
    if (error instanceof ShapeError) {
      return refuse(`the envelope's ${error.message}`);
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------------------------------
// The runner contract: engine exits, responses the runner builds, the pass rule
// ---------------------------------------------------------------------------------------------------

/** Where a run goes: the developer's own JVM, Vercel Sandbox (M1 step 7) or a test double. */
export type RunnerKind = "local" | "sandbox" | "mock";

/** Per-run options a runner honours. */
export interface RunOptions {
  /** Cancels the run: the runner stops the engine and answers infra_error. */
  readonly signal?: AbortSignal;
  /**
   * Hands work that must not delay the reply to the host, which runs it after the response is sent (the run
   * API passes Next's `after`). SandboxRunner defers stopping its sandbox here; without it the runner awaits
   * the stop before it returns. The task never throws: a failure is reported in one line and changes nothing.
   * LocalRunner has nothing to defer and ignores it.
   */
  readonly defer?: (task: () => Promise<void>) => void;
}

/**
 * Runs one engine request and answers one response. A runner never throws for a run's outcome: an engine,
 * transport or configuration failure becomes an infra_error response.
 */
export interface Runner {
  readonly kind: RunnerKind;
  run(request: RunRequestV2, options?: RunOptions): Promise<RunResponseV2>;
}

/** How the engine's JVM ended, as a runner saw it. stderr text is not part of it: no status comes from stderr. */
export interface EngineExit {
  /** The exit code; null when a signal ended the JVM. */
  readonly code: number | null;
  /** The signal that ended the JVM (the runner's own kill included), or null. */
  readonly signal: string | null;
  /** Everything the JVM wrote to fd 1. */
  readonly stdout: string;
  /** Whether the JVM wrote the marker line ({@link PLAYER_CODE_MARKER}) to stderr: player code had started. */
  readonly markerSeen: boolean;
}

/** What a runner knows about the run besides the exit. */
export interface EngineRunContext {
  readonly request: RunRequestV2;
  /** The engine build that ran (build/farmbots/engine-hash.json), for the responses the runner builds. */
  readonly engineHash: string;
  /** Milliseconds from spawn to exit, as the runner measured them. */
  readonly elapsedMs: number;
}

/** The 3 statuses the run API and the runners build without an engine (objective_locked, runner_busy, quota_exhausted). */
export type RunApiStatus = "objective_locked" | "runner_busy" | "quota_exhausted";

/** The diagnostic code of each {@link RunApiStatus} response. Stable. */
export const RUN_API_CODE: Readonly<Record<RunApiStatus, string>> = {
  objective_locked: "objective-locked",
  runner_busy: "runner-busy",
  quota_exhausted: "quota-exhausted",
};

/**
 * The HTTP status that carries each {@link RunApiStatus} response, as a pair: the run API answers exactly this,
 * and {@link parseRunReply} accepts the status with exactly this HTTP status (a mismatch is a bug and is
 * refused, so it shows). Stable.
 */
export const RUN_API_HTTP_STATUS: Readonly<Record<RunApiStatus, number>> = {
  objective_locked: 409,
  runner_busy: 429,
  quota_exhausted: 429,
};

/** The message of a runner_busy response when no one has a more specific one. Also what the RunController says for a bare HTTP 429. */
export const RUNNER_BUSY_MESSAGE = "Too many runs in a short time. Wait a moment and run again.";
/** The message of a quota_exhausted response. */
export const QUOTA_EXHAUSTED_MESSAGE = "Runs are paused until the next monthly cycle. Try again later.";

/**
 * An objective_locked, runner_busy or quota_exhausted response, the one builder the run API, the runners and
 * the RunController share (M1 step 8). Stable shape: `runId` null; `objectiveId` the submission's, echoed;
 * `run` and `verdict` null; exactly one diagnostic with {@link RUN_API_CODE}'s code and no place; `meta`
 * with `engineHash` "" (no engine ran), the caller's elapsedMs and `frameBytes` 0.
 */
export function runApiResponse(status: RunApiStatus, objectiveId: string, message: string, elapsedMs: number): RunResponseV2 {
  return {
    v: CONTRACT_VERSION,
    runId: null,
    objectiveId,
    status,
    diagnostics: [noPlace(RUN_API_CODE[status], message)],
    run: null,
    verdict: null,
    meta: { engineHash: "", elapsedMs, frameBytes: 0 },
  };
}

/** An infra_error response: never the player's code. ids null, no run, no verdict, one diagnostic with this code. */
export function infraError(code: string, message: string, meta: Omit<RunMeta, "frameBytes">): RunResponseV2 {
  return {
    v: CONTRACT_VERSION,
    runId: null,
    objectiveId: null,
    status: "infra_error",
    diagnostics: [noPlace(code, message)],
    run: null,
    verdict: null,
    meta: { engineHash: meta.engineHash, elapsedMs: meta.elapsedMs, frameBytes: 0 },
  };
}

function noPlace(code: string, message: string): Diagnostic {
  return { code, file: null, line: 0, col: 0, endLine: 0, endCol: 0, message };
}

function built(request: RunRequestV2, status: "memory_limit" | "compile_error", diagnostic: Diagnostic, meta: RunMeta): RunResponseV2 {
  return { v: CONTRACT_VERSION, runId: request.runId, objectiveId: request.objectiveId, status, diagnostics: [diagnostic], run: null, verdict: null, meta };
}

/**
 * The runner contract's exit mapping (AGENTS.md §5.2), the one place a status comes from an engine exit:
 * - 0: the envelope, if {@link parseEnvelope} accepts it and it is not infra_error;
 * - 2: the engine's infra_error envelope, if it is one;
 * - 3 after the marker line: memory_limit (the heap ran out while player code ran); before it: compile_error
 *   (javac ran out of heap);
 * - anything else, a signal, a malformed or oversized envelope, or an exit code that disagrees with the
 *   envelope: infra_error with code `infra-runner`.
 * Only the marker line comes from stderr; no other stderr text decides anything (bug C8).
 */
export function interpretEngineExit(exit: EngineExit, context: EngineRunContext): RunResponseV2 {
  const meta: RunMeta = { engineHash: context.engineHash, elapsedMs: context.elapsedMs, frameBytes: 0 };
  if (exit.code === ENGINE_EXIT.OUT_OF_MEMORY && exit.signal === null) {
    return exit.markerSeen
      ? built(context.request, "memory_limit", noPlace("memory-limit", "Your program used more memory than a run may (384 MB)."), meta)
      : built(context.request, "compile_error", noPlace("compiler.crash", "The compiler ran out of memory on this code."), meta);
  }
  if ((exit.code === ENGINE_EXIT.ENVELOPE || exit.code === ENGINE_EXIT.INFRA) && exit.signal === null) {
    const parsed = parseEnvelope(exit.stdout, context.request);
    if (!parsed.ok) {
      return infraError(INFRA_RUNNER, `The engine's answer was malformed: ${parsed.message}.`, meta);
    }
    if ((parsed.value.status === "infra_error") !== (exit.code === ENGINE_EXIT.INFRA)) {
      return infraError(INFRA_RUNNER, `The engine exited with code ${exit.code} but answered ${parsed.value.status}.`, meta);
    }
    return parsed.value;
  }
  const how = exit.signal !== null ? `was stopped by ${exit.signal}` : `exited with code ${exit.code}`;
  return infraError(INFRA_RUNNER, `The engine ${how} without an answer.`, meta);
}

/** The pass rule (AGENTS.md §5.5): status `ok` and a verdict that passed. Nothing else passes. */
export function isPassingRunResponse(response: RunResponseV2): response is PassingRunResponse {
  return response.status === "ok" && response.verdict !== null && response.verdict.passed;
}

// ---------------------------------------------------------------------------------------------------
// The client's reading of the run API's reply (M1 step 10, lib/client/runController.ts)
// ---------------------------------------------------------------------------------------------------

/** Diagnostic code the client builds when the request never got an answer (offline, DNS, connection reset). */
export const INFRA_NETWORK = "infra-network";
/** Diagnostic code the client builds when an answer is not a contract v2 response (not JSON, wrong shape, an HTML page). */
export const INFRA_REPLY = "infra-reply";

/** The runId a reply without one is checked against: only a null runId (infra_error, an early time_limit) uses it. */
const NO_RUN_ID = "no-run-id";
const REPLY_INFRA_CODES: ReadonlyArray<string> = [INFRA_REQUEST, INFRA_ENGINE, INFRA_RUNNER];

/**
 * An infra_error reply the run API built itself (400, 413, 503, 500) or an engine passed through: ids null, no
 * run, no verdict, one diagnostic with an infra code, and an engineHash that is "" (no engine known) or 16 hex
 * characters. {@link parseEnvelope} accepts only the engine's own form of it, so the client checks this one.
 */
function checkInfraReply(value: unknown): RunResponseV2 {
  const envelope = record(value, "the reply", ENVELOPE_KEYS);
  if (envelope.v !== CONTRACT_VERSION) {
    shape("v", "is not 2");
  }
  if (envelope.runId !== null || envelope.objectiveId !== null) {
    shape("status", "is infra_error but the reply echoes ids");
  }
  const diagnostics = array(envelope.diagnostics, "diagnostics", 1);
  if (diagnostics.length !== 1) {
    shape("diagnostics", "is not exactly one entry");
  }
  checkDiagnostic(diagnostics[0], "diagnostics[0]");
  if (!REPLY_INFRA_CODES.includes((diagnostics[0] as Diagnostic).code)) {
    shape("diagnostics[0].code", "is not an infra code");
  }
  if (envelope.run !== null || envelope.verdict !== null) {
    shape("status", "is infra_error with a run or a verdict");
  }
  const meta = record(envelope.meta, "meta", META_KEYS);
  if (typeof meta.engineHash !== "string" || !(meta.engineHash === "" || HEX16.test(meta.engineHash))) {
    shape("meta.engineHash", "is neither empty nor 16 lowercase hex characters");
  }
  integer(meta.elapsedMs, "meta.elapsedMs");
  if (integer(meta.frameBytes, "meta.frameBytes") !== 0) {
    shape("meta.frameBytes", "is not 0 without a run");
  }
  return envelope as unknown as RunResponseV2;
}

/** An objective_locked, runner_busy or quota_exhausted reply, in exactly the shape {@link runApiResponse} builds. */
function checkRunApiReply(value: unknown, status: RunApiStatus, objectiveId: string): RunResponseV2 {
  const envelope = record(value, "the reply", ENVELOPE_KEYS);
  if (envelope.v !== CONTRACT_VERSION) {
    shape("v", "is not 2");
  }
  if (envelope.runId !== null) {
    shape("runId", `is not null on ${status}`);
  }
  if (envelope.objectiveId !== objectiveId) {
    shape("objectiveId", "is not the submission's");
  }
  const diagnostics = array(envelope.diagnostics, "diagnostics", 1);
  if (diagnostics.length !== 1) {
    shape("diagnostics", "is not exactly one entry");
  }
  checkDiagnostic(diagnostics[0], "diagnostics[0]");
  if ((diagnostics[0] as Diagnostic).code !== RUN_API_CODE[status]) {
    shape("diagnostics[0].code", `is not ${RUN_API_CODE[status]}`);
  }
  if (envelope.run !== null || envelope.verdict !== null) {
    shape("status", `is ${status} with a run or a verdict`);
  }
  const meta = record(envelope.meta, "meta", META_KEYS);
  if (meta.engineHash !== "") {
    shape("meta.engineHash", `is not empty on ${status}`);
  }
  integer(meta.elapsedMs, "meta.elapsedMs");
  if (integer(meta.frameBytes, "meta.frameBytes") !== 0) {
    shape("meta.frameBytes", "is not 0 without a run");
  }
  return envelope as unknown as RunResponseV2;
}

/**
 * Reads the run API's reply to `submission` (M1 step 10): the HTTP status and the body text. The reply is
 * accepted when it is
 * - a typed infra_error the route builds itself (any HTTP status), or
 * - an objective_locked reply (HTTP 409 only), or a runner_busy or quota_exhausted reply (HTTP 429 only),
 *   in the shape {@link runApiResponse} builds, echoing the submission's objectiveId, or
 * - an engine envelope that {@link parseEnvelope} accepts for the submission's mode and objectiveId with the
 *   runId the reply carries (HTTP 200 only).
 * Everything else is refused: not JSON, the wrong shape, a runId outside {@link RUN_ID_PATTERN}, an
 * objectiveId that is not the submission's, a non-200 status without an infra_error body, a status paired
 * with the wrong HTTP status.
 */
export function parseRunReply(httpStatus: number, bodyText: string, submission: RunSubmissionV2): Parsed<RunResponseV2> {
  let value: unknown;
  try {
    value = JSON.parse(bodyText);
  } catch {
    return refuse(`the reply (HTTP ${httpStatus}) is not JSON`);
  }
  if (!isRecord(value)) {
    return refuse(`the reply (HTTP ${httpStatus}) is not a JSON object`);
  }
  if (value.status === "infra_error") {
    try {
      return accept(checkInfraReply(value));
    } catch (error) {
      if (error instanceof ShapeError) {
        return refuse(`the reply's ${error.message}`);
      }
      throw error;
    }
  }
  if (value.status === "objective_locked" || value.status === "runner_busy" || value.status === "quota_exhausted") {
    const status: RunApiStatus = value.status;
    if (httpStatus !== RUN_API_HTTP_STATUS[status]) {
      return refuse(`the reply is ${status} with HTTP status ${httpStatus}, not ${RUN_API_HTTP_STATUS[status]}`);
    }
    try {
      return accept(checkRunApiReply(value, status, submission.objectiveId));
    } catch (error) {
      if (error instanceof ShapeError) {
        return refuse(`the reply's ${error.message}`);
      }
      throw error;
    }
  }
  if (httpStatus !== 200) {
    return refuse(`the reply has HTTP status ${httpStatus} and no infra_error body`);
  }
  const runId = value.runId === null ? NO_RUN_ID : value.runId;
  if (typeof runId !== "string" || !RUN_ID_PATTERN.test(runId)) {
    return refuse("the reply's runId is not a valid run id");
  }
  return parseEnvelope(`${JSON.stringify(value)}\n`, toRunRequest(submission, runId));
}
