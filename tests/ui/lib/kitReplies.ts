/**
 * Backend's real run envelopes (FIXTURE, handoff 4; each has a sidecar in fixtures/engine/backend/envelopes),
 * parsed through the real contract, for the kit view model and editor tests. Synthetic statuses are built by
 * patching one of these, so every reply keeps the real envelope's shape.
 */
import firstSproutReference from "@/fixtures/engine/backend/envelopes/first-sprout.reference.json";
import firstSproutStarter from "@/fixtures/engine/backend/envelopes/first-sprout.starter.json";
import harvestReference from "@/fixtures/engine/backend/envelopes/harvest-til-done.reference.json";
import harvestStarter from "@/fixtures/engine/backend/envelopes/harvest-til-done.starter.json";
import splitReference from "@/fixtures/engine/backend/envelopes/split-the-harvest.reference.json";
import splitStarter from "@/fixtures/engine/backend/envelopes/split-the-harvest.starter.json";
import sweepStarter from "@/fixtures/engine/backend/envelopes/sweep-the-field.starter.json";
import { getObjective } from "@/lib/ui/content";
import {
  parseEnvelope,
  toRunRequest,
  type RunDone,
  type RunResponseV2,
  type RunRunning,
  type RunSubmissionV2,
  type SourceFileV2,
} from "@/lib/ui/runTypes";

const REAL_REPLIES = {
  firstSproutReference,
  firstSproutStarter,
  harvestReference,
  harvestStarter,
  splitReference,
  splitStarter,
  sweepStarter,
} as const;

export type RealReplyName = keyof typeof REAL_REPLIES;

/** A run of the objective: its starter files unless `files` is given. */
export function submissionFor(objectiveId: string, files?: readonly SourceFileV2[]): RunSubmissionV2 {
  const objective = getObjective(objectiveId);
  return {
    v: 2,
    mode: "run",
    objectiveId,
    wrapper: objective.wrapper,
    files: files ?? objective.starter.map(({ name, content }) => ({ name, content })),
    save: null,
  };
}

/** One real envelope, through the contract's own parser. */
export function realResponse(name: RealReplyName): RunResponseV2 {
  const raw = REAL_REPLIES[name];
  const parsed = parseEnvelope(`${JSON.stringify(raw)}\n`, toRunRequest(submissionFor(raw.objectiveId), raw.runId));
  if (!parsed.ok) throw new Error(`${name}: ${parsed.message}`);
  return parsed.value;
}

export function doneWith(response: RunResponseV2, submission: RunSubmissionV2): RunDone {
  return { phase: "done", submission, response, saveCommitted: response.status === "ok", reward: null };
}

/** The controller's done state for a real envelope, as if `files` had been sent. */
export function realDone(name: RealReplyName, files?: readonly SourceFileV2[]): RunDone {
  const response = realResponse(name);
  if (response.objectiveId === null) throw new Error(`${name} echoes no objective`);
  return doneWith(response, submissionFor(response.objectiveId, files));
}

export function runningWith(submission: RunSubmissionV2): RunRunning {
  return { phase: "running", submission, startedAt: 0, elapsedMs: () => 0 };
}
