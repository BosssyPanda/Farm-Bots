// @vitest-environment node
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  FREE_PLOT_START,
  RUN_STATUSES,
  isPassing,
  type ReplayRunPart,
  type RunPart,
  type RunResponseV2,
  type RunStatus,
  type StartFrame,
} from "@/lib/ui/runTypes";

/**
 * lib/ui/runTypes.ts, the play lane's one import point for contract v2 until
 * lib/runner/contract.ts replaces it at chore/m2-reconcile.
 */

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
