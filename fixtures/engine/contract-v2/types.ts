// Play lane copy of backend's contract handoff 1 types (contract v2 stub), byte-identical below this header.
// Source: ~/Developer/farm-bots-handoff/contract-v2/types/contract.ts, sha256 b3d0aef80cde520d098413f00c3275550d822e08c583a2c7a6332155f842246c, copied 2026-12-08; handoff 2 made Verdict.cases real.
// Replaced by backend's lib/runner/contract.ts at chore/m2-reconcile (type-level conformance test); never edit by hand.

/*
 * Farm Bots contract v2: types-only stub (contract handoff 1, 2026-12-07).
 *
 * Mirrors the engine at commit 7d4b440 (M1 step 4), engineHash 6b123dcf32b97d19, and AGENTS.md §5.2
 * (execution and statuses), §5.4 (step debugger) and §5.5 (contract v2) at that commit. Each type names
 * the engine source it mirrors. No runtime code: interfaces and type aliases only.
 *
 * Replaced by the backend lane's lib/runner/contract.ts (M1 step 6) and lib/client/runController.ts
 * (M1 step 10). The play lane mirrors this file and adds a type-level conformance test after
 * reconciliation.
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
 * The runner maps exit 3 to memory_limit after the stderr marker line and to compile_error before it.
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
 * The 2 statuses only the run API produces: no engine runs for them. Stable names.
 * @unstable The response the run API builds for them (diagnostics, meta) is defined in M1 steps 6-8.
 */
export type RunnerStatus = "runner_busy" | "quota_exhausted";

/**
 * How a run ended: the 10 statuses of AGENTS.md §5.2. Stable.
 *
 * - `ok`: the program returned, or it spent the day's ticks (reaching `run.tickLimit` ends a day
 *   normally). `run` present; no diagnostics. Not a pass on its own: see {@link PassingRunResponse}.
 * - `gate_error`: the Gate refused the code after javac's analysis, before anything ran (codes
 *   `not-allowed`, `feature-locked`, the IB-style language rules, the structure rules). `run` null;
 *   1 to 50 diagnostics.
 * - `compile_error`: javac's errors, a missing entry point (`entry-point`) or a compiler crash
 *   (`compiler.crash`). `run` null; 1 to 50 diagnostics. The runner also reports exit 3 before the
 *   marker line (javac ran out of memory) as compile_error.
 * - `runtime_error`: the program threw. `run` present, with the frames up to the throw and
 *   `run.runtimeError` set; no diagnostics.
 * - `time_limit`: the wall-clock deadline counted from JVM start (run mode 6 s, drill mode 3 s), or
 *   1,000,000 engine calls in run mode. `run` present with the partial frames recorded so far. `run`
 *   is null, with one `time-limit` diagnostic, only when the limit struck before player code started.
 * - `memory_limit`: the 384 MB heap ran out after player code started (exit 3, no envelope).
 *   @unstable The runner builds this response (M1 steps 6-7).
 * - `objective_locked`: the objective is not open to this player. The run API checks it before any
 *   engine runs; the engine never writes it at 7d4b440. @unstable Response contents (M1 steps 6-8).
 * - `runner_busy`: every run slot of the server instance is busy (8 per instance). Run API only.
 * - `quota_exhausted`: the month's Vercel Sandbox quota is spent; runs pause until the next cycle.
 *   Run API only.
 * - `infra_error`: a request or engine failure, never the player's code. From the engine (exit 2):
 *   one diagnostic (`infra-request` or `infra-engine`), `runId` and `objectiveId` null, `run` null.
 *   The runner also reports sandbox and transport failures with it (M1 steps 7-8).
 */
export type RunStatus = EngineStatus | RunnerStatus;

// ---------------------------------------------------------------------------------------------------
// Request (AGENTS.md §5.5; engine/src/farmbots/cli/RunRequest.java, core/Limits.java)
// ---------------------------------------------------------------------------------------------------

/**
 * The engine mode.
 * - `run`: runs the program on the field and returns the replay (`run` present). Works at 7d4b440.
 * - `drill`: runs only the objective's hidden cases and returns a verdict with `run` null.
 * - `debug`: runs with statement probes and returns a trace (§5.4).
 * @unstable At 7d4b440 the drill registry is empty, so every drill request ends infra_error until
 * M1 step 5; the engine has no debug mode until M2 step 5 (a debug request ends infra_error).
 */
export type RunMode = "run" | "debug" | "drill";

/**
 * How the files become a program (verify/Wrapper.java). Stable.
 * - `strategy-body`: beginner islands. Exactly one file, `Strategy.java`, holding only the body of
 *   `public void run(Drone drone, Farm farm)`. The engine wraps it on line 1 without a newline, so the
 *   editor's line numbers are javac's.
 * - `none`: OOP islands. Complete files, one top-level type each; `public class Strategy` with
 *   `public void run(Drone drone, Farm farm)` and a public no-argument constructor is the entry point.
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
   * The run's id: matches `^[A-Za-z0-9_-]{1,64}$`. The server mints it with a cryptographically
   * random value for every run; the hidden-test seed derives from it (SHA-256), so a client-chosen
   * value must never reach the engine. Stable.
   */
  readonly runId: string;
  /** The engine mode. See {@link RunMode}. */
  readonly mode: RunMode;
  /**
   * The objective: lowercase words joined by hyphens (`^[a-z0-9]+(-[a-z0-9]+)*$`), at most 64
   * characters. Stable.
   * @unstable At 7d4b440 run mode ignores it beyond echoing it: every run uses the free plot (12 x 8,
   * empty, no shelf, no ledger). From M1 step 5 it selects the objective's scenario.
   */
  readonly objectiveId: string;
  /** How the files become a program. See {@link Wrapper}. Stable. */
  readonly wrapper: Wrapper;
  /** The editor tabs: 1 to 12 files; exactly one (`Strategy.java`) for `strategy-body`. Stable. */
  readonly files: ReadonlyArray<SourceFileV2>;
  /**
   * The player's save, or null.
   * @unstable SaveV2 (M1 step 9) defines it; at 7d4b440 the engine only checks it is an object or null.
   */
  readonly save: Readonly<Record<string, unknown>> | null;
}

/**
 * What the client hands to the RunController: the request without `runId`, which the server mints.
 * @unstable The /api/run body is defined in M1 steps 6-8; this is its expected shape.
 */
export type RunSubmissionV2 = Omit<RunRequestV2, "runId">;

// ---------------------------------------------------------------------------------------------------
// Response: envelope v2 (AGENTS.md §5.5; engine/src/farmbots/core/Envelope.java)
// ---------------------------------------------------------------------------------------------------

/**
 * The engine's answer, envelope v2 (Envelope.java): AGENTS.md §5.5 RunResponse, what the client
 * receives. The engine writes it to stdout as one line of JSON plus one newline, keys in this order, at
 * most 2,000,000 bytes (the newline not counted). Stable.
 */
export interface RunResponseV2 {
  /** The contract version: always 2. Stable. */
  readonly v: 2;
  /**
   * The request's runId, echoed. null on infra_error (it never echoes request values) and on a
   * time_limit written before the request was read. Stable.
   */
  readonly runId: string | null;
  /** The request's objectiveId, echoed; null in the same cases as runId. Stable. */
  readonly objectiveId: string | null;
  /** How the run ended. See {@link RunStatus}. Stable. */
  readonly status: RunStatus;
  /**
   * Problems with the code or the request, in editor coordinates, sorted by file (request order) and
   * position: the first is the primary one. At most 50. Empty for ok and runtime_error. Stable.
   */
  readonly diagnostics: ReadonlyArray<Diagnostic>;
  /**
   * What ran: the replay, its ticks and the program's output. null when nothing ran on the field:
   * gate_error, compile_error, infra_error, a time_limit before player code started, drill mode, and
   * the statuses the run API builds without an engine envelope (memory_limit, objective_locked,
   * runner_busy, quota_exhausted). Stable.
   */
  readonly run: RunPart | null;
  /**
   * The hidden harness's verdict, or null when no harness ran. Its shape is committed (M1 step 4).
   * @unstable Where it appears: at 7d4b440 only drill mode writes one (with `run` null) and run mode
   * writes null. Whether objective runs carry a verdict from M1 step 5 on is not decided yet.
   */
  readonly verdict: Verdict | null;
  /**
   * @unstable Reserved by AGENTS.md §5.5 and never written at 7d4b440. Its shape is defined with
   * SaveV2 (M1 step 9); until then it is absent.
   */
  readonly delta?: unknown;
  /**
   * The debug trace, in mode `debug` only.
   * @unstable WIP: absent until the tracer lands (M2 step 5); the container shape is not final.
   */
  readonly trace?: ReadonlyArray<TraceStep>;
  /** The engine's identity and sizes. Stable. */
  readonly meta: RunMeta;
}

/** Envelope `meta` (Envelope.java). Stable. */
export interface RunMeta {
  /**
   * The engine build: the first 16 hex characters of SHA-256 over the engine sources, the --release
   * level and the javac version. Every envelope in this handoff has 6b123dcf32b97d19. Stable.
   */
  readonly engineHash: string;
  /**
   * Milliseconds from the JVM's start to the envelope, JVM boot and compile included; 0 when the start
   * is unknown. Varies from run to run: never drive gameplay or the wait timer with it. Stable.
   */
  readonly elapsedMs: number;
  /**
   * UTF-8 bytes of the `run.frames` array text exactly as the engine wrote it; 0 when `run` is null.
   * Re-serializing the parsed frames can give another number (the engine writes `0.0` where
   * JSON.stringify writes `0`). Stable.
   */
  readonly frameBytes: number;
}

/** One problem, in editor coordinates (core/Diagnostic.java). Stable. */
export interface Diagnostic {
  /**
   * The kind of problem. Gate: `not-allowed` (the safety denylist and anything outside the Java the
   * game teaches), `feature-locked`, language rules such as `var`, `lambda`, `record`, `switch-arrow`,
   * `catch-throwable`, and structure rules `requires-method`, `requires-recursion`,
   * `requires-nested-loop`, `forbidden-symbol`. javac: its message key, such as
   * `compiler.err.cant.resolve.location`. Engine: `entry-point`, `compiler.crash`, `time-limit`,
   * `infra-request`, `infra-engine`. Stable field.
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
   * Only on `feature-locked`, when the registry names the objective that unlocks the feature.
   * @unstable The registry arrives with M1 step 5; at 7d4b440 this key is always absent.
   */
  readonly unlockedBy?: string;
}

/** What ran (Envelope.RunPart). Stable. */
export interface RunPart {
  /**
   * The replay: the action frames in order, then the end frame, always last. At most 5,000 frames and
   * 2,000,000 bytes of envelope: when the run produced more, the engine keeps the longest prefix that
   * fits plus the end frame and sets framesTruncated. As a last resort (the end frame alone over the
   * byte cap) the array is empty. Stable.
   */
  readonly frames: ReadonlyArray<Frame>;
  /** Every frame the run produced, stored or not, the end frame included. Stable. */
  readonly frameCount: number;
  /** True exactly when `frames` holds fewer frames than `frameCount`. Stable. */
  readonly framesTruncated: boolean;
  /** World ticks the run spent: the authoritative count. Never above tickLimit. Stable. */
  readonly ticks: number;
  /**
   * The day's tick budget; reaching it ends the run as ok. 5,000 in run mode at 7d4b440. Read it,
   * never hard-code it. Stable field.
   * @unstable Its value: objectives from M1 step 5 on may set their own.
   */
  readonly tickLimit: number;
  /**
   * What the program printed to System.out and System.err, interleaved in order: the first 16 KB
   * (16,384 UTF-8 bytes), never ending in a broken character. Stable.
   */
  readonly stdout: string;
  /** True when the program printed more than 16 KB. Stable. */
  readonly stdoutTruncated: boolean;
  /** The exception that ended the run: non-null exactly when status is runtime_error. Stable. */
  readonly runtimeError: RuntimeError | null;
  /** Distinct watch names ignored because 32 names were already watched, counted up to 1,000. Stable. */
  readonly watchNamesDropped: number;
}

/**
 * What a frame records (core/Frame.java, Frame.Kind): one frame per drone action, then `end`.
 * @unstable M1 step 9 adds `water` (drone.water()), additively. Replay an unknown action as a plain
 * delta: apply `d` and `w` and put the drone at `x`, `y`.
 */
export type FrameAction = "move" | "plant" | "harvest" | "scan" | "end";

/** A tile key: `"x,y"`, such as `"3,0"`. Stable. */
export type TileKey = `${number},${number}`;

/** One replay frame (core/Frame.java; core/FrameRecorder.java). Stable. */
export interface Frame {
  /**
   * The world tick after the action. Never decreases, but does not step by 1: a scan costs 0 ticks (the
   * same t as the frame before), a move 1, a plant or a harvest 2; Shelf.compare, Shelf.swap and
   * Ledger.probe cost 1 tick each and record no frame; a truncated replay skips frames. Map a tick to
   * the last frame whose t is at most that tick. The end frame's t is the tick of the last drone action
   * (0 when there was none); `run.ticks` is authoritative and is larger when shelf or ledger operations
   * ran after the last action. Stable.
   */
  readonly t: number;
  /** The action; `end` only on the last frame. See {@link FrameAction}. */
  readonly a: FrameAction;
  /** The drone's column after the action: 0-based, left to right. Stable. */
  readonly x: number;
  /** The drone's row after the action: 0-based, top to bottom (NORTH is y - 1, SOUTH y + 1). Stable. */
  readonly y: number;
  /**
   * Tiles that changed, by `"x,y"`. An action frame holds at most the one tile its action changed (a
   * plant; a harvest that took a ripe crop), else `{}`: a move, a scan and a harvest of an empty or
   * unripe tile change nothing. The end frame holds every tile changed during the run, in row order (y,
   * then x), so any prefix of the frames followed by the end frame replays to the run's final state.
   * Stable.
   */
  readonly d: Readonly<Record<TileKey, TileState>>;
  /**
   * Watched values that changed since the previous stored frame. watch() records no frame: its changes
   * ride on the next frame. The end frame holds every watched value (at most 32 names), in the order
   * the names were first watched. Display only: grading never reads watches. Stable.
   */
  readonly w: Readonly<Record<string, WatchValue>>;
}

/**
 * A crop's name (farmbots.api.Crop). Grow ticks: WHEAT 4, CORN 6, PUMPKIN 10, CARROT 5; from M1 step 5
 * they reach the client through the content catalog.
 * @unstable Later islands add crops, additively.
 */
export type CropName = "NONE" | "WHEAT" | "CORN" | "PUMPKIN" | "CARROT";

/** A tile's state after it changed: a `d` entry (Frame.TileState). Stable. */
export interface TileState {
  /** The crop growing there; `NONE` when the tile is empty. Stable. */
  readonly crop: CropName;
  /**
   * The tick the crop was planted (the plant frame's t), or -1 when the tile is empty. The crop is ripe
   * once the tick minus plantedAt reaches its grow ticks. Stable.
   */
  readonly plantedAt: number;
  /**
   * Soil moisture.
   * @unstable Always 0 at 7d4b440. M1 step 9 adds moisture decay (1 per 10 ticks) and drone.water()
   * (+40), additively; backend re-exports the fixtures before that lands.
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

/** Counted operations, summed over the hidden cases that ran (Verdict.Ops). Stable. */
export interface VerdictOps {
  /** Shelf.compare calls. Stable. */
  readonly compares: number;
  /** Shelf.swap calls. Stable. */
  readonly swaps: number;
  /** Ledger.probe calls. Stable. */
  readonly probes: number;
}

/**
 * The hidden harness's verdict (harness/Verdict.java), committed in M1 step 4. Deterministic: the same
 * seed and code give byte-identical verdict JSON. Stable shape.
 * @unstable No real envelope carries one yet: drill mode has no objectives until M1 step 5. Contract
 * handoff 2 adds a real drill envelope with a verdict.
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
   * screen's "hidden tests x/y" (AGENTS.md §6.4). A case that never ran (time_limit) counts in the
   * total but not as passed.
   * @unstable The engine adds this field in M1 step 5 (contract handoff 2). The 7d4b440 engine does not
   * write it yet.
   */
  readonly cases: VerdictCases;
}

/** Hidden-case counts of a verdict. @unstable Arrives with contract handoff 2 (M1 step 5). */
export interface VerdictCases {
  /** Cases that passed every check. */
  readonly passed: number;
  /** All the objective's cases: 10 to 40 (content uses 20 to 40). */
  readonly total: number;
}

/**
 * A response that passes: status `ok` and `verdict.passed` (AGENTS.md §5.5). Anything else is not a
 * pass, including a time_limit response whose finished cases all passed. Stable.
 */
export type PassingRunResponse = RunResponseV2 & {
  readonly status: "ok";
  readonly verdict: Verdict & { readonly passed: true };
};

// ---------------------------------------------------------------------------------------------------
// RunController: the client side of a run (M1 step 10, lib/client/runController.ts)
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
   * True exactly when this reply changed the save: status `ok` and `response.objectiveId` equal to
   * `submission.objectiveId`. Any other reply, time_limit included, leaves the save as it was
   * (regression C15). The controller makes the change; UI code never writes the save from a response.
   * Stable.
   */
  readonly saveCommitted: boolean;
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
 * The client side of a run (M1 step 10). Interface only: there is no implementation in this handoff.
 *
 * - Single flight: at most one run is in flight. submit() while running is refused and changes
 *   nothing; it never queues.
 * - One server reply per run, no streaming (AGENTS.md §2, "Run wait", user ruling 2026-12-07):
 *   nothing arrives before the reply. The UI shows Bossy's prep animation and the timer from
 *   RunRunning.elapsedMs(), then replays `response.run.frames`.
 * - The save changes only on an `ok` response for the same objectiveId (C15): see
 *   RunDone.saveCommitted.
 * - The server mints `runId`; the client never sends one (RunSubmissionV2).
 * - An outcome never throws or rejects: transport and HTTP failures become a RunResponseV2 the
 *   controller builds (infra_error, runner_busy or quota_exhausted).
 *   @unstable That mapping is defined in M1 step 8.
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

/**
 * One step of a debug trace: `{file, line, depth, method, changed locals, tick}` (AGENTS.md §5.4).
 * A debug run records at most 20,000 steps, 10 s and 1.5 MB; the UI labels traces "approximate".
 *
 * @unstable WIP. The statement tracer lands in M2 step 5, so no engine writes a trace yet. Until then
 * the fixtures are the spike S3 golden tables in traces/: text, not JSON, converted by a labelled play
 * adapter. Open: how a local leaving scope is shown (the golden tables print the whole environment on
 * every row), where program output between steps goes, and the final value encoding.
 */
export interface TraceStep {
  /** The player file of the statement, such as `Strategy.java` (`Main.java` in the golden programs). */
  readonly file: string;
  /** The 1-based editor line of the statement about to run; locals hold their values from before it runs. */
  readonly line: number;
  /**
   * Player call depth: 1 for the entry method (Strategy.run; Main.main in the golden programs), one
   * more for each nested player call.
   */
  readonly depth: number;
  /**
   * `Class.method` of the running frame, such as `Strategy.run` or `Main.sumTo`; constructors and
   * static initializers are `Counter.<init>` and `Counter.<clinit>`, as in the golden tables.
   */
  readonly method: string;
  /**
   * The locals of this frame whose value changed since its previous step (all of them when the frame
   * starts), by name, as display text in the golden-table rendering: `0`, `"A"`, `'P'`, `10L`,
   * `int[]#2[95, 72, 40]`, `Counter#2{label="apples", count=0}`. `this` and static fields appear under
   * their table names (`this`, `Counter.created`).
   */
  readonly changed: Readonly<Record<string, string>>;
  /** The world tick at this step; 0 in the golden programs, which have no farm. */
  readonly tick: number;
}
