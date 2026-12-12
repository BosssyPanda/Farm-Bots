// @vitest-environment node
import { describe, expect, it } from "vitest";
import firstSproutReference from "@/fixtures/engine/run-v2/envelopes/first-sprout.reference.json";
import firstSproutStarter from "@/fixtures/engine/run-v2/envelopes/first-sprout.starter.json";
import harvestReference from "@/fixtures/engine/run-v2/envelopes/harvest-til-done.reference.json";
import harvestStarter from "@/fixtures/engine/run-v2/envelopes/harvest-til-done.starter.json";
import sweepReference from "@/fixtures/engine/run-v2/envelopes/sweep-the-field.reference.json";
import sweepStarter from "@/fixtures/engine/run-v2/envelopes/sweep-the-field.starter.json";
import {
  hasReplayStart,
  isPassing,
  parseEnvelope,
  toRunRequest,
  type RunResponseV2,
  type RunSubmissionV2,
} from "@/lib/ui/runTypes";

/**
 * Backend's handoff 3 envelopes (fixtures/engine/run-v2/envelopes, engineHash 0b914161f70ce0fa) through
 * the real contract's parseEnvelope, the check the server runs on an engine's stdout, and the facts its
 * README states.
 */

interface Echo {
  readonly runId: string;
  readonly objectiveId: string;
}

const REAL = [
  { name: "first-sprout.reference", envelope: firstSproutReference, passed: true, cases: [20, 20], frames: 7 },
  { name: "first-sprout.starter", envelope: firstSproutStarter, passed: false, cases: [0, 20], frames: 3 },
  { name: "harvest-til-done.reference", envelope: harvestReference, passed: true, cases: [24, 24], frames: 20 },
  { name: "harvest-til-done.starter", envelope: harvestStarter, passed: false, cases: [0, 24], frames: 2 },
  { name: "sweep-the-field.reference", envelope: sweepReference, passed: true, cases: [20, 20], frames: 46 },
] as const;

const OTHER_RUN_ID = "AAAAAAAAAAAAAAAAAAAAAAAA";

function submissionFor(objectiveId: string): RunSubmissionV2 {
  return { v: 2, mode: "run", objectiveId, wrapper: "strategy-body", files: [{ name: "Strategy.java", content: "" }], save: null };
}

/** What the server does with an engine's stdout: one JSON line, checked against the request it ran. */
function check(candidate: unknown, echo: Echo, runId = echo.runId) {
  return parseEnvelope(`${JSON.stringify(candidate)}\n`, toRunRequest(submissionFor(echo.objectiveId), runId));
}

function accepted(envelope: Echo): RunResponseV2 {
  const result = check(envelope, envelope);
  if (!result.ok) throw new Error(result.message);
  return result.value;
}

function refusal(candidate: unknown, runId?: string): string {
  const result = check(candidate, firstSproutReference, runId);
  if (result.ok) throw new Error("expected parseEnvelope to refuse the copy");
  return result.message;
}

describe("the six real envelopes", () => {
  it.each([...REAL.map((real) => real.envelope), sweepStarter])("$objectiveId ($status) passes parseEnvelope as it is", (envelope) => {
    expect(accepted(envelope)).toEqual(envelope);
  });

  it.each(REAL)("$name: ok, verdict and cases as the README states, $frames frames, a usable start", (real) => {
    const response = accepted(real.envelope);
    expect(response.status).toBe("ok");
    expect(response.verdict?.passed).toBe(real.passed);
    expect(response.verdict?.cases).toEqual({ passed: real.cases[0], total: real.cases[1] });
    expect(isPassing(response)).toBe(real.passed);
    expect(response.run?.frames).toHaveLength(real.frames);
    expect(response.run?.frameCount).toBe(real.frames);
    expect(response.run !== null && hasReplayStart(response.run)).toBe(true);
    expect(Object.keys(response.run ?? {})[0]).toBe("start");
  });

  it("sweep-the-field.starter: a gate_error with requires-nested-loop, no run and no verdict", () => {
    const response = accepted(sweepStarter);
    expect(response.status).toBe("gate_error");
    expect(response.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(["requires-nested-loop"]);
    expect(response.run).toBeNull();
    expect(response.verdict).toBeNull();
    expect(isPassing(response)).toBe(false);
  });
});

describe("parseEnvelope refuses a broken copy", () => {
  const reference = firstSproutReference;

  it("whose runId is not the request's", () => {
    expect(refusal(reference, OTHER_RUN_ID)).toMatch(/runId/);
  });

  it.each([
    ["a run without its start", { ...reference, run: { ...reference.run, start: undefined } }, /lacks the key "start"/],
    ["a dropped frame", { ...reference, run: { ...reference.run, frames: reference.run.frames.slice(1) } }, /framesTruncated/],
    ["a verdict that disagrees with its checks", { ...reference, verdict: { ...reference.verdict, passed: false } }, /disagrees/],
    ["a foreign engineHash", { ...reference, meta: { ...reference.meta, engineHash: "fixture" } }, /engineHash/],
  ])("with %s", (_case, copy, message) => {
    expect(refusal(copy)).toMatch(message);
  });
});
