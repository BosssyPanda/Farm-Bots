/**
 * The play lane's single import point for the run contract: backend's contract v2 stub
 * (fixtures/engine/contract-v2/types.ts, handoffs 1 and 2) plus the replay start that M1 step 6 adds
 * to every RunPart (fixtures/engine/first-pass/types.ts). Replaced by lib/runner/contract.ts at
 * chore/m2-reconcile, with a type-level conformance test.
 */
import type { PassingRunResponse, RunPart, RunResponseV2, RunStatus } from "@/fixtures/engine/contract-v2/types";
import type { RunPartStart, StartFrame } from "@/fixtures/engine/first-pass/types";

export type {
  CropName,
  Diagnostic,
  Frame,
  FrameAction,
  PassingRunResponse,
  RunController,
  RunControllerState,
  RunDone,
  RunEnd,
  RunIdle,
  RunMeta,
  RunPart,
  RunResponseV2,
  RunRunning,
  RunStatus,
  RunSubmissionV2,
  RuntimeError,
  SourceFileV2,
  SubmitResult,
  TileKey,
  TileState,
  Verdict,
  VerdictCases,
  VerdictCheck,
  WatchValue,
  Wrapper,
} from "@/fixtures/engine/contract-v2/types";
export type { RunPartStart, StartFrame } from "@/fixtures/engine/first-pass/types";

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

/** What the UI replays: a RunPart with the field before the first action (M1 step 6). */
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

/** The pass rule (contract rule 4): status `ok` and a passed verdict, nothing else. */
export function isPassing(response: RunResponseV2): response is PassingRunResponse {
  return response.status === "ok" && response.verdict?.passed === true;
}
