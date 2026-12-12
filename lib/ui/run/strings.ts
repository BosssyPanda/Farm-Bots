/**
 * DRAFT copy for the fixture run kit (brief-common rule 8): not approved yet; the founder approves the
 * copy deck later. Short and plain.
 */
import type { VisibleCall } from "@/lib/ui/runTypes";
import type { FixtureReplySource } from "./cannedReplies";
import type { FixtureOutcome } from "./fixtureReplies";
import type { FixtureRunOutcome } from "./fixtureTransport";

/** DRAFT. Shown on every run the FixtureRunController answers, so a canned reply never passes for a real one. */
export const FIXTURE_RUN_LABEL = "FIXTURE RUN: a canned reply. Your code was not run.";

/** DRAFT. The choices of the run bar's FIXTURE control. */
export const FIXTURE_OUTCOME_NAMES: Readonly<Record<FixtureOutcome, string>> = {
  pass: "Pass",
  fail: "Fail",
  "runtime-error": "Runtime error",
  "time-limit": "Time limit",
  "gate-error": "Gate error",
  "frames-truncated": "Long run, replay cut short",
  "runner-busy": "Runner busy",
  "infra-error": "Server error",
};

/** DRAFT. runner_busy: every run slot of the server is busy. */
export const RUNNER_BUSY_MESSAGE = "Every run slot is busy. Try again in a moment.";

/** DRAFT. infra_error: a failure on the server side, never the player's code. */
export const INFRA_ERROR_MESSAGE = "Something went wrong on our side, not in your code. Try again.";

/** DRAFT. The choices of the FIXTURE control once play runs on the kit (lib/ui/run/kit.ts). */
export const FIXTURE_RUN_OUTCOME_NAMES: Readonly<Record<FixtureRunOutcome, string>> = {
  pass: "Pass",
  fail: "Fail",
  "compile-error": "Compile error",
  "runtime-error": "Runtime error",
  "time-limit": "Time limit",
  "memory-limit": "Memory limit",
  "gate-error": "Gate error",
  "network-error": "No connection",
  "server-error": "Server down (503)",
};

/** DRAFT. The canned compile error's message, shown on line 1 of the first file. */
export const COMPILE_ERROR_MESSAGE = "FIXTURE: a canned compile error on line 1. Your code was not compiled.";

/** DRAFT. What a FIXTURE reply is, shown beside FIXTURE_RUN_LABEL. */
export function fixtureReplyLabel(reply: {
  readonly objectiveId: string;
  readonly outcome: FixtureRunOutcome;
  readonly source: FixtureReplySource;
  readonly call: VisibleCall | null;
}): string {
  const name = FIXTURE_RUN_OUTCOME_NAMES[reply.outcome];
  if (reply.source === "real") {
    const solution = reply.outcome === "pass" ? "reference solution" : "starter code";
    return `FIXTURE: backend's real "${name}" reply for ${reply.objectiveId}, from its ${solution}.`;
  }
  const call = reply.call === null ? "" : ` The call to ${reply.call.method} is made up: the name comes from the starter, the values are placeholders.`;
  return `FIXTURE: a canned "${name}" reply for ${reply.objectiveId}.${call}`;
}

/** DRAFT. The canned lost connection. */
export const NETWORK_ERROR_LABEL = "FIXTURE: a canned lost connection. No request reached a server.";
/** DRAFT. The canned unavailable server. */
export const SERVER_ERROR_LABEL = "FIXTURE: a canned 503 answer from the server.";
/** DRAFT. A request the run API's own check refused. */
export const REQUEST_REFUSED_LABEL = "FIXTURE: the request was refused before any run, as the server would.";
/** DRAFT. A canned reply that could not be built (the kit's error list says why). */
export const BUILD_FAILED_LABEL = "FIXTURE: the canned reply could not be built.";

/** DRAFT. The infra_error message when a canned reply could not be built. */
export function buildFailedMessage(detail: string): string {
  return `The FIXTURE reply could not be built: ${detail}`;
}
