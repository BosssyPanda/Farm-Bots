/**
 * FIXTURE replies for the FixtureRunController, each canned and labelled: the run bar's FIXTURE control
 * picks the outcome, never the player's code. first-sprout, harvest-til-done, split-the-harvest and
 * sweep-the-field answer "pass" and "fail" with backend's real handoff 4 envelopes (reference and starter
 * solutions, engineHash 8291dc1719ff0b6d), byte for byte but for the runId. Every other reply is built
 * from the handoff 1 run envelopes (engineHash 6b123dcf32b97d19) and handoff 2 drill verdicts in the real
 * contract's shape: the start first, an end frame that carries the shelf, a null call last, and only the
 * end frame for a method challenge (wrapper "none"); only the first file's name and line lengths place
 * its gate diagnostics and runtime error, and pairing a run with a drill verdict is a mock
 * (contract-v2-drill README). Every reply an engine would write passes the contract's parseEnvelope
 * first; runner-busy and infra-error are the run API's own answers, which no engine writes. The FIXTURE
 * transport (fixtureTransport.ts) reuses the real envelopes and the canned engine replies. Removed at
 * chore/m2-reconcile.
 */
import {
  FREE_PLOT_START,
  INFRA_RUNNER,
  infraError,
  parseEnvelope,
  toRunRequest,
  utf8Length,
  type Diagnostic,
  type RunPart,
  type RunResponseV2,
  type RunSubmissionV2,
  type RuntimeError,
  type SourceFileV2,
  type StartFrame,
  type Wrapper,
} from "@/lib/ui/runTypes";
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

/** A source envelope that is not a JSON object, or a reply the contract's parseEnvelope refused. */
export class FixtureReplyError extends Error {
  constructor(source: string, problem: string) {
    super(`fixture reply ${source}: ${problem}`);
    this.name = "FixtureReplyError";
  }
}

/** runner_busy's diagnostic code: the run API's answer for it is defined in M1 steps 7-8, so it stays labelled. */
const FIXTURE_CODE = "fixture";
/** meta.engineHash of an answer built before any engine was known (contract RunMeta). */
const NO_ENGINE = "";
/** Contract v2: 0 means "no position" in every Diagnostic coordinate. */
const NO_POSITION = 0;
const LINE_BREAK = /\r\n|\r|\n/;
const HARVEST_TIL_DONE = "harvest-til-done";

type JsonObject = Readonly<Record<string, unknown>>;
type Source = () => Promise<{ readonly default: unknown }>;
/** The outcomes backend's real envelopes answer: the reference solution passes, the starter fails. */
export type RealOutcome = "pass" | "fail";
/** The canned replies an engine would write, built from handoff 1 runs and handoff 2 verdicts. */
export type CannedEngineOutcome = "pass" | "fail" | "runtime-error" | "time-limit" | "gate-error" | "frames-truncated";
/** A reply before its final check; a drill verdict rides along unchecked until then. */
type Candidate = Omit<RunResponseV2, "verdict"> & { readonly verdict: unknown };

/** Backend's real envelopes, loaded on demand: the reference solution passes, the starter fails. */
const REAL_ENVELOPES = new Map<string, Readonly<Record<RealOutcome, Source>>>([
  [
    "first-sprout",
    {
      pass: () => import("@/fixtures/engine/backend/envelopes/first-sprout.reference.json"),
      fail: () => import("@/fixtures/engine/backend/envelopes/first-sprout.starter.json"),
    },
  ],
  [
    "harvest-til-done",
    {
      pass: () => import("@/fixtures/engine/backend/envelopes/harvest-til-done.reference.json"),
      fail: () => import("@/fixtures/engine/backend/envelopes/harvest-til-done.starter.json"),
    },
  ],
  [
    "split-the-harvest",
    {
      pass: () => import("@/fixtures/engine/backend/envelopes/split-the-harvest.reference.json"),
      fail: () => import("@/fixtures/engine/backend/envelopes/split-the-harvest.starter.json"),
    },
  ],
  [
    "sweep-the-field",
    {
      pass: () => import("@/fixtures/engine/backend/envelopes/sweep-the-field.reference.json"),
      fail: () => import("@/fixtures/engine/backend/envelopes/sweep-the-field.starter.json"),
    },
  ],
]);

/** Each envelope loads on demand, so none lands in a page's first-load chunk (5-frames-truncated is 240 KB). */
const LEGACY = {
  okMix: () => import("@/fixtures/engine/handoff1/1-ok-mix.json"),
  runtimeError: () => import("@/fixtures/engine/handoff1/3-runtime-error.json"),
  timeLimit: () => import("@/fixtures/engine/handoff1/4-time-limit.json"),
  framesTruncated: () => import("@/fixtures/engine/handoff1/5-frames-truncated.json"),
  gateError: () => import("@/fixtures/engine/handoff1/6-gate-error.json"),
  passFirstSprout: () => import("@/fixtures/engine/handoff2/drill-pass-first-sprout.json"),
  passHarvestTilDone: () => import("@/fixtures/engine/handoff2/drill-pass-harvest-til-done.json"),
  failFirstSproutStarter: () => import("@/fixtures/engine/handoff2/drill-fail-first-sprout-starter.json"),
} satisfies Record<string, Source>;
type LegacyName = keyof typeof LEGACY;

const isJsonObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

async function loadObject(source: Source, name: string): Promise<JsonObject> {
  const loaded = await source();
  if (!isJsonObject(loaded.default)) throw new FixtureReplyError(name, "is not a JSON object");
  return loaded.default;
}

/**
 * The server's check of an engine's stdout: one line of JSON against the request it ran. Throws a
 * FixtureReplyError naming `name` when parseEnvelope refuses it.
 */
export function checked(candidate: unknown, submission: RunSubmissionV2, runId: string, name: string): RunResponseV2 {
  const parsed = parseEnvelope(`${JSON.stringify(candidate)}\n`, toRunRequest(submission, runId));
  if (!parsed.ok) throw new FixtureReplyError(name, parsed.message);
  return parsed.value;
}

/**
 * Backend's real envelope for this run, byte for byte but for the minted runId, checked by parseEnvelope:
 * the reference solution's for "pass", the starter's for "fail". null when the objective has none.
 */
export async function realEnvelopeReply(
  outcome: RealOutcome,
  submission: RunSubmissionV2,
  runId: string,
): Promise<RunResponseV2 | null> {
  const source = REAL_ENVELOPES.get(submission.objectiveId)?.[outcome];
  if (source === undefined) return null;
  const name = `${submission.objectiveId} real envelope`;
  const envelope = await loadObject(source, name);
  return checked({ ...envelope, runId }, submission, runId, name);
}

function freePlotStart(): StartFrame {
  return { ...FREE_PLOT_START, d: {} };
}

/**
 * A handoff 1 run in the real shape: the free plot's start first (handoff 1 ran every program there), an
 * end frame that carries the shelf (null: the free plot has none), the run's own operation counts right
 * after `ticks` (zeros: the free plot has no shelf or ledger to compare, swap or probe; the U1 engine writes
 * them there, engine/src/farmbots/core/Envelope.java) and a null call last (handoff 1's runs call `run`).
 * Anything else passes through unchanged, for parseEnvelope to refuse.
 */
function upgradedRun(run: unknown): unknown {
  const frames = isJsonObject(run) ? run.frames : undefined;
  if (!isJsonObject(run) || !Array.isArray(frames)) return run;
  const withShelf = frames.map((frame: unknown) =>
    isJsonObject(frame) && frame.a === "end" && !("shelf" in frame) ? { ...frame, shelf: null } : frame,
  );
  const ordered: Record<string, unknown> = { start: freePlotStart() };
  for (const [key, value] of Object.entries(run)) {
    ordered[key] = key === "frames" ? withShelf : value;
    if (key === "ticks" && !("ops" in run)) ordered.ops = { compares: 0, swaps: 0, probes: 0 };
  }
  ordered.call = null;
  return ordered;
}

/** A handoff 1 envelope in the real shape, echoing this run's ids, checked by parseEnvelope. */
async function legacyBase(name: LegacyName, submission: RunSubmissionV2, runId: string, verdict: unknown = null): Promise<RunResponseV2> {
  const envelope = await loadObject(LEGACY[name], name);
  const upgraded = { ...envelope, runId, objectiveId: submission.objectiveId, run: upgradedRun(envelope.run), ...(verdict === null ? {} : { verdict }) };
  return checked(upgraded, submission, runId, name);
}

async function drillVerdict(name: LegacyName): Promise<unknown> {
  const drill = await loadObject(LEGACY[name], name);
  if (!isJsonObject(drill.verdict)) throw new FixtureReplyError(name, "has no verdict");
  return drill.verdict;
}

/** A method challenge (wrapper "none") shows one call of its method: without shelf or ledger, the end frame. */
function visibleRun(run: RunPart, wrapper: Wrapper): RunPart {
  if (wrapper !== "none" || run.frames.length === 0) return run;
  return { ...run, frames: run.frames.slice(-1), frameCount: 1, framesTruncated: false };
}

/** The reply as an engine would write it: the visible run, its frameBytes, then the final parseEnvelope. */
function finished(reply: Candidate, submission: RunSubmissionV2, runId: string, name: string): RunResponseV2 {
  const run = reply.run === null ? null : visibleRun(reply.run, submission.wrapper);
  const frameBytes = run === null ? 0 : utf8Length(JSON.stringify(run.frames));
  return checked({ ...reply, run, meta: { ...reply.meta, frameBytes } }, submission, runId, name);
}

function passVerdictSource(objectiveId: string): LegacyName {
  return objectiveId === HARVEST_TIL_DONE ? "passHarvestTilDone" : "passFirstSprout";
}

async function withVerdict(
  runSource: LegacyName,
  verdictSource: LegacyName,
  submission: RunSubmissionV2,
  runId: string,
): Promise<RunResponseV2> {
  const [base, verdict] = await Promise.all([legacyBase(runSource, submission, runId), drillVerdict(verdictSource)]);
  return finished({ ...base, status: "ok", diagnostics: [], verdict }, submission, runId, runSource);
}

/** DRAFT, FIXTURE: the matches-goal message of a canned wrong step run (a real one carries the engine's counterexample or the Fix step's symptom). */
export const FIXTURE_STEP_FAIL_MESSAGE = "FIXTURE: a canned wrong result for this step. Your code was not run.";

/**
 * A canned step run (a drill on a step id: Tweak, Fix, Write) in the real shape: the case-0 replay of a handoff 1 run, and
 * a verdict of the two checks the engine writes, `completes` and `matches-goal`, over 3 cases. Nothing was judged.
 */
export async function stepReply(passes: boolean, submission: RunSubmissionV2, runId: string): Promise<RunResponseV2> {
  const drill = await drillVerdict("passFirstSprout");
  const verdict = {
    ...(drill as JsonObject),
    passed: passes,
    checks: [
      { id: "completes", passed: true, message: null },
      { id: "matches-goal", passed: passes, message: passes ? null : FIXTURE_STEP_FAIL_MESSAGE },
    ],
    cases: { passed: passes ? 3 : 1, total: 3 },
  };
  const base = await legacyBase("okMix", submission, runId, verdict);
  return finished({ ...base, status: "ok", diagnostics: [] }, submission, runId, "step run");
}

/** A canned step run whose program crashed in case 0: the crash's run part, and a verdict whose first check failed. */
export async function stepCrashReply(submission: RunSubmissionV2, runId: string): Promise<RunResponseV2> {
  const drill = await drillVerdict("passFirstSprout");
  const verdict = {
    ...(drill as JsonObject),
    passed: false,
    checks: [
      { id: "completes", passed: false, message: FIXTURE_STEP_FAIL_MESSAGE },
      { id: "matches-goal", passed: false, message: FIXTURE_STEP_FAIL_MESSAGE },
    ],
    cases: { passed: 0, total: 3 },
  };
  return runtimeErrorReply(submission, runId, verdict);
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
  const base = await legacyBase("gateError", submission, runId);
  const diagnostics = base.diagnostics.map((diagnostic) => reanchorDiagnostic(diagnostic, file));
  return finished({ ...base, diagnostics }, submission, runId, "gateError");
}

async function runtimeErrorReply(submission: RunSubmissionV2, runId: string, verdict: unknown = null): Promise<RunResponseV2> {
  const file = firstFile(submission, "runtime-error");
  const base = await legacyBase("runtimeError", submission, runId, verdict);
  const { run } = base;
  if (run === null || run.runtimeError === null) throw new FixtureReplyError("runtimeError", "has no runtime error");
  const moved = { ...run, runtimeError: reanchorRuntimeError(run.runtimeError, file) };
  return finished({ ...base, run: moved, verdict }, submission, runId, "runtimeError");
}

async function timeLimitReply(submission: RunSubmissionV2, runId: string): Promise<RunResponseV2> {
  return finished(await legacyBase("timeLimit", submission, runId), submission, runId, "timeLimit");
}

/** The run API's own answers, which no engine writes: no ids, no run, one positionless diagnostic. */
export function cannedServerReply(status: "runner_busy" | "infra_error"): RunResponseV2 {
  const meta = { engineHash: NO_ENGINE, elapsedMs: 0 };
  if (status === "infra_error") return infraError(INFRA_RUNNER, INFRA_ERROR_MESSAGE, meta);
  return { ...infraError(FIXTURE_CODE, RUNNER_BUSY_MESSAGE, meta), status };
}

function unknownOutcome(outcome: never): never {
  throw new Error(`unknown fixture outcome: ${String(outcome)}`);
}

/**
 * The canned reply an engine would write for `outcome`, never a real envelope, checked by parseEnvelope.
 * Rejects with FixtureReplyError when a source is broken or parseEnvelope refuses the reply.
 */
export async function cannedEngineReply(
  outcome: CannedEngineOutcome,
  submission: RunSubmissionV2,
  runId: string,
): Promise<RunResponseV2> {
  switch (outcome) {
    case "pass":
      return withVerdict("okMix", passVerdictSource(submission.objectiveId), submission, runId);
    case "fail":
      return withVerdict("okMix", "failFirstSproutStarter", submission, runId);
    case "runtime-error":
      return runtimeErrorReply(submission, runId);
    case "time-limit":
      return timeLimitReply(submission, runId);
    case "gate-error":
      return gateReply(submission, runId);
    case "frames-truncated":
      return withVerdict("framesTruncated", passVerdictSource(submission.objectiveId), submission, runId);
    default:
      return unknownOutcome(outcome);
  }
}

/**
 * The reply for `outcome`, a new object every call: a real envelope where the objective has one, else the
 * canned reply. Rejects with FixtureReplyError when a source is broken or parseEnvelope refuses the reply;
 * the controller then answers infra_error.
 */
export async function buildFixtureReply(
  outcome: FixtureOutcome,
  submission: RunSubmissionV2,
  runId: string,
): Promise<RunResponseV2> {
  if (outcome === "pass" || outcome === "fail") {
    const real = await realEnvelopeReply(outcome, submission, runId);
    if (real !== null) return real;
  }
  if (outcome === "runner-busy") return cannedServerReply("runner_busy");
  if (outcome === "infra-error") return cannedServerReply("infra_error");
  return cannedEngineReply(outcome, submission, runId);
}
