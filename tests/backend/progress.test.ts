// @vitest-environment node
// The progress reducer (AGENTS.md §5.6, M1 step 9): credit, mastery with the real catalog, recaps, the
// worked-solution unlock, and bug C15 (a non-ok reply leaves the save unchanged, byte for byte).
import { describe, expect, it } from "vitest";
import catalog from "@/lib/content/catalog.generated.json";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { applyRun, dismissRecap, masteredConcepts, setCurrentObjective, viewSolution } from "@/lib/game/progress";
import { buildRegistry } from "@/lib/game/registry";
import type { RunResponseV2, RunStatus } from "@/lib/runner/contract";
import { createEmptySave, parseSaveV2 } from "@/lib/save/schema";
import type { SaveV2 } from "@/lib/save/types";

const NOW = 1_800_000_000_000;
const registry = catalogRegistry;

function hash(n: number): string {
  return n.toString(16).padStart(16, "0");
}

function request(objectiveId: string, code = "x", mode: "run" | "drill" | "debug" = "run") {
  return { mode, objectiveId, wrapper: "strategy-body" as const, files: [{ name: "Strategy.java", content: code }] };
}

function response(objectiveId: string, opts: { passed: boolean; hash: number; seed: number; status?: RunStatus }): RunResponseV2 {
  const total = 20;
  const status = opts.status ?? "ok";
  return {
    v: 2,
    runId: "r".repeat(24),
    objectiveId,
    status,
    diagnostics: [],
    run: null,
    verdict: {
      passed: opts.passed,
      checks: opts.passed ? [{ id: "completes", passed: true, message: null }] : [{ id: "completes", passed: false, message: "case 3 failed" }],
      seed: opts.seed,
      codeHash: hash(opts.hash),
      ops: { compares: 0, swaps: 0, probes: 0 },
      cases: { passed: opts.passed ? total : total - 4, total },
    },
    meta: { engineHash: "", elapsedMs: 5, frameBytes: 0 },
  };
}

function run(save: SaveV2, objectiveId: string, opts: { passed: boolean; hash: number; seed: number }, at = NOW) {
  return applyRun(save, registry, request(objectiveId, `code${opts.hash}`), response(objectiveId, opts), at);
}

const empty = (): SaveV2 => createEmptySave("test-save", NOW);

describe("the catalog registry", () => {
  it("reads concepts from the generated catalog, primary and secondary, without duplicates", () => {
    expect(registry.conceptsOf.size).toBe(catalog.objectives.length);
    for (const objective of catalog.objectives) {
      const codes = registry.conceptsOf.get(objective.id) ?? [];
      expect(codes[0]).toBe(objective.ib.primary);
      expect(new Set(codes).size).toBe(codes.length);
      for (const code of codes) {
        expect(registry.objectivesOf.get(code)).toContain(objective.id);
      }
    }
  });
});

describe("credit", () => {
  it("earns 1 credit for identical code run 3 times", () => {
    let save = empty();
    for (let i = 0; i < 3; i++) {
      save = run(save, "first-sprout", { passed: true, hash: 1, seed: 100 + i }).save;
    }
    const objective = save.progress.objectives["first-sprout"];
    expect(objective.passes).toHaveLength(3);
    expect(objective.passes.filter((p) => p.credited)).toHaveLength(1);
    expect(save.progress.concepts["B2.3.1"].credits).toBe(1);
  });

  it("gives no credit to a pass that reuses an earlier seed", () => {
    let save = run(empty(), "first-sprout", { passed: true, hash: 1, seed: 7 }).save;
    const second = run(save, "first-sprout", { passed: true, hash: 2, seed: 7 });
    expect(second.change).toMatchObject({ kind: "pass", credited: false });
    save = second.save;
    expect(save.progress.concepts["B2.3.1"].credits).toBe(1);
  });

  it("masters a one-objective concept from 3 different variants and not before", () => {
    // name-scan is the only objective of B2.1.2.
    expect(registry.objectivesOf.get("B2.1.2")).toEqual(["name-scan"]);
    let save = empty();
    save = run(save, "name-scan", { passed: true, hash: 1, seed: 1 }).save;
    save = run(save, "name-scan", { passed: true, hash: 2, seed: 2 }).save;
    expect(save.progress.concepts["B2.1.2"]).toMatchObject({ credits: 2, mastered: false });
    const third = run(save, "name-scan", { passed: true, hash: 3, seed: 3 });
    expect(third.change).toMatchObject({ kind: "pass", credited: true, newlyMastered: ["B2.1.2"] });
    expect(third.save.progress.concepts["B2.1.2"]).toMatchObject({ credits: 3, mastered: true });
  });

  it("does not master a several-objective concept from one objective alone", () => {
    // B2.2.2 is covered by 7 objectives; 3 credits from grid-totals alone are not enough.
    let save = empty();
    for (let i = 1; i <= 3; i++) {
      save = run(save, "grid-totals", { passed: true, hash: i, seed: i }).save;
    }
    expect(save.progress.concepts["B2.2.2"]).toMatchObject({ credits: 3, mastered: false });
    save = run(save, "field-stats", { passed: true, hash: 10, seed: 10 }).save;
    expect(save.progress.concepts["B2.2.2"]).toMatchObject({ credits: 4, mastered: true });
  });

  it("every concept in the catalog can be mastered, and a credit survives a save round trip (bug F3: no stall)", () => {
    for (const [concept, objectives] of registry.objectivesOf) {
      let save = empty();
      let n = 1;
      const plan = objectives.length === 1 ? [objectives[0], objectives[0], objectives[0]] : [objectives[0], objectives[0], objectives[1]];
      for (const objectiveId of plan) {
        save = run(save, objectiveId, { passed: true, hash: n, seed: n }).save;
        n += 1;
        // The save goes through JSON and the strict parser between runs, as a reload would.
        const reloaded = parseSaveV2(JSON.parse(JSON.stringify(save)));
        expect(reloaded.ok).toBe(true);
        save = reloaded.ok ? reloaded.value : save;
      }
      expect(save.progress.concepts[concept]?.mastered, concept).toBe(true);
    }
  });

  it("keeps the grid-totals credits when the player moves on to name-scan", () => {
    let save = run(empty(), "grid-totals", { passed: true, hash: 1, seed: 1 }).save;
    save = run(save, "name-scan", { passed: true, hash: 2, seed: 2 }).save;
    expect(save.progress.concepts["B2.2.2"].credits).toBe(1);
    expect(save.progress.concepts["B2.1.2"].credits).toBe(1);
    expect(masteredConcepts(save)).toEqual([]);
  });
});

describe("failed runs, recaps and the worked solution", () => {
  const failRun = (save: SaveV2, objectiveId: string, n: number) => run(save, objectiveId, { passed: false, hash: n, seed: n });

  it("counts a failed run only when the code changed since the previous run", () => {
    const first = failRun(empty(), "name-scan", 1);
    expect(first.change).toMatchObject({ kind: "fail", counted: true });
    const same = failRun(first.save, "name-scan", 1);
    expect(same.change).toMatchObject({ kind: "fail", counted: false });
    expect(same.save.progress.objectives["name-scan"].failedRuns).toBe(1);
    const changed = failRun(same.save, "name-scan", 2);
    expect(changed.save.progress.objectives["name-scan"].failedRuns).toBe(2);
  });

  it("sets recapDue after 3 failed runs in a row on a concept, and any pass resets the streak", () => {
    let save = empty();
    save = failRun(save, "name-scan", 1).save;
    save = failRun(save, "name-scan", 2).save;
    expect(save.progress.concepts["B2.1.2"]).toMatchObject({ failStreak: 2, recapDue: false });
    const third = failRun(save, "name-scan", 3);
    expect(third.change).toMatchObject({ kind: "fail", newRecaps: ["B2.1.2"] });
    expect(third.save.progress.concepts["B2.1.2"]).toMatchObject({ failStreak: 3, recapDue: true });
    const passed = run(third.save, "name-scan", { passed: true, hash: 4, seed: 4 }).save;
    expect(passed.progress.concepts["B2.1.2"].failStreak).toBe(0);
    // The recap offer stays until the player dismisses it.
    expect(passed.progress.concepts["B2.1.2"].recapDue).toBe(true);
    const dismissed = dismissRecap(passed, "B2.1.2", NOW + 1);
    expect(dismissed.progress.concepts["B2.1.2"].recapDue).toBe(false);
  });

  it("failed runs on a different objective of the same concept share the streak", () => {
    let save = empty();
    save = failRun(save, "stock-the-stall", 1).save;
    save = failRun(save, "field-stats", 2).save;
    save = failRun(save, "threshold-count", 3).save;
    expect(save.progress.concepts["B2.2.2"].recapDue).toBe(true);
  });

  it("unlocks the worked solution after 5 failed runs, then marks the next pass assisted", () => {
    let save = empty();
    expect(viewSolution(save, registry, "name-scan", NOW).ok).toBe(false);
    for (let i = 1; i <= 4; i++) {
      save = failRun(save, "name-scan", i).save;
    }
    expect(save.progress.objectives["name-scan"].solutionUnlocked).toBe(false);
    expect(viewSolution(save, registry, "name-scan", NOW).ok).toBe(false);
    const fifth = failRun(save, "name-scan", 5);
    expect(fifth.change).toMatchObject({ kind: "fail", solutionJustUnlocked: true });
    save = fifth.save;
    const viewed = viewSolution(save, registry, "name-scan", NOW);
    expect(viewed.ok).toBe(true);
    save = viewed.ok ? viewed.value : save;
    // The assisted pass earns nothing, even with new code and a new seed.
    const assisted = run(save, "name-scan", { passed: true, hash: 6, seed: 6 });
    expect(assisted.change).toMatchObject({ kind: "pass", assisted: true, credited: false });
    expect(assisted.save.progress.concepts["B2.1.2"].credits).toBe(0);
    expect(assisted.save.progress.objectives["name-scan"].assistNext).toBe(false);
    // A fresh variant with new code afterwards earns credit again.
    const fresh = run(assisted.save, "name-scan", { passed: true, hash: 7, seed: 7 });
    expect(fresh.change).toMatchObject({ kind: "pass", assisted: false, credited: true });
    // Running the solution's own code again (same hash) earns nothing.
    const replay = run(fresh.save, "name-scan", { passed: true, hash: 6, seed: 8 });
    expect(replay.change).toMatchObject({ kind: "pass", credited: false });
  });

  it("keeps the solution unlocked once it unlocked", () => {
    let save = empty();
    for (let i = 1; i <= 5; i++) {
      save = failRun(save, "name-scan", i).save;
    }
    save = run(save, "name-scan", { passed: true, hash: 9, seed: 9 }).save;
    expect(save.progress.objectives["name-scan"].solutionUnlocked).toBe(true);
  });
});

describe("what never changes the save (bug C15)", () => {
  const statuses: ReadonlyArray<RunStatus> = [
    "compile_error",
    "gate_error",
    "runtime_error",
    "time_limit",
    "memory_limit",
    "objective_locked",
    "infra_error",
    "runner_busy",
    "quota_exhausted",
  ];

  function someProgress(): SaveV2 {
    let save = empty();
    save = run(save, "first-sprout", { passed: true, hash: 1, seed: 1 }).save;
    save = run(save, "name-scan", { passed: false, hash: 2, seed: 2 }).save;
    return save;
  }

  it.each(statuses)("leaves the save unchanged, byte for byte, for status %s", (status) => {
    const save = someProgress();
    const before = JSON.stringify(save);
    // A non-ok reply may still carry a verdict that looks like a pass: it must not count.
    const reply = response("name-scan", { passed: true, hash: 3, seed: 3, status });
    const result = applyRun(save, registry, request("name-scan", "code3"), reply, NOW + 5);
    expect(result.change).toMatchObject({ kind: "ignored" });
    expect(result.save).toBe(save);
    expect(JSON.stringify(result.save)).toBe(before);
  });

  it("ignores a malformed reply, null, a string and a verdict that contradicts itself", () => {
    const save = someProgress();
    const before = JSON.stringify(save);
    const good = response("name-scan", { passed: true, hash: 3, seed: 3 });
    const malformed: ReadonlyArray<unknown> = [
      null,
      undefined,
      "ok",
      42,
      {},
      { v: 2, status: "ok", verdict: null, objectiveId: "name-scan" },
      { ...good, v: 3 },
      { ...good, verdict: { ...good.verdict, seed: -1 } },
      { ...good, verdict: { ...good.verdict, seed: 1.5 } },
      { ...good, verdict: { ...good.verdict, codeHash: "nothex" } },
      { ...good, verdict: { ...good.verdict, cases: { passed: 3, total: 20 } } },
      { ...good, verdict: { ...good.verdict, cases: { passed: 21, total: 20 } } },
      { ...good, verdict: { ...good.verdict, passed: "yes" } },
      { ...good, verdict: { ...good.verdict, checks: undefined } },
    ];
    for (const reply of malformed) {
      const result = applyRun(save, registry, request("name-scan", "code3"), reply, NOW + 5);
      expect(result.change.kind).toBe("ignored");
      expect(result.save).toBe(save);
      expect(JSON.stringify(result.save)).toBe(before);
    }
  });

  it("ignores a reply for another objective, an unknown objective and a drill or debug run", () => {
    const save = someProgress();
    const wrong = applyRun(save, registry, request("name-scan"), response("first-sprout", { passed: true, hash: 3, seed: 3 }), NOW);
    expect(wrong.change).toEqual({ kind: "ignored", reason: "objective-mismatch" });
    const unknown = applyRun(save, registry, request("no-such-thing"), response("no-such-thing", { passed: true, hash: 3, seed: 3 }), NOW);
    expect(unknown.change).toEqual({ kind: "ignored", reason: "unknown-objective" });
    for (const mode of ["drill", "debug"] as const) {
      const result = applyRun(save, registry, request("name-scan", "c", mode), response("name-scan", { passed: true, hash: 3, seed: 3 }), NOW);
      expect(result.change).toEqual({ kind: "ignored", reason: "not-run-mode" });
      expect(result.save).toBe(save);
    }
  });

  it("does not mutate the save it was given", () => {
    const save = someProgress();
    const before = JSON.stringify(save);
    run(save, "name-scan", { passed: true, hash: 5, seed: 5 });
    run(save, "name-scan", { passed: false, hash: 6, seed: 6 });
    expect(JSON.stringify(save)).toBe(before);
  });
});

describe("saved code and the current objective", () => {
  it("stores the submission's files on an ok run, and only then", () => {
    const save = run(empty(), "name-scan", { passed: false, hash: 1, seed: 1 }).save;
    expect(save.code["name-scan"]).toEqual({ wrapper: "strategy-body", files: [{ name: "Strategy.java", content: "code1" }] });
  });

  it("sets the current objective for catalog ids only", () => {
    const save = empty();
    expect(setCurrentObjective(save, registry, "no-such-thing", NOW).ok).toBe(false);
    const set = setCurrentObjective(save, registry, "name-scan", NOW);
    expect(set.ok && set.value.progress.current).toBe("name-scan");
  });

  it("produces saves the strict parser accepts", () => {
    let save = empty();
    for (let i = 1; i <= 6; i++) {
      save = run(save, "name-scan", { passed: i % 2 === 0, hash: i, seed: i }).save;
    }
    expect(parseSaveV2(JSON.parse(JSON.stringify(save))).ok).toBe(true);
  });
});

describe("a custom registry", () => {
  it("masters a concept from the objectives it is given", () => {
    const custom = buildRegistry([
      { id: "a-one", island: "x", ib: { primary: "Z1", secondary: ["Z2"] } },
      { id: "b-two", island: "x", ib: { primary: "Z1", secondary: [] } },
    ]);
    let save = empty();
    const go = (id: string, n: number) => {
      save = applyRun(save, custom, request(id, `c${n}`), response(id, { passed: true, hash: n, seed: n }), NOW).save;
    };
    go("a-one", 1);
    go("a-one", 2);
    expect(save.progress.concepts["Z1"].mastered).toBe(false);
    go("b-two", 3);
    expect(save.progress.concepts["Z1"].mastered).toBe(true);
    expect(save.progress.concepts["Z2"]).toMatchObject({ credits: 2, mastered: false });
  });
});
