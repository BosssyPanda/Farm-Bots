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
    // v1 helper behaviour: a runtime failure commits its farm state. The v1 page still uses this helper until play's
    // cutover; C15's rule for v2 replies is the RunController test below.
    expect(resolve(current, runtimeFailure, true)).toBe(runtimeFailure.farmState);
    expect(resolve(current, successful, true)).toBe(successful.farmState);
  });

  // C15 (docs/bugs.md): a run timeout or malformed runner output came back as compiled: true with a blank farm
  // state, and the page committed it, wiping the save to a blank First Sprout. The rule: a result that is not ok
  // never changes passes, mastery, saved code or the world (AGENTS.md §2 "Crash runs": a crash or an endless loop
  // moves only the help counters). Written red before M1 step 6; M1 step 10's RunController makes it pass.
  it("C15: non-ok replies sent through the RunController leave passes, mastery, saved code and the world unchanged", async () => {
    const { rig, envelope, reply, routeInfraError, submission } = await import("./backend/fixtures/runReplies");
    const { saveCode } = await import("@/lib/save/actions");
    const { controller, net, saveStore } = rig();
    const send = async (sub: ReturnType<typeof submission>, answer: ReturnType<typeof reply> | Error) => {
      const result = controller.submit(sub);
      net.answer(answer);
      if (!result.accepted) {
        throw new Error("expected the run to be accepted");
      }
      const end = await result.ended;
      if (end.kind !== "done") {
        throw new Error("expected done");
      }
      return end.state;
    };
    // Real progress first: a pass, with its code saved.
    const good = submission({}, "good code");
    expect((await send(good, reply(200, envelope(good, { seed: 11 })))).saveCommitted).toBe(true);
    const saved = saveStore.update((save) => {
      const next = saveCode(save, "first-sprout", good.wrapper, good.files, 1_800_000_000_001);
      return next.ok ? next.value : save;
    });
    expect(saved).toMatchObject({ ok: true, changed: true });
    const before = saveStore.getSnapshot().save;
    if (before === null) {
      throw new Error("expected a save");
    }
    const frozen = (save: typeof before) => ({
      passes: save.progress.objectives["first-sprout"].passes,
      status: save.progress.objectives["first-sprout"].status,
      credits: Object.fromEntries(Object.entries(save.progress.concepts).map(([code, c]) => [code, { credits: c.credits, mastered: c.mastered }])),
      code: save.code,
      world: save.world,
      economy: save.economy,
      research: save.research,
      practice: save.practice,
      settings: save.settings,
    });
    const baseline = structuredClone(frozen(before));

    // Replies that must change nothing at all: infra, malformed, another objective, compile and gate errors.
    const bad = submission({}, "changed 1");
    const nothing = [
      reply(200, "{}"),
      reply(200, "<html>timeout</html>"),
      reply(503, routeInfraError()),
      reply(200, envelope(bad, { objectiveId: "harvest-til-done" })),
    ];
    for (const answer of nothing) {
      expect((await send(bad, answer)).saveCommitted).toBe(false);
    }
    expect((await send(bad, new TypeError("offline"))).saveCommitted).toBe(false);
    expect(saveStore.getSnapshot().save).toBe(before);

    // Crash replies for changed code count as failed runs: only the help counters move.
    const crashes = [
      envelope(bad, { status: "time_limit", passed: false }),
      envelope(submission({}, "changed 2"), { status: "runtime_error", passed: false }),
    ];
    const subs = [bad, submission({}, "changed 2")];
    for (const [index, crash] of crashes.entries()) {
      expect((await send(subs[index], reply(200, crash))).saveCommitted).toBe(true);
    }
    const after = saveStore.getSnapshot().save;
    if (after === null) {
      throw new Error("expected a save");
    }
    expect(frozen(after)).toEqual(baseline);
    expect(after.progress.objectives["first-sprout"].failedRuns).toBe(2);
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
