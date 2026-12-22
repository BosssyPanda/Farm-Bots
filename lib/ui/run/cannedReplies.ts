/**
 * The engine replies the FIXTURE transport (fixtureTransport.ts) answers with. Where backend's handoff 4
 * has a real envelope (first-sprout, harvest-til-done, split-the-harvest, sweep-the-field), "pass" is the
 * reference solution's and "fail" the starter's, byte for byte but for the runId. Every other objective
 * and outcome gets a canned reply in the real shape: the runs come from fixtureReplies.ts (handoff 1 runs,
 * handoff 2 verdicts), compile-error is built here on line 1 of the first file, and memory-limit is the
 * runner contract's own exit-3 response. A whole-file objective's canned call names the first public
 * method of its catalog starter, with placeholder values; strategy bodies and the free plot carry a null
 * call, and the free plot (an objective outside the catalog) no verdict. Every reply passes the contract's
 * parseEnvelope before it leaves. Dev pages only from the cutover on.
 */
import type { CatalogObjective } from "@/fixtures/engine/first-pass/types";
import {
  ENGINE_EXIT,
  interpretEngineExit,
  toRunRequest,
  type Diagnostic,
  type RunResponseV2,
  type RunSubmissionV2,
  type VisibleCall,
} from "@/lib/ui/runTypes";
import { FixtureReplyError, cannedEngineReply, checked, realEnvelopeReply, reanchorDiagnostic, stepCrashReply, stepReply } from "./fixtureReplies";
import { COMPILE_ERROR_MESSAGE } from "./strings";

/** The outcomes an engine run can end with (the transport adds network-error and server-error). */
export type EngineOutcome = "pass" | "fail" | "compile-error" | "runtime-error" | "time-limit" | "memory-limit" | "gate-error";
/** "real": backend's envelope for this objective; "canned": built in the real shape. */
export type FixtureReplySource = "real" | "canned";

export interface EngineReply {
  readonly response: RunResponseV2;
  readonly source: FixtureReplySource;
}

/** meta.engineHash of the replies built here: handoff 1's engine, whose runs the canned replies replay. */
export const CANNED_ENGINE_HASH = "6b123dcf32b97d19";
/** Nothing ran for a reply built here. */
const CANNED_ELAPSED_MS = 0;
/** javac's message key for "cannot find symbol" (contract Diagnostic.code). */
const JAVAC_CANNOT_FIND_SYMBOL = "compiler.err.cant.resolve.location";
/** Past any line's end: reanchorDiagnostic clamps it to the column after the line's last character. */
const PAST_LINE_END = Number.MAX_SAFE_INTEGER;
const VOID = "void";
/** A public method's declaration: return type, name and parameter list (classes excluded). */
const SIGNATURE = /public\s+(?!class\b)([\w<>[\]]+(?:\s*\[\s*\])*)\s+(\w+)\s*\(([^)]*)\)/;
/** A parameter's trailing name ("int[] prices" keeps "int[]"). */
const PARAMETER_NAME = /\s+\w+$/;
/** One placeholder Java source literal per type the whole-file starters use (contract VisibleCall). */
const PLACEHOLDERS: Readonly<Record<string, string>> = {
  int: "1",
  double: "1.0",
  boolean: "true",
  String: '"wheat"',
  "int[]": "{1, 2, 3}",
  "String[]": '{"wheat", "corn"}',
  "int[][]": "{{1, 2}, {3}}",
  Ledger: "ledger",
  Shelf: "shelf",
};
/** Whether the visible call returned: pass and fail runs finished it; a crash stopped inside it. */
const CALL_RETURNED: Readonly<Record<"pass" | "fail" | "runtime-error" | "time-limit", boolean>> = {
  pass: true,
  fail: true,
  "runtime-error": false,
  "time-limit": false,
};

function placeholder(objectiveId: string, type: string): string {
  const literal = PLACEHOLDERS[type.replace(/\s+/g, "")];
  if (literal === undefined) throw new FixtureReplyError(objectiveId, `its starter uses a type with no placeholder: ${type}`);
  return literal;
}

/**
 * A whole-file objective's FIXTURE call: the first public method of its catalog starter, one placeholder
 * per argument, and a placeholder return value unless the method is void or did not return. No expected
 * value: a FIXTURE reply has no right answer to show (contract VisibleCall.expected, null).
 */
export function fixtureCall(objective: CatalogObjective, returned: boolean): VisibleCall {
  const match = SIGNATURE.exec(objective.starter.map((file) => file.content).join("\n"));
  if (match === null) throw new FixtureReplyError(objective.id, "its starter declares no public method");
  const [, returnType, method, parameters] = match;
  const types = parameters.trim() === "" ? [] : parameters.split(",").map((parameter) => parameter.trim().replace(PARAMETER_NAME, ""));
  return {
    method,
    args: types.map((type) => placeholder(objective.id, type)),
    returned: returned && returnType !== VOID ? placeholder(objective.id, returnType) : null,
    expected: null,
  };
}

/** Only a whole-file objective's run of a whole file calls one of the player's methods (contract run.call). */
function callFor(objective: CatalogObjective | undefined, submission: RunSubmissionV2, returned: boolean): VisibleCall | null {
  if (objective === undefined || objective.wrapper !== "none" || submission.wrapper !== "none") return null;
  return fixtureCall(objective, returned);
}

async function cannedRun(
  outcome: keyof typeof CALL_RETURNED,
  submission: RunSubmissionV2,
  runId: string,
  objective: CatalogObjective | undefined,
): Promise<RunResponseV2> {
  const reply = await cannedEngineReply(outcome, submission, runId);
  const run = reply.run === null ? null : { ...reply.run, call: callFor(objective, submission, CALL_RETURNED[outcome]) };
  const verdict = objective === undefined ? null : reply.verdict;
  return checked({ ...reply, run, verdict }, submission, runId, `canned ${outcome}`);
}

/** javac refusing line 1 of the first file, the whole line marked. */
function compileErrorReply(submission: RunSubmissionV2, runId: string): RunResponseV2 {
  const file = submission.files[0];
  if (file === undefined) throw new FixtureReplyError("canned compile-error", "the submission has no file to place it in");
  const at: Diagnostic = {
    code: JAVAC_CANNOT_FIND_SYMBOL,
    file: file.name,
    line: 1,
    col: 1,
    endLine: 1,
    endCol: PAST_LINE_END,
    message: COMPILE_ERROR_MESSAGE,
  };
  const reply = {
    v: 2,
    runId,
    objectiveId: submission.objectiveId,
    status: "compile_error",
    diagnostics: [reanchorDiagnostic(at, file)],
    run: null,
    verdict: null,
    meta: { engineHash: CANNED_ENGINE_HASH, elapsedMs: CANNED_ELAPSED_MS, frameBytes: 0 },
  };
  return checked(reply, submission, runId, "canned compile-error");
}

/** The runner's own memory_limit: the JVM exits 3 after the marker line (contract interpretEngineExit). */
function memoryLimitReply(submission: RunSubmissionV2, runId: string): RunResponseV2 {
  const exit = { code: ENGINE_EXIT.OUT_OF_MEMORY, signal: null, stdout: "", markerSeen: true };
  const context = { request: toRunRequest(submission, runId), engineHash: CANNED_ENGINE_HASH, elapsedMs: CANNED_ELAPSED_MS };
  return checked(interpretEngineExit(exit, context), submission, runId, "canned memory-limit");
}

async function cannedReply(
  outcome: EngineOutcome,
  submission: RunSubmissionV2,
  runId: string,
  objective: CatalogObjective | undefined,
): Promise<RunResponseV2> {
  // A step run (a drill on a step id) has no catalog objective: its pass and fail carry the step's own verdict.
  if (submission.mode === "drill" && (outcome === "pass" || outcome === "fail")) return stepReply(outcome === "pass", submission, runId);
  if (submission.mode === "drill" && outcome === "runtime-error") return stepCrashReply(submission, runId);
  switch (outcome) {
    case "compile-error":
      return compileErrorReply(submission, runId);
    case "memory-limit":
      return memoryLimitReply(submission, runId);
    case "gate-error":
      return cannedEngineReply("gate-error", submission, runId);
    default:
      return cannedRun(outcome, submission, runId, objective);
  }
}

/**
 * The engine reply for `outcome`, a new object every call. Rejects with FixtureReplyError when a source is
 * broken, a starter has no method to call, or parseEnvelope refuses the reply.
 */
export async function engineReply(
  outcome: EngineOutcome,
  submission: RunSubmissionV2,
  runId: string,
  objective: CatalogObjective | undefined,
): Promise<EngineReply> {
  if (outcome === "pass" || outcome === "fail") {
    const real = await realEnvelopeReply(outcome, submission, runId);
    if (real !== null) return { response: real, source: "real" };
  }
  return { response: await cannedReply(outcome, submission, runId, objective), source: "canned" };
}
