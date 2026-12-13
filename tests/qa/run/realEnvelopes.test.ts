// @vitest-environment node
import { describe, expect, it } from "vitest";
import firstSproutReference from "@/fixtures/engine/backend/envelopes/first-sprout.reference.json";
import firstSproutStarter from "@/fixtures/engine/backend/envelopes/first-sprout.starter.json";
import harvestReference from "@/fixtures/engine/backend/envelopes/harvest-til-done.reference.json";
import harvestStarter from "@/fixtures/engine/backend/envelopes/harvest-til-done.starter.json";
import splitReference from "@/fixtures/engine/backend/envelopes/split-the-harvest.reference.json";
import splitStarter from "@/fixtures/engine/backend/envelopes/split-the-harvest.starter.json";
import sweepReference from "@/fixtures/engine/backend/envelopes/sweep-the-field.reference.json";
import sweepStarter from "@/fixtures/engine/backend/envelopes/sweep-the-field.starter.json";
import {
  hasReplayStart,
  isPassing,
  parseEnvelope,
  toRunRequest,
  type RunResponseV2,
  type RunSubmissionV2,
  type VisibleCall,
  type Wrapper,
} from "@/lib/ui/runTypes";

/**
 * Backend's handoff 4 envelopes (fixtures/engine/backend/envelopes, engineHash 8291dc1719ff0b6d) through
 * the real contract's parseEnvelope, the check the server runs on an engine's stdout, and the facts its
 * README states. They replace handoff 3's, which lack run.call and no longer parse.
 */

interface Echo {
  readonly runId: string;
  readonly objectiveId: string;
}

const ENGINE_HASH = "8291dc1719ff0b6d";
const SPLIT_CALL: VisibleCall = { method: "fullBaskets", args: ["401", "1"], returned: "401", expected: "401" };

const REAL = [
  { name: "first-sprout.reference", envelope: firstSproutReference, passed: true, cases: [20, 20], frames: 7, call: null },
  { name: "first-sprout.starter", envelope: firstSproutStarter, passed: false, cases: [0, 20], frames: 3, call: null },
  { name: "harvest-til-done.reference", envelope: harvestReference, passed: true, cases: [24, 24], frames: 20, call: null },
  { name: "harvest-til-done.starter", envelope: harvestStarter, passed: false, cases: [0, 24], frames: 2, call: null },
  { name: "split-the-harvest.reference", envelope: splitReference, passed: true, cases: [24, 24], frames: 1, call: SPLIT_CALL },
  {
    name: "split-the-harvest.starter",
    envelope: splitStarter,
    passed: false,
    cases: [3, 24],
    frames: 1,
    call: { ...SPLIT_CALL, returned: "0" },
  },
  { name: "sweep-the-field.reference", envelope: sweepReference, passed: true, cases: [20, 20], frames: 46, call: null },
] as const;

const OTHER_RUN_ID = "AAAAAAAAAAAAAAAAAAAAAAAA";
/** One character past the cap and its marker (contract MAX_CALL_RETURNED_CHARS 1,000 plus "…"). */
const OVERLONG_RETURN = "9".repeat(1_002);

/** split-the-harvest is a whole-file objective; the other three are strategy bodies. */
const wrapperOf = (objectiveId: string): Wrapper => (objectiveId === "split-the-harvest" ? "none" : "strategy-body");

function submissionFor(objectiveId: string): RunSubmissionV2 {
  return { v: 2, mode: "run", objectiveId, wrapper: wrapperOf(objectiveId), files: [{ name: "Strategy.java", content: "" }], save: null };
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

describe("the eight real envelopes", () => {
  it.each([...REAL.map((real) => real.envelope), sweepStarter])("$objectiveId ($status) passes parseEnvelope as it is", (envelope) => {
    const response = accepted(envelope);
    expect(response).toEqual(envelope);
    expect(response.meta.engineHash).toBe(ENGINE_HASH);
  });

  it.each(REAL)("$name: ok, verdict and cases as the README states, $frames frames, start first, call last", (real) => {
    const response = accepted(real.envelope);
    expect(response.status).toBe("ok");
    expect(response.verdict?.passed).toBe(real.passed);
    expect(response.verdict?.cases).toEqual({ passed: real.cases[0], total: real.cases[1] });
    expect(isPassing(response)).toBe(real.passed);
    expect(response.run?.frames).toHaveLength(real.frames);
    expect(response.run?.frameCount).toBe(real.frames);
    expect(response.run !== null && hasReplayStart(response.run)).toBe(true);
    const keys = Object.keys(response.run ?? {});
    expect([keys[0], keys[keys.length - 1]]).toEqual(["start", "call"]);
    expect(response.run?.call).toEqual(real.call);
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
  const withoutCall = Object.fromEntries(Object.entries(reference.run).filter(([key]) => key !== "call"));

  it("whose runId is not the request's", () => {
    expect(refusal(reference, OTHER_RUN_ID)).toMatch(/runId/);
  });

  it.each([
    ["a run without its start", { ...reference, run: { ...reference.run, start: undefined } }, /lacks the key "start"/],
    ["a run part without its call (handoff 3's shape)", { ...reference, run: withoutCall }, /lacks the key "call"/],
    ["a call whose return value is over the cap", { ...reference, run: { ...reference.run, call: { ...SPLIT_CALL, returned: OVERLONG_RETURN } } }, /returned/],
    ["a dropped frame", { ...reference, run: { ...reference.run, frames: reference.run.frames.slice(1) } }, /framesTruncated/],
    ["a verdict that disagrees with its checks", { ...reference, verdict: { ...reference.verdict, passed: false } }, /disagrees/],
    ["a foreign engineHash", { ...reference, meta: { ...reference.meta, engineHash: "fixture" } }, /engineHash/],
  ])("with %s", (_case, copy, message) => {
    expect(refusal(copy)).toMatch(message);
  });
});
