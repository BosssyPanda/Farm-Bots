// @vitest-environment node
import { describe, expect, it } from "vitest";
import okMix from "@/fixtures/engine/handoff1/1-ok-mix.json";
import runtimeError from "@/fixtures/engine/handoff1/3-runtime-error.json";
import timeLimit from "@/fixtures/engine/handoff1/4-time-limit.json";
import framesTruncated from "@/fixtures/engine/handoff1/5-frames-truncated.json";
import gateError from "@/fixtures/engine/handoff1/6-gate-error.json";
import drillFail from "@/fixtures/engine/handoff2/drill-fail-first-sprout-starter.json";
import drillPass from "@/fixtures/engine/handoff2/drill-pass-first-sprout.json";
import drillPassHarvest from "@/fixtures/engine/handoff2/drill-pass-harvest-til-done.json";
import firstSproutReference from "@/fixtures/engine/backend/envelopes/first-sprout.reference.json";
import firstSproutStarter from "@/fixtures/engine/backend/envelopes/first-sprout.starter.json";
import harvestReference from "@/fixtures/engine/backend/envelopes/harvest-til-done.reference.json";
import harvestStarter from "@/fixtures/engine/backend/envelopes/harvest-til-done.starter.json";
import splitReference from "@/fixtures/engine/backend/envelopes/split-the-harvest.reference.json";
import splitStarter from "@/fixtures/engine/backend/envelopes/split-the-harvest.starter.json";
import sweepReference from "@/fixtures/engine/backend/envelopes/sweep-the-field.reference.json";
import sweepStarter from "@/fixtures/engine/backend/envelopes/sweep-the-field.starter.json";
import {
  FIXTURE_OUTCOMES,
  FixtureReplyError,
  buildFixtureReply,
  checked,
  reanchorDiagnostic,
  reanchorRuntimeError,
  type FixtureOutcome,
} from "@/lib/ui/run/fixtureReplies";
import { INFRA_ERROR_MESSAGE, RUNNER_BUSY_MESSAGE } from "@/lib/ui/run/strings";
import {
  FREE_PLOT_START,
  isPassing,
  parseEnvelope,
  toRunRequest,
  utf8Length,
  type RunResponseV2,
  type RunStatus,
  type RunSubmissionV2,
} from "@/lib/ui/runTypes";

/**
 * lib/ui/run/fixtureReplies.ts: one labelled reply per FIXTURE outcome in the real contract's shape.
 * first-sprout, harvest-til-done, split-the-harvest and sweep-the-field answer pass and fail with backend's
 * handoff 4 envelopes; every other reply is built from the handoff 1 run envelopes and handoff 2 drill
 * verdicts, its run part ending with a null call.
 */

/** Two lines, of 17 and 24 characters. */
const TWO_LINES = "drone.moveEast();\ndrone.plant(Crop.WHEAT);";
/** An objective without real envelopes, so every outcome gets its canned reply. */
const CANNED = "find-the-crop";
const SUBMISSION: RunSubmissionV2 = {
  v: 2,
  mode: "run",
  objectiveId: CANNED,
  wrapper: "strategy-body",
  files: [{ name: "Strategy.java", content: TWO_LINES }],
  save: null,
};
const TWO_FILES = [
  { name: "Farmer.java", content: TWO_LINES },
  { name: "Strategy.java", content: "public class Strategy {}" },
];
/** A runId in the server's format: 24 base64url characters. */
const RUN_ID = "FIXTUREfixtureFIXTURE_07";
const RUN_KEY_ORDER = [
  "start",
  "frames",
  "frameCount",
  "framesTruncated",
  "ticks",
  "ops",
  "tickLimit",
  "stdout",
  "stdoutTruncated",
  "runtimeError",
  "watchNamesDropped",
  "call",
];
const build = (outcome: FixtureOutcome, submission: RunSubmissionV2 = SUBMISSION) =>
  buildFixtureReply(outcome, submission, RUN_ID);

/** The server's check of an engine's stdout, run again on a reply. */
function engineCheck(reply: RunResponseV2, submission: RunSubmissionV2 = SUBMISSION): boolean {
  return parseEnvelope(`${JSON.stringify(reply)}\n`, toRunRequest(submission, RUN_ID)).ok;
}

/** A handoff 1 run in the real shape: the free plot's start first, an end frame with the shelf, zero ops (the free plot has no shelf or ledger), a null call last. */
function upgraded<R extends { readonly frames: ReadonlyArray<{ readonly a: string }> }>(run: R) {
  return {
    start: FREE_PLOT_START,
    ...run,
    frames: run.frames.map((frame) => (frame.a === "end" ? { ...frame, shelf: null } : frame)),
    ops: { compares: 0, swaps: 0, probes: 0 },
    call: null,
  };
}

const EXPECTED: Readonly<Record<FixtureOutcome, { status: RunStatus; hasRun: boolean; verdict: "pass" | "fail" | null }>> =
  {
    pass: { status: "ok", hasRun: true, verdict: "pass" },
    fail: { status: "ok", hasRun: true, verdict: "fail" },
    "runtime-error": { status: "runtime_error", hasRun: true, verdict: null },
    "time-limit": { status: "time_limit", hasRun: true, verdict: null },
    "gate-error": { status: "gate_error", hasRun: false, verdict: null },
    "frames-truncated": { status: "ok", hasRun: true, verdict: "pass" },
    "runner-busy": { status: "runner_busy", hasRun: false, verdict: null },
    "infra-error": { status: "infra_error", hasRun: false, verdict: null },
  };
const ENGINE_OUTCOMES = FIXTURE_OUTCOMES.filter((outcome) => outcome !== "runner-busy" && outcome !== "infra-error");

describe("every outcome follows the contract rules", () => {
  it.each(FIXTURE_OUTCOMES)("%s: status, run, verdict and diagnostics", async (outcome) => {
    const reply = await build(outcome);
    const expected = EXPECTED[outcome];
    expect(reply.v).toBe(2);
    expect(reply.status).toBe(expected.status);
    expect(reply.run !== null).toBe(expected.hasRun);
    expect(reply.verdict === null ? null : reply.verdict.passed ? "pass" : "fail").toBe(expected.verdict);
    expect(isPassing(reply)).toBe(expected.verdict === "pass");
    expect(reply.run !== null && reply.run.runtimeError !== null).toBe(reply.status === "runtime_error");
    expect(reply.diagnostics.length > 0).toBe(reply.run === null);
  });

  it.each(ENGINE_OUTCOMES)("%s echoes the runId and objectiveId, starts on the free plot, and passes parseEnvelope", async (outcome) => {
    const reply = await build(outcome);
    expect(reply.runId).toBe(RUN_ID);
    expect(reply.objectiveId).toBe(CANNED);
    expect(engineCheck(reply)).toBe(true);
    if (reply.run === null) return;
    expect(Object.keys(reply.run)).toEqual(RUN_KEY_ORDER);
    expect(reply.run.start).toEqual(FREE_PLOT_START);
    expect(reply.run.start).not.toBe(FREE_PLOT_START);
    expect(reply.meta.frameBytes).toBe(utf8Length(JSON.stringify(reply.run.frames)));
  });

  it("infra-error is the run API's own answer: the contract's infra_error shape, code infra-runner", async () => {
    expect(await build("infra-error")).toEqual({
      v: 2,
      runId: null,
      objectiveId: null,
      status: "infra_error",
      diagnostics: [{ code: "infra-runner", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: INFRA_ERROR_MESSAGE }],
      run: null,
      verdict: null,
      meta: { engineHash: "", elapsedMs: 0, frameBytes: 0 },
    });
  });

  it("runner-busy is the run API's own answer too; its diagnostic code stays a labelled fixture", async () => {
    expect(await build("runner-busy")).toEqual({
      v: 2,
      runId: null,
      objectiveId: null,
      status: "runner_busy",
      diagnostics: [{ code: "fixture", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: RUNNER_BUSY_MESSAGE }],
      run: null,
      verdict: null,
      meta: { engineHash: "", elapsedMs: 0, frameBytes: 0 },
    });
  });
});

describe("the real envelopes (backend handoff 4)", () => {
  it.each([
    ["first-sprout", "pass", firstSproutReference],
    ["first-sprout", "fail", firstSproutStarter],
    ["harvest-til-done", "pass", harvestReference],
    ["harvest-til-done", "fail", harvestStarter],
    ["split-the-harvest", "pass", splitReference],
    ["split-the-harvest", "fail", splitStarter],
    ["sweep-the-field", "pass", sweepReference],
    ["sweep-the-field", "fail", sweepStarter],
  ] as const)("%s %s: the envelope byte for byte, with the minted runId", async (objectiveId, outcome, envelope) => {
    const wrapper = objectiveId === "split-the-harvest" ? "none" : "strategy-body";
    const reply = await build(outcome, { ...SUBMISSION, objectiveId, wrapper });
    expect(JSON.stringify(reply)).toBe(JSON.stringify({ ...envelope, runId: RUN_ID }));
    expect(envelope.runId).not.toBe(RUN_ID);
  });

  it("other outcomes for those objectives keep their canned replies on the free plot", async () => {
    const crash = await build("runtime-error", { ...SUBMISSION, objectiveId: "first-sprout" });
    expect(crash.status).toBe("runtime_error");
    expect(crash.run?.start).toEqual(FREE_PLOT_START);
    expect((await build("gate-error", { ...SUBMISSION, objectiveId: "sweep-the-field" })).diagnostics[0].code).toBe(
      gateError.diagnostics[0].code,
    );
  });

  it("refuses a reply that fails parseEnvelope with a FixtureReplyError naming its source", async () => {
    // A key outside the contract. (A drill reply with a run was the old example; since backend ed6c7bf a drill is a
    // lesson step's run and carries one.)
    const reply = await build("pass");
    const drifted = { ...reply, extra: true };
    const check = (): unknown => checked(drifted, SUBMISSION, reply.runId ?? RUN_ID, "test-source.json");
    expect(check).toThrow(FixtureReplyError);
    expect(check).toThrow(/^fixture reply test-source\.json: .*extra/);
  });
});

describe("the canned replies", () => {
  it("pass: 1-ok-mix's run in the real shape with drill-pass-first-sprout's verdict", async () => {
    const reply = await build("pass");
    expect(reply.run).toEqual(upgraded(okMix.run));
    expect(reply.verdict).toEqual(drillPass.verdict);
    expect(reply.meta).toEqual({ ...okMix.meta, frameBytes: utf8Length(JSON.stringify(reply.run?.frames)) });
    expect(reply.diagnostics).toEqual([]);
  });

  it("frames-truncated carries harvest-til-done's own verdict; fail carries the starter's, 0 of 20", async () => {
    const harvest = { ...SUBMISSION, objectiveId: "harvest-til-done" };
    expect((await build("frames-truncated", harvest)).verdict).toEqual(drillPassHarvest.verdict);
    const failed = await build("fail");
    expect(failed.run).toEqual(upgraded(okMix.run));
    expect(failed.verdict).toEqual(drillFail.verdict);
  });

  it("time-limit: envelope 4 in the real shape", async () => {
    const reply = await build("time-limit");
    expect(reply.run).toEqual(upgraded(timeLimit.run));
    expect(reply.diagnostics).toEqual(timeLimit.diagnostics);
  });

  it("frames-truncated: envelope 5's 5,000 of 5,754 frames with the pass verdict", async () => {
    const reply = await build("frames-truncated");
    expect(reply.run?.frames).toHaveLength(5000);
    expect(reply.run?.frameCount).toBe(5754);
    expect(reply.run?.framesTruncated).toBe(true);
    expect(reply.meta.engineHash).toBe(framesTruncated.meta.engineHash);
    expect(reply.verdict).toEqual(drillPass.verdict);
  });

  it.each(["pass", "fail", "runtime-error", "time-limit", "frames-truncated"] as const)(
    "%s for a method challenge (wrapper none) shows only the end frame",
    async (outcome) => {
      const method: RunSubmissionV2 = { ...SUBMISSION, wrapper: "none" };
      const reply = await build(outcome, method);
      expect(reply.run?.frames.map((frame) => frame.a)).toEqual(["end"]);
      expect(reply.run?.frameCount).toBe(1);
      expect(reply.run?.framesTruncated).toBe(false);
      expect(reply.meta.frameBytes).toBe(utf8Length(JSON.stringify(reply.run?.frames)));
      expect(engineCheck(reply, method)).toBe(true);
    },
  );

  it("runtime-error: envelope 3's exception moved onto the first file, line 7 clamped to 2", async () => {
    const reply = await build("runtime-error", { ...SUBMISSION, wrapper: "none", files: TWO_FILES });
    expect(reply.run?.runtimeError).toEqual({ ...runtimeError.run.runtimeError, file: "Farmer.java", line: 2 });
    expect(reply.run?.stdout).toBe(runtimeError.run.stdout);
  });
});

describe("gate-error", () => {
  it("re-anchors each diagnostic to the first file and clamps it inside a 2-line file", async () => {
    const reply = await build("gate-error", { ...SUBMISSION, wrapper: "none", files: TWO_FILES });
    expect(reply.diagnostics).toEqual([
      { ...gateError.diagnostics[0], file: "Farmer.java", line: 1, col: 16, endLine: 1, endCol: 18 },
      { ...gateError.diagnostics[1], file: "Farmer.java", line: 2, col: 5, endLine: 2, endCol: 16 },
    ]);
    expect(reply.meta).toEqual(gateError.meta);
  });

  it("keeps 0 as no position and clamps columns on short and empty lines", () => {
    const file = { name: "Strategy.java", content: "x\n" };
    const at = { code: "not-allowed", file: "Strategy.java", message: "m" };
    const none = reanchorDiagnostic({ ...at, file: null, line: 0, col: 0, endLine: 0, endCol: 0 }, file);
    expect(none).toEqual({ ...at, line: 0, col: 0, endLine: 0, endCol: 0 });
    const far = reanchorDiagnostic({ ...at, line: 1, col: 9, endLine: 7, endCol: 30 }, file);
    expect(far).toEqual({ ...at, line: 1, col: 2, endLine: 2, endCol: 1 });
  });

  it("refuses a submission without files instead of guessing a file", async () => {
    await expect(build("gate-error", { ...SUBMISSION, files: [] })).rejects.toThrow(/first file/);
    await expect(build("runtime-error", { ...SUBMISSION, files: [] })).rejects.toThrow(/first file/);
  });

  it("moves a runtime error's known line into the file and leaves an unknown position unknown", () => {
    const file = { name: "Farmer.java", content: "x\ny\nz" };
    const error = { type: "IllegalStateException", message: "m", file: "Strategy.java", line: 7 };
    expect(reanchorRuntimeError(error, file)).toEqual({ ...error, file: "Farmer.java", line: 3 });
    expect(reanchorRuntimeError({ ...error, line: 2 }, file)).toEqual({ ...error, file: "Farmer.java", line: 2 });
    const unknown = { ...error, file: null, line: null };
    expect(reanchorRuntimeError(unknown, file)).toEqual(unknown);
  });
});

describe("immutability", () => {
  it("never changes the imported envelopes and returns new objects every time", async () => {
    const imported = [okMix, runtimeError, timeLimit, framesTruncated, gateError, drillFail, drillPass, drillPassHarvest];
    const real = [
      firstSproutReference,
      firstSproutStarter,
      harvestReference,
      harvestStarter,
      splitReference,
      splitStarter,
      sweepReference,
      sweepStarter,
    ];
    const before = structuredClone([...imported, ...real]);
    await Promise.all(FIXTURE_OUTCOMES.map((outcome) => build(outcome)));
    const realRun = { ...SUBMISSION, objectiveId: "first-sprout" };
    await Promise.all((["pass", "fail"] as const).map((outcome) => build(outcome, realRun)));
    expect([...imported, ...real]).toEqual(before);
    const [first, second] = await Promise.all([build("pass"), build("pass")]);
    expect(first).toEqual(second);
    expect(first).not.toBe(second);
    expect(first.run?.frames).not.toBe(second.run?.frames);
    expect(first.verdict).not.toBe(drillPass.verdict);
  });
});
