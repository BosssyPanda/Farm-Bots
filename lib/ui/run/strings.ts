/**
 * DRAFT copy for the fixture run kit (brief-common rule 8): not approved yet; the founder approves the
 * copy deck later. Short and plain.
 */
import type { FixtureOutcome } from "./fixtureReplies";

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
