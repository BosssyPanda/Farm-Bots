import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createDefaultFarmState } from "@/lib/persist";
import type { FarmState, RunResponse } from "@/lib/types";

type PersistHelpers = typeof import("@/lib/persist") & {
  buildStrategySource?: (editableSource: string) => string;
  computeNewlyUnlocked?: (before: FarmState, response: RunResponse) => string[];
  extractStrategyEditableSource?: (source: string) => string;
  resolveCommittedFarmStateAfterPlayback?: (
    current: FarmState,
    response: RunResponse | null,
    playbackComplete: boolean,
  ) => FarmState;
};

function response(overrides: Partial<RunResponse> = {}): RunResponse {
  const base = createDefaultFarmState("first-sprout");
  const next = createDefaultFarmState("the-long-rows");
  next.tick = 12;
  next.tiles = [{ x: 1, y: 0, crop: "WHEAT", plantedTick: 2, ripe: true, moisture: 3 }];
  next.unlocked = ["basic-planting"];

  return {
    ok: true,
    compiled: true,
    compileErrors: "",
    runtimeError: "",
    stdout: "",
    ticks: 12,
    tickLimit: 5000,
    frames: [],
    farmState: next,
    objective: {
      id: base.currentObjectiveId,
      concept: "methods",
      checks: [{ id: "plant", label: "Plant wheat", passed: true }],
      passed: true,
    },
    unlocked: ["basic-planting"],
    concepts: {},
    ...overrides,
  };
}

describe("frontend run-state helpers", async () => {
  const helpers = (await import("@/lib/persist")) as PersistHelpers;

  it("keeps Strategy.java wrapper locked while preserving editable class body", () => {
    const fullSource = `public class Strategy {
    public void run(Drone drone, Farm farm) {
        drone.moveEast();
    }

    private void helper() {
        System.out.println("ok");
    }
}`;

    const extract = helpers.extractStrategyEditableSource ?? (() => "__missing__");
    const build = helpers.buildStrategySource ?? ((body: string) => body);
    const editable = extract(fullSource);

    expect(editable).toContain("public void run(Drone drone, Farm farm)");
    expect(editable).toContain("private void helper()");
    expect(editable).not.toContain("public class Strategy");
    expect(build(editable)).toContain("public class Strategy");
    expect(build(editable)).toContain(editable.trim());
  });

  it("commits returned farm state only after a valid playback state transition completes", () => {
    const current = createDefaultFarmState("first-sprout");
    const successful = response();
    const compileFailure = response({
      ok: false,
      compiled: false,
      compileErrors: "Forbidden code",
    });
    const runtimeFailure = response({
      ok: false,
      runtimeError: "Drone tried to leave the field.",
    });
    const resolve =
      helpers.resolveCommittedFarmStateAfterPlayback ??
      ((_: FarmState, run: RunResponse | null) => run?.farmState ?? current);

    expect(resolve(current, successful, false)).toBe(current);
    expect(resolve(current, compileFailure, true)).toBe(current);
    // v1 behaviour: a runtime failure commits its farm state. C15's rule (the test below) ends that in M1 step 10.
    expect(resolve(current, runtimeFailure, true)).toBe(runtimeFailure.farmState);
    expect(resolve(current, successful, true)).toBe(successful.farmState);
  });

  // C15 (docs/bugs.md): a run timeout or malformed runner output came back as compiled: true with a blank farm
  // state, and the page committed it, wiping the save to a blank First Sprout. The rule: a result that is not ok
  // never changes the save. Written before M1 step 6 (AGENTS.md §8, M1 step 10 row); step 10's RunController
  // makes it pass, and then `it.fails` becomes `it` and the v1 runtime-failure assertion above goes.
  it.fails("C15: a non-ok run result leaves the save unchanged (red until M1 step 10)", () => {
    const current = createDefaultFarmState("harvest-til-done");
    current.tick = 40;
    current.tiles = [{ x: 0, y: 0, crop: "WHEAT", plantedTick: 3, ripe: true, moisture: 2 }];
    current.unlocked = ["basic-planting", "bigger-field"];
    // The blank state the v1 runner attached to every failure (lib/runner/response.ts emptyFarmState()).
    const blank: FarmState = {
      version: 1,
      currentObjectiveId: "first-sprout",
      width: 6,
      height: 4,
      tick: 0,
      tiles: [],
      resources: {},
      unlocked: [],
      concepts: {},
    };
    const failure = (runtimeError: string): RunResponse =>
      response({
        ok: false,
        compiled: true,
        runtimeError,
        ticks: 0,
        farmState: blank,
        objective: { id: "", concept: "", checks: [], passed: false },
        unlocked: [],
        concepts: {},
      });
    const timedOut = failure("Your code kept running without spending ticks. Add a drone action or a condition so the run can finish safely.");
    const malformed = failure("Runner returned malformed JSON. The Java engine result could not be read.");
    const resolve =
      helpers.resolveCommittedFarmStateAfterPlayback ??
      ((_: FarmState, run: RunResponse | null) => run?.farmState ?? current);

    expect(resolve(current, timedOut, true)).toBe(current);
    expect(resolve(current, malformed, true)).toBe(current);
  });

  it("computes newly unlocked abilities from the submitted farm state", () => {
    const current = createDefaultFarmState("first-sprout");
    current.unlocked = ["basic-planting"];
    const next = response();
    next.farmState.unlocked = ["basic-planting", "bigger-field"];
    next.newlyUnlocked = [];
    next.unlocked = ["basic-planting", "bigger-field"];

    const compute = helpers.computeNewlyUnlocked ?? (() => []);

    expect(compute(current, next)).toEqual(["bigger-field"]);
  });

  it("keeps accidental stale TSX duplicates out of the TypeScript include set", () => {
    const root = process.cwd();

    expect(existsSync(join(root, "app/page 2.tsx"))).toBe(false);
    expect(existsSync(join(root, "components/LessonPanel 2.tsx"))).toBe(false);
  });
});
