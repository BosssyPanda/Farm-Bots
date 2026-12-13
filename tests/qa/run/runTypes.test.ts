// @vitest-environment node
import { describe, expect, expectTypeOf, it } from "vitest";
import type * as Store from "@/lib/client/saveStore";
import type * as Contract from "@/lib/runner/contract";
import type * as SaveTypes from "@/lib/save/types";
import splitReference from "@/fixtures/engine/backend/envelopes/split-the-harvest.reference.json";
import {
  FREE_PLOT_START,
  INFRA_NETWORK,
  INFRA_REPLY,
  RUN_STATUSES,
  hasReplayStart,
  isPassing,
  isPassingRunResponse,
  parseEnvelope,
  parseRunReply,
  toRunRequest,
  type ReplayRunPart,
  type RunController,
  type RunDone,
  type RunPart,
  type RunResponseV2,
  type RunStatus,
  type RunSubmissionV2,
  type SaveError,
  type SaveSnapshot,
  type SaveStore,
  type Save,
  type StartFrame,
  type UpdateResult,
  type VisibleCall,
} from "@/lib/ui/runTypes";

/**
 * lib/ui/runTypes.ts, the play lane's one import point for contract v2 and the save store's types: backend's
 * handoff 4 copies until lib/runner/contract.ts and lib/client/saveStore.ts replace them at chore/m2-reconcile.
 */

/** split-the-harvest's reference reply as /api/run returns it, the body of a whole-file run. */
const SPLIT_SUBMISSION: RunSubmissionV2 = {
  v: 2,
  mode: "run",
  objectiveId: "split-the-harvest",
  wrapper: "none",
  files: [{ name: "Strategy.java", content: "" }],
  save: null,
};

function reply(status: RunStatus, passed: boolean | null): RunResponseV2 {
  return {
    v: 2,
    runId: "fixture-1",
    objectiveId: "first-sprout",
    status,
    diagnostics: [],
    run: null,
    verdict:
      passed === null
        ? null
        : {
            passed,
            checks: passed
              ? [{ id: "completes", passed: true, message: null }]
              : [{ id: "targets-planted", passed: false, message: "Missing wheat." }],
            seed: 1,
            codeHash: "0123456789abcdef",
            ops: { compares: 0, swaps: 0, probes: 0 },
            cases: { passed: passed ? 20 : 0, total: 20 },
          },
    meta: { engineHash: "test", elapsedMs: 0, frameBytes: 0 },
  };
}

describe("the real contract (backend handoff 4)", () => {
  it("re-exports the contract's own types, with start and call as RunPart keys", () => {
    expectTypeOf<RunResponseV2>().toEqualTypeOf<Contract.RunResponseV2>();
    expectTypeOf<RunPart>().toEqualTypeOf<Contract.RunPart>();
    expectTypeOf<RunPart["start"]>().toEqualTypeOf<StartFrame>();
    expectTypeOf<RunPart["call"]>().toEqualTypeOf<VisibleCall | null>();
    expectTypeOf<VisibleCall>().toEqualTypeOf<Contract.VisibleCall>();
    expectTypeOf<RunSubmissionV2>().toEqualTypeOf<Contract.RunSubmissionV2>();
    expectTypeOf<RunController>().toEqualTypeOf<Contract.RunController>();
    expectTypeOf<RunDone>().toEqualTypeOf<Contract.RunDone>();
    expectTypeOf<RunStatus>().toEqualTypeOf<Contract.RunStatus>();
  });

  it("re-exports the save store's types for the screens", () => {
    expectTypeOf<SaveStore>().toEqualTypeOf<Store.SaveStore>();
    expectTypeOf<SaveSnapshot>().toEqualTypeOf<Store.SaveSnapshot>();
    expectTypeOf<UpdateResult>().toEqualTypeOf<Store.UpdateResult>();
    expectTypeOf<Save>().toEqualTypeOf<SaveTypes.Save>();
    expectTypeOf<SaveError>().toEqualTypeOf<SaveTypes.SaveError>();
  });

  it("parses with handoff 4's rules: a run part needs its call key, which handoff 3 replies lack", () => {
    const request = toRunRequest(SPLIT_SUBMISSION, splitReference.runId);
    const accepted = parseEnvelope(`${JSON.stringify(splitReference)}\n`, request);
    expect(accepted.ok && accepted.value.run?.call).toEqual({ method: "fullBaskets", args: ["401", "1"], returned: "401", expected: "401" });
    const withoutCall = Object.fromEntries(Object.entries(splitReference.run).filter(([key]) => key !== "call"));
    const refused = parseEnvelope(`${JSON.stringify({ ...splitReference, run: withoutCall })}\n`, request);
    expect(refused.ok ? null : refused.message).toMatch(/lacks the key "call"/);
  });

  it("re-exports the client side: parseRunReply and the codes the RunController builds", () => {
    expect(INFRA_NETWORK).toBe("infra-network");
    expect(INFRA_REPLY).toBe("infra-reply");
    const reply = parseRunReply(200, JSON.stringify(splitReference), SPLIT_SUBMISSION);
    expect(reply.ok && reply.value.runId).toBe(splitReference.runId);
    expect(parseRunReply(503, "<html>", SPLIT_SUBMISSION).ok).toBe(false);
  });

  it("isPassing is the contract's isPassingRunResponse for every status, verdict or none", () => {
    for (const status of RUN_STATUSES) {
      for (const passed of [true, false, null]) {
        const response = reply(status, passed);
        expect(isPassing(response), `${status} ${String(passed)}`).toBe(isPassingRunResponse(response));
      }
    }
  });
});

describe("RUN_STATUSES", () => {
  it("holds the 10 statuses of AGENTS.md 5.2 once each, exactly the RunStatus union", () => {
    expect(RUN_STATUSES).toHaveLength(10);
    expect(new Set(RUN_STATUSES).size).toBe(RUN_STATUSES.length);
    expectTypeOf<(typeof RUN_STATUSES)[number]>().toEqualTypeOf<RunStatus>();
  });
});

describe("isPassing", () => {
  it("is true only for status ok with a passed verdict", () => {
    expect(isPassing(reply("ok", true))).toBe(true);
    expect(isPassing(reply("ok", false))).toBe(false);
    expect(isPassing(reply("ok", null))).toBe(false);
  });

  it("is false for every other status, even with a passed verdict (contract rule 4)", () => {
    for (const status of RUN_STATUSES.filter((s) => s !== "ok")) {
      expect(isPassing(reply(status, true)), status).toBe(false);
    }
  });

  it("narrows a response to PassingRunResponse", () => {
    const response = reply("ok", true);
    if (!isPassing(response)) throw new Error("expected a pass");
    expectTypeOf(response.status).toEqualTypeOf<"ok">();
    expectTypeOf(response.verdict.passed).toEqualTypeOf<true>();
  });
});

describe("the replay start", () => {
  it("FREE_PLOT_START is the empty 12 x 8 free plot with the drone at (0, 0), frozen", () => {
    expect(FREE_PLOT_START).toEqual({ width: 12, height: 8, x: 0, y: 0, d: {}, shelf: null, ledger: null });
    expect(Object.isFrozen(FREE_PLOT_START)).toBe(true);
    expect(Object.isFrozen(FREE_PLOT_START.d)).toBe(true);
  });

  it("ReplayRunPart is a RunPart that carries its StartFrame", () => {
    expectTypeOf<ReplayRunPart>().toExtend<RunPart>();
    expectTypeOf<ReplayRunPart["start"]>().toEqualTypeOf<StartFrame>();
  });
});

describe("hasReplayStart", () => {
  const RUN: Omit<RunPart, "start"> = {
    ops: { compares: 0, swaps: 0, probes: 0 },
    frames: [],
    frameCount: 0,
    framesTruncated: false,
    ticks: 0,
    tickLimit: 5000,
    stdout: "",
    stdoutTruncated: false,
    runtimeError: null,
    watchNamesDropped: 0,
    call: null,
  };
  const START = { width: 12, height: 8, x: 0, y: 0, d: {}, shelf: null, ledger: null };

  it("accepts numeric size and position, an object d, and null or number-array shelf and ledger", () => {
    const free = { ...RUN, start: START };
    const stocked = {
      ...RUN,
      start: { ...START, d: { "1,0": { crop: "WHEAT", plantedAt: -4, moisture: 0 } }, shelf: [3, 1, 2], ledger: [] },
    };
    expect(hasReplayStart(free)).toBe(true);
    expect(hasReplayStart(stocked)).toBe(true);
  });

  it.each([
    ["no start", RUN],
    ["a null start", { ...RUN, start: null }],
    ["a string width", { ...RUN, start: { ...START, width: "12" } }],
    ["no y", { ...RUN, start: { width: 12, height: 8, x: 0, d: {}, shelf: null, ledger: null } }],
    ["an array d", { ...RUN, start: { ...START, d: [] } }],
    ["a null d", { ...RUN, start: { ...START, d: null } }],
    ["a shelf of strings", { ...RUN, start: { ...START, shelf: ["3"] } }],
    ["a number ledger", { ...RUN, start: { ...START, ledger: 3 } }],
  ])("rejects a run with %s", (_case, run) => {
    expect(hasReplayStart(run)).toBe(false);
  });

  it("narrows a RunPart to ReplayRunPart", () => {
    const withStart = { ...RUN, start: START };
    const run: RunPart = withStart;
    if (!hasReplayStart(run)) throw new Error("expected a start");
    expectTypeOf(run.start).toEqualTypeOf<StartFrame>();
  });
});
