import harvestReference from "@/fixtures/engine/backend/envelopes/harvest-til-done.reference.json";
import { hasReplayStart, parseEnvelope, toRunRequest, type ReplayRunPart, type RunSubmissionV2 } from "@/lib/ui/runTypes";

/**
 * Backend's real harvest-til-done reply (FIXTURE from handoff 3: the reference solution, 20 frames on 8 x 3),
 * through the real contract's parseEnvelope and [qa]'s start check: the run exactly as the session store
 * holds it in StageReplay.
 */
export function realHarvestRun(): ReplayRunPart {
  const submission: RunSubmissionV2 = {
    v: 2,
    mode: "run",
    objectiveId: harvestReference.objectiveId,
    wrapper: "strategy-body",
    files: [{ name: "Strategy.java", content: "" }],
    save: null,
  };
  const parsed = parseEnvelope(`${JSON.stringify(harvestReference)}\n`, toRunRequest(submission, harvestReference.runId));
  if (!parsed.ok) throw new Error(parsed.message);
  const { run } = parsed.value;
  if (run === null || !hasReplayStart(run)) throw new Error("the real harvest-til-done reply carries a replay start");
  return run;
}

/** The frame count of that reply, as backend's README for handoff 3 states it. */
export const REAL_HARVEST_FRAMES = 20;
