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
import {
  FIXTURE_OUTCOMES,
  buildFixtureReply,
  reanchorDiagnostic,
  reanchorRuntimeError,
  type FixtureOutcome,
} from "@/lib/ui/run/fixtureReplies";
import { INFRA_ERROR_MESSAGE, RUNNER_BUSY_MESSAGE } from "@/lib/ui/run/strings";
import { FREE_PLOT_START, isPassing, type RunStatus, type RunSubmissionV2 } from "@/lib/ui/runTypes";

/**
 * lib/ui/run/fixtureReplies.ts: one canned, labelled reply per FIXTURE outcome, built from the real
 * handoff 1 run envelopes and handoff 2 drill verdicts, shaped by the contract v2 rules.
 */

/** Two lines, of 17 and 24 characters. */
const TWO_LINES = "drone.moveEast();\ndrone.plant(Crop.WHEAT);";
const SUBMISSION: RunSubmissionV2 = {
  v: 2,
  mode: "run",
  objectiveId: "first-sprout",
  wrapper: "strategy-body",
  files: [{ name: "Strategy.java", content: TWO_LINES }],
  save: null,
};
const TWO_FILES = [
  { name: "Farmer.java", content: TWO_LINES },
  { name: "Strategy.java", content: "public class Strategy {}" },
];
const RUN_ID = "fixture-7";
const build = (outcome: FixtureOutcome, submission: RunSubmissionV2 = SUBMISSION) =>
  buildFixtureReply(outcome, submission, RUN_ID);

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

  it.each(FIXTURE_OUTCOMES.filter((outcome) => outcome !== "runner-busy" && outcome !== "infra-error"))(
    "%s echoes the minted runId and the objectiveId, and starts a run on the free plot",
    async (outcome) => {
      const reply = await build(outcome, { ...SUBMISSION, objectiveId: "sweep-the-field" });
      expect(reply.runId).toBe(RUN_ID);
      expect(reply.objectiveId).toBe("sweep-the-field");
      if (reply.run === null) return;
      expect(reply.run).toHaveProperty("start", FREE_PLOT_START);
      expect("start" in reply.run && reply.run.start).not.toBe(FREE_PLOT_START);
    },
  );

  it.each([
    ["runner-busy", "runner_busy", RUNNER_BUSY_MESSAGE],
    ["infra-error", "infra_error", INFRA_ERROR_MESSAGE],
  ] as const)("%s is the run API's canned reply, with no runId or objectiveId", async (outcome, status, message) => {
    expect(await build(outcome)).toEqual({
      v: 2,
      runId: null,
      objectiveId: null,
      status,
      diagnostics: [{ code: "fixture", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message }],
      run: null,
      verdict: null,
      meta: { engineHash: "fixture", elapsedMs: 0, frameBytes: 0 },
    });
  });
});

describe("the source envelopes", () => {
  it("pass: 1-ok-mix's run and meta with drill-pass-first-sprout's verdict", async () => {
    const reply = await build("pass");
    expect(reply.run).toEqual({ ...okMix.run, start: FREE_PLOT_START });
    expect(reply.verdict).toEqual(drillPass.verdict);
    expect(reply.meta).toEqual(okMix.meta);
    expect(reply.diagnostics).toEqual([]);
  });

  it("pass and frames-truncated carry harvest-til-done's own verdict for that objective", async () => {
    const submission = { ...SUBMISSION, objectiveId: "harvest-til-done" };
    expect((await build("pass", submission)).verdict).toEqual(drillPassHarvest.verdict);
    expect((await build("frames-truncated", submission)).verdict).toEqual(drillPassHarvest.verdict);
    expect((await build("fail", submission)).verdict).toEqual(drillFail.verdict);
  });

  it("fail: 1-ok-mix's run with the starter's failing verdict, 0 of 20 cases", async () => {
    const reply = await build("fail");
    expect(reply.run).toEqual({ ...okMix.run, start: FREE_PLOT_START });
    expect(reply.verdict).toEqual(drillFail.verdict);
  });

  it("time-limit: envelope 4 as it is", async () => {
    expect(await build("time-limit")).toEqual({
      ...timeLimit,
      runId: RUN_ID,
      objectiveId: "first-sprout",
      run: { ...timeLimit.run, start: FREE_PLOT_START },
    });
  });

  it("runtime-error: envelope 3 with its exception moved onto the first file, line 7 clamped to 2", async () => {
    const reply = await build("runtime-error", { ...SUBMISSION, wrapper: "none", files: TWO_FILES });
    expect(reply).toEqual({
      ...runtimeError,
      runId: RUN_ID,
      objectiveId: "first-sprout",
      run: {
        ...runtimeError.run,
        start: FREE_PLOT_START,
        runtimeError: { ...runtimeError.run.runtimeError, file: "Farmer.java", line: 2 },
      },
    });
  });

  it("frames-truncated: envelope 5's 5,000 of 5,754 frames and its meta, with the pass verdict", async () => {
    const reply = await build("frames-truncated");
    expect(reply.run?.frames).toHaveLength(5000);
    expect(reply.run?.frameCount).toBe(5754);
    expect(reply.run?.framesTruncated).toBe(true);
    expect(reply.meta).toEqual(framesTruncated.meta);
    expect(reply.verdict).toEqual(drillPass.verdict);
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
    const before = structuredClone(imported);
    await Promise.all(FIXTURE_OUTCOMES.map((outcome) => build(outcome)));
    expect(imported).toEqual(before);
    const [first, second] = await Promise.all([build("pass"), build("pass")]);
    expect(first).toEqual(second);
    expect(first).not.toBe(second);
    expect(first.run).not.toBe(okMix.run);
    expect(first.run?.frames).not.toBe(second.run?.frames);
    expect(first.verdict).not.toBe(drillPass.verdict);
  });
});
