/**
 * The play lane's single import point for the run contract: backend's real contract v2
 * (fixtures/engine/run-v2/contract.ts, handoff 3's byte copy of lib/runner/contract.ts), its types plus
 * the parsers and rules the FIXTURE run kit uses. Replaced by lib/runner/contract.ts at chore/m2-reconcile.
 */
import {
  isPassingRunResponse,
  type PassingRunResponse,
  type RunPart,
  type RunPartStart,
  type RunResponseV2,
  type RunStatus,
  type StartFrame,
} from "@/fixtures/engine/run-v2/contract";

export type {
  CropName,
  Diagnostic,
  Frame,
  FrameAction,
  Parsed,
  PassingRunResponse,
  RunController,
  RunControllerState,
  RunDone,
  RunEnd,
  RunIdle,
  RunMeta,
  RunPart,
  RunPartStart,
  RunRequestV2,
  RunResponseV2,
  RunRunning,
  RunStatus,
  RunSubmissionV2,
  RuntimeError,
  SourceFileV2,
  StartFrame,
  SubmitResult,
  TileKey,
  TileState,
  Verdict,
  VerdictCases,
  VerdictCheck,
  WatchValue,
  Wrapper,
} from "@/fixtures/engine/run-v2/contract";
export {
  INFRA_RUNNER,
  infraError,
  isPassingRunResponse,
  mintRunId,
  parseEnvelope,
  toRunRequest,
  utf8Length,
} from "@/fixtures/engine/run-v2/contract";

/** The 10 statuses of AGENTS.md §5.2, in the contract's order: the engine's 8, then the run API's 2. */
export const RUN_STATUSES = [
  "ok",
  "gate_error",
  "compile_error",
  "runtime_error",
  "time_limit",
  "memory_limit",
  "objective_locked",
  "infra_error",
  "runner_busy",
  "quota_exhausted",
] as const satisfies ReadonlyArray<RunStatus>;

/** What the UI replays: a RunPart, which carries the field before the first action as `start`. */
export type ReplayRunPart = RunPart & RunPartStart;

/** The free plot (contract rule 1): 12 x 8 tiles. */
const FREE_PLOT_WIDTH = 12;
const FREE_PLOT_HEIGHT = 8;

/** A free-plot run's start: every tile empty, the drone at (0, 0), no shelf and no ledger. */
export const FREE_PLOT_START: StartFrame = Object.freeze<StartFrame>({
  width: FREE_PLOT_WIDTH,
  height: FREE_PLOT_HEIGHT,
  x: 0,
  y: 0,
  d: Object.freeze<StartFrame["d"]>({}),
  shelf: null,
  ledger: null,
});

/** The pass rule (contract rule 4): backend's isPassingRunResponse, status `ok` and a passed verdict. */
export function isPassing(response: RunResponseV2): response is PassingRunResponse {
  return isPassingRunResponse(response);
}

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNumberListOrNull = (value: unknown): boolean =>
  value === null || (Array.isArray(value) && value.every((item: unknown) => Number.isFinite(item)));

/**
 * Whether a run from an unchecked source carries a usable start: finite width, height, x and y, an
 * object `d`, and a shelf and a ledger that are each null or a list of numbers. The tiles inside `d`
 * are not checked.
 */
export function hasReplayStart(run: Omit<RunPart, "start">): run is ReplayRunPart {
  const start: unknown = "start" in run ? run.start : undefined;
  if (!isObject(start)) return false;
  const { width, height, x, y, d, shelf, ledger } = start;
  return (
    [width, height, x, y].every((value) => Number.isFinite(value)) &&
    isObject(d) &&
    isNumberListOrNull(shelf) &&
    isNumberListOrNull(ledger)
  );
}
