/**
 * FIXTURE replies for the FixtureRunController. Each reply is canned and labelled: built from the real
 * handoff envelopes (handoff 1 run envelopes, engineHash 6b123dcf32b97d19; handoff 2 drill verdicts,
 * 279e6838e402fda9), with the outcome chosen explicitly on the run bar's FIXTURE control. The player's
 * code is never inspected or graded: only the first file's name and line lengths place gate
 * diagnostics and the runtime error. Pairing a run envelope with a drill verdict is a mock
 * (contract-v2-drill README). Removed at chore/m2-reconcile, when backend's RunController replaces the
 * fixture one.
 */
import {
  FREE_PLOT_START,
  type Diagnostic,
  type ReplayRunPart,
  type RunPart,
  type RunResponseV2,
  type RunSubmissionV2,
  type RuntimeError,
  type SourceFileV2,
  type StartFrame,
  type Verdict,
} from "@/lib/ui/runTypes";
import { parseRunResponse } from "./envelope";
import { INFRA_ERROR_MESSAGE, RUNNER_BUSY_MESSAGE } from "./strings";

export const FIXTURE_OUTCOMES = [
  "pass",
  "fail",
  "runtime-error",
  "time-limit",
  "gate-error",
  "frames-truncated",
  "runner-busy",
  "infra-error",
] as const;
export type FixtureOutcome = (typeof FIXTURE_OUTCOMES)[number];

/** Diagnostic code and engineHash of the replies the run API builds without an engine. */
const FIXTURE_CODE = "fixture";
/** Contract v2: 0 means "no position" in every Diagnostic coordinate. */
const NO_POSITION = 0;
const LINE_BREAK = /\r\n|\r|\n/;
const HARVEST_TIL_DONE = "harvest-til-done";

/** Each envelope loads on demand, so none lands in a page's first-load chunk (5-frames-truncated is 240 KB). */
const SOURCES = {
  okMix: () => import("@/fixtures/engine/handoff1/1-ok-mix.json"),
  runtimeError: () => import("@/fixtures/engine/handoff1/3-runtime-error.json"),
  timeLimit: () => import("@/fixtures/engine/handoff1/4-time-limit.json"),
  framesTruncated: () => import("@/fixtures/engine/handoff1/5-frames-truncated.json"),
  gateError: () => import("@/fixtures/engine/handoff1/6-gate-error.json"),
  passFirstSprout: () => import("@/fixtures/engine/handoff2/drill-pass-first-sprout.json"),
  passHarvestTilDone: () => import("@/fixtures/engine/handoff2/drill-pass-harvest-til-done.json"),
  failFirstSproutStarter: () => import("@/fixtures/engine/handoff2/drill-fail-first-sprout-starter.json"),
} satisfies Record<string, () => Promise<{ default: unknown }>>;
type SourceName = keyof typeof SOURCES;

async function load(name: SourceName): Promise<RunResponseV2> {
  const loaded = await SOURCES[name]();
  return parseRunResponse(loaded.default, name);
}

function freePlotStart(): StartFrame {
  return { ...FREE_PLOT_START, d: {} };
}

/** Every reply with a run carries its start (M1 step 6); the handoff 1 envelopes predate it. */
function withStart(run: RunPart | null): ReplayRunPart | null {
  return run === null ? null : { ...run, start: freePlotStart() };
}

/** The envelope as this run's reply: the minted runId and the submission's objectiveId (contract rule 5). */
function echoed(envelope: RunResponseV2, submission: RunSubmissionV2, runId: string): RunResponseV2 {
  return { ...envelope, runId, objectiveId: submission.objectiveId, run: withStart(envelope.run) };
}

function passVerdictSource(objectiveId: string): SourceName {
  return objectiveId === HARVEST_TIL_DONE ? "passHarvestTilDone" : "passFirstSprout";
}

async function runWithVerdict(
  runSource: SourceName,
  verdictSource: SourceName,
  submission: RunSubmissionV2,
  runId: string,
): Promise<RunResponseV2> {
  const [envelope, drill] = await Promise.all([load(runSource), load(verdictSource)]);
  const verdict: Verdict | null = drill.verdict;
  if (verdict === null) throw new Error(`fixture envelope ${verdictSource} has no verdict`);
  return { ...echoed(envelope, submission, runId), status: "ok", diagnostics: [], verdict };
}

/** A 1-based line moved inside a file of `lineCount` lines; 0 kept as "no position". */
function clampLine(line: number, lineCount: number): number {
  return line === NO_POSITION ? NO_POSITION : Math.min(Math.max(line, 1), lineCount);
}

/** A diagnostic moved onto `file`: coordinates clamped inside it, 0 kept as "no position". */
export function reanchorDiagnostic(diagnostic: Diagnostic, file: SourceFileV2): Diagnostic {
  const lines = file.content.split(LINE_BREAK);
  const clampCol = (col: number, line: number): number =>
    col === NO_POSITION || line === NO_POSITION ? col : Math.min(Math.max(col, 1), lines[line - 1].length + 1);
  const line = clampLine(diagnostic.line, lines.length);
  const endLine = clampLine(diagnostic.endLine, lines.length);
  return {
    ...diagnostic,
    file: file.name,
    line,
    col: clampCol(diagnostic.col, line),
    endLine,
    endCol: clampCol(diagnostic.endCol, endLine),
  };
}

/**
 * A runtime error moved onto `file` the same way: a known line clamped inside it. RuntimeError has no
 * columns, and an unknown position (file and line both null) stays unknown.
 */
export function reanchorRuntimeError(error: RuntimeError, file: SourceFileV2): RuntimeError {
  if (error.line === null) return error;
  return { ...error, file: file.name, line: clampLine(error.line, file.content.split(LINE_BREAK).length) };
}

function firstFile(submission: RunSubmissionV2, outcome: FixtureOutcome): SourceFileV2 {
  const file = submission.files[0];
  if (file === undefined) throw new Error(`a ${outcome} fixture needs the submission's first file, and it has none`);
  return file;
}

async function gateReply(submission: RunSubmissionV2, runId: string): Promise<RunResponseV2> {
  const file = firstFile(submission, "gate-error");
  const envelope = await load("gateError");
  const diagnostics = envelope.diagnostics.map((diagnostic) => reanchorDiagnostic(diagnostic, file));
  return { ...echoed(envelope, submission, runId), diagnostics };
}

async function runtimeErrorReply(submission: RunSubmissionV2, runId: string): Promise<RunResponseV2> {
  const file = firstFile(submission, "runtime-error");
  const reply = echoed(await load("runtimeError"), submission, runId);
  const { run } = reply;
  if (run === null || run.runtimeError === null) throw new Error("fixture envelope runtimeError has no runtime error");
  return { ...reply, run: { ...run, runtimeError: reanchorRuntimeError(run.runtimeError, file) } };
}

/** The reply the run API builds without an engine: no runId, no objectiveId, one positionless diagnostic. */
export function cannedServerReply(status: "runner_busy" | "infra_error"): RunResponseV2 {
  const message = status === "runner_busy" ? RUNNER_BUSY_MESSAGE : INFRA_ERROR_MESSAGE;
  const at = { line: NO_POSITION, col: NO_POSITION, endLine: NO_POSITION, endCol: NO_POSITION };
  return {
    v: 2,
    runId: null,
    objectiveId: null,
    status,
    diagnostics: [{ code: FIXTURE_CODE, file: null, ...at, message }],
    run: null,
    verdict: null,
    meta: { engineHash: FIXTURE_CODE, elapsedMs: 0, frameBytes: 0 },
  };
}

function unknownOutcome(outcome: never): never {
  throw new Error(`unknown fixture outcome: ${String(outcome)}`);
}

/** The canned reply for `outcome`, a new object every call; rejects when a source envelope breaks the contract. */
export async function buildFixtureReply(
  outcome: FixtureOutcome,
  submission: RunSubmissionV2,
  runId: string,
): Promise<RunResponseV2> {
  switch (outcome) {
    case "pass":
      return runWithVerdict("okMix", passVerdictSource(submission.objectiveId), submission, runId);
    case "fail":
      return runWithVerdict("okMix", "failFirstSproutStarter", submission, runId);
    case "runtime-error":
      return runtimeErrorReply(submission, runId);
    case "time-limit":
      return echoed(await load("timeLimit"), submission, runId);
    case "gate-error":
      return gateReply(submission, runId);
    case "frames-truncated":
      return runWithVerdict("framesTruncated", passVerdictSource(submission.objectiveId), submission, runId);
    case "runner-busy":
      return cannedServerReply("runner_busy");
    case "infra-error":
      return cannedServerReply("infra_error");
    default:
      return unknownOutcome(outcome);
  }
}
