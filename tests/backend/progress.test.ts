// @vitest-environment node
// The progress reducer (AGENTS.md §5.6, M1 step 9): credit, mastery with the real catalog, recaps, the
// worked-solution unlock, and bug C15 (a non-ok reply leaves the save unchanged, byte for byte).
import { describe, expect, it } from "vitest";
import catalog from "@/lib/content/catalog.generated.json";
import sqlRegistry from "@/lib/content/sql/registry.generated.json";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { applyRun, dismissRecap, masteredConcepts, runHash, setCurrentObjective, unlockSolution, viewSolution } from "@/lib/game/progress";
import { buildRegistry } from "@/lib/game/registry";
import type { RunResponseV2, RunStatus } from "@/lib/runner/contract";
import { createEmptySave, parseSave } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";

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

function run(save: Save, objectiveId: string, opts: { passed: boolean; hash: number; seed: number }, at = NOW) {
  return applyRun(save, registry, request(objectiveId, `code${opts.hash}`), response(objectiveId, opts), at, 0);
}

/** A save with every island open: these tests are about credit and help, not the island chain (islands.test.ts). */
const empty = (): Save => ({ ...createEmptySave("test-save", NOW), unlocks: { ids: [], fieldLevel: 0, islands: registry.islands.map((island) => island.id) } });

describe("the catalog registry", () => {
  it("reads concepts from the generated catalog, primary and secondary, without duplicates", () => {
    // The database topics' challenges join the Java ones (lib/game/catalogRegistry.ts).
    const sqlChallenges = sqlRegistry.islands.flatMap((island) => island.concepts.filter((concept) => concept.challenge !== null));
    expect(registry.conceptsOf.size).toBe(catalog.objectives.length + sqlChallenges.length);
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

  it("counts 3 credits from 3 different variants of a one-objective concept, and no longer masters it (the gold stamp needs the 2 questions)", () => {
    // name-scan is the only objective of B2.1.2.
    expect(registry.objectivesOf.get("B2.1.2")).toEqual(["name-scan"]);
    let save = empty();
    save = run(save, "name-scan", { passed: true, hash: 1, seed: 1 }).save;
    save = run(save, "name-scan", { passed: true, hash: 2, seed: 2 }).save;
    expect(save.progress.concepts["B2.1.2"]).toMatchObject({ credits: 2, mastered: false });
    const third = run(save, "name-scan", { passed: true, hash: 3, seed: 3 });
    expect(third.change).toMatchObject({ kind: "pass", credited: true, newlyMastered: [] });
    expect(third.save.progress.concepts["B2.1.2"]).toMatchObject({ credits: 3, mastered: false });
  });

  it("counts credits across a several-objective concept (still no mastery from passes alone)", () => {
    // B2.2.2 is covered by 7 objectives; 3 credits from grid-totals alone are not enough.
    let save = empty();
    for (let i = 1; i <= 3; i++) {
      save = run(save, "grid-totals", { passed: true, hash: i, seed: i }).save;
    }
    expect(save.progress.concepts["B2.2.2"]).toMatchObject({ credits: 3, mastered: false });
    save = run(save, "field-stats", { passed: true, hash: 10, seed: 10 }).save;
    expect(save.progress.concepts["B2.2.2"]).toMatchObject({ credits: 4, mastered: false });
  });

  it("every concept in the catalog earns its credits, and a credit survives a save round trip (bug F3: no stall)", () => {
    for (const [concept, objectives] of registry.objectivesOf) {
      let save = empty();
      let n = 1;
      const plan = objectives.length === 1 ? [objectives[0], objectives[0], objectives[0]] : [objectives[0], objectives[0], objectives[1]];
      for (const objectiveId of plan) {
        save = run(save, objectiveId, { passed: true, hash: n, seed: n }).save;
        n += 1;
        // The save goes through JSON and the strict parser between runs, as a reload would.
        const reloaded = parseSave(JSON.parse(JSON.stringify(save)));
        expect(reloaded.ok).toBe(true);
        save = reloaded.ok ? reloaded.value : save;
      }
      expect(save.progress.concepts[concept]?.credits, concept).toBe(3);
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
  const failRun = (save: Save, objectiveId: string, n: number) => run(save, objectiveId, { passed: false, hash: n, seed: n });

  it("counts a failed run only when the code changed since the previous run", () => {
    const first = failRun(empty(), "name-scan", 1);
    expect(first.change).toMatchObject({ kind: "fail", counted: true });
    const same = failRun(first.save, "name-scan", 1);
    expect(same.change).toMatchObject({ kind: "fail", counted: false });
    expect(same.save.progress.objectives["name-scan"].failedRuns).toBe(1);
    const changed = failRun(same.save, "name-scan", 2);
    expect(changed.save.progress.objectives["name-scan"].failedRuns).toBe(2);
  });

  it("returns the same save object for a repeated failing ok run of the stored code", () => {
    const first = failRun(empty(), "name-scan", 1);
    const again = run(first.save, "name-scan", { passed: false, hash: 1, seed: 99 }, NOW + 5000);
    expect(again.change).toMatchObject({ kind: "fail", counted: false });
    expect(again.save).toBe(first.save);
    expect(again.save.updatedAt).toBe(NOW);
  });

  it("still stores the code of an uncounted failing ok run when it differs from the stored code", () => {
    const stored = failRun(empty(), "name-scan", 1).save; // stores code1
    const crashed = applyRun(stored, registry, request("name-scan", "code2"), response("name-scan", { passed: false, hash: 2, seed: 2, status: "runtime_error" }), NOW + 1, 0);
    expect(crashed.save.code["name-scan"].files[0].content).toBe("code1"); // a crash never stores code
    const next = applyRun(crashed.save, registry, request("name-scan", "code2"), response("name-scan", { passed: false, hash: 2, seed: 3 }), NOW + 2, 0);
    expect(next.change).toMatchObject({ kind: "fail", counted: false });
    expect(next.save).not.toBe(crashed.save);
    expect(next.save.code["name-scan"].files[0].content).toBe("code2");
    expect(next.save.progress.objectives["name-scan"].failedRuns).toBe(crashed.save.progress.objectives["name-scan"].failedRuns);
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

  it("unlocks the worked solution after 2 failed runs, then marks the next pass assisted and pays it 1 XP", () => {
    let save = empty();
    expect(viewSolution(save, registry, "name-scan", NOW).ok).toBe(false);
    save = failRun(save, "name-scan", 1).save;
    expect(save.progress.objectives["name-scan"].solutionUnlocked).toBe(false);
    expect(viewSolution(save, registry, "name-scan", NOW).ok).toBe(false);
    const second = failRun(save, "name-scan", 2);
    expect(second.change).toMatchObject({ kind: "fail", solutionJustUnlocked: true });
    save = second.save;
    const viewed = viewSolution(save, registry, "name-scan", NOW);
    expect(viewed.ok).toBe(true);
    save = viewed.ok ? viewed.value : save;
    // The assisted pass earns nothing, even with new code and a new seed.
    const assisted = run(save, "name-scan", { passed: true, hash: 6, seed: 6 });
    expect(assisted.change).toMatchObject({ kind: "pass", assisted: true, credited: false, xp: 1 });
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

describe("Show me opens on the 2nd not-right run, typos included (founder, 23 Dec 2026)", () => {
  const typo = (save: Save, objective: string, status: "compile_error" | "gate_error", code: string): ReturnType<typeof applyRun> =>
    applyRun(save, registry, request(objective, code), response(objective, { passed: false, hash: 7, seed: 7, status }), NOW, 0);

  it.each(["compile_error", "gate_error"] as const)("2 runs that end in %s open it, and change nothing else", (status) => {
    const first = typo(empty(), "name-scan", status, "a");
    expect(first.change).toMatchObject({ kind: "fail", counted: false, solutionJustUnlocked: false });
    expect(first.save.progress.objectives["name-scan"]).toMatchObject({ failedRuns: 0, notRightRuns: 1, solutionUnlocked: false, lastRunHash: null });
    const second = typo(first.save, "name-scan", status, "b");
    expect(second.change).toMatchObject({ kind: "fail", counted: false, solutionJustUnlocked: true });
    expect(second.save.progress.objectives["name-scan"]).toMatchObject({ failedRuns: 0, notRightRuns: 2, solutionUnlocked: true });
    expect(second.save.progress.concepts["B2.1.2"]).toBeUndefined();
    expect(second.save.code).toEqual(empty().code);
    expect(viewSolution(second.save, registry, "name-scan", NOW).ok).toBe(true);
  });

  it("the quiet way (unlockSolution) opens the worked solution without a wrong run and changes nothing else", () => {
    const save = empty();
    expect(unlockSolution(save, registry, "no-such-objective", NOW).ok).toBe(false);
    const opened = unlockSolution(save, registry, "name-scan", NOW);
    if (!opened.ok) throw new Error("unlock refused");
    expect(opened.value.progress.objectives["name-scan"]).toMatchObject({ solutionUnlocked: true, failedRuns: 0, notRightRuns: 0, status: "open" });
    expect(opened.value.code).toEqual(save.code);
    expect(opened.value.progress.concepts).toEqual(save.progress.concepts);
    expect(viewSolution(opened.value, registry, "name-scan", NOW).ok).toBe(true);
    // Again: the same save, nothing new.
    const again = unlockSolution(opened.value, registry, "name-scan", NOW + 1);
    expect(again.ok && again.value).toBe(opened.value);
  });

  const crashOf = (save: Save, n: number) =>
    applyRun(save, registry, request("name-scan", `crash${n}`), { ...response("name-scan", { passed: false, hash: 0, seed: 0 }), status: "runtime_error", verdict: null, run: { frames: [] } as never }, NOW, 0);

  it("a typo and a wrong result together open it, in either order", () => {
    const wrongThenTypo = typo(run(empty(), "name-scan", { passed: false, hash: 1, seed: 1 }).save, "name-scan", "compile_error", "z");
    expect(wrongThenTypo.save.progress.objectives["name-scan"]).toMatchObject({ failedRuns: 1, notRightRuns: 2, solutionUnlocked: true });
    const typoThenCrash = crashOf(typo(empty(), "name-scan", "gate_error", "y").save, 5);
    expect(typoThenCrash.save.progress.objectives["name-scan"]).toMatchObject({ failedRuns: 1, notRightRuns: 2, solutionUnlocked: true });
  });

  it("1 typo alone does not open it", () => {
    expect(typo(empty(), "name-scan", "compile_error", "a").save.progress.objectives["name-scan"].solutionUnlocked).toBe(false);
  });

  it("never counts our own faults: infra_error, runner_busy, quota_exhausted, objective_locked, a time limit without a run", () => {
    let save = empty();
    for (const status of ["infra_error", "runner_busy", "quota_exhausted", "objective_locked"] as const) {
      const result = applyRun(save, registry, request("name-scan", "q"), response("name-scan", { passed: false, hash: 8, seed: 8, status }), NOW, 0);
      expect(result.change).toMatchObject({ kind: "ignored" });
      save = result.save;
    }
    const noRun = applyRun(save, registry, request("name-scan", "q"), { ...response("name-scan", { passed: false, hash: 0, seed: 0 }), status: "time_limit", verdict: null, run: null }, NOW, 0);
    expect(noRun.save).toBe(save);
    expect(save.progress.objectives["name-scan"]).toBeUndefined();
  });

  it("a typo reply for another objective, or on a locked island, is ignored", () => {
    const wrong = applyRun(empty(), registry, request("name-scan", "q"), response("first-sprout", { passed: false, hash: 8, seed: 8, status: "compile_error" }), NOW, 0);
    expect(wrong.change).toMatchObject({ kind: "ignored", reason: "objective-mismatch" });
  });
});

describe("what never changes the save (bug C15)", () => {
  const statuses: ReadonlyArray<RunStatus> = [
    "objective_locked",
    "infra_error",
    "runner_busy",
    "quota_exhausted",
  ];

  function someProgress(): Save {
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
    const result = applyRun(save, registry, request("name-scan", "code3"), reply, NOW + 5, 0);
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
      const result = applyRun(save, registry, request("name-scan", "code3"), reply, NOW + 5, 0);
      expect(result.change.kind).toBe("ignored");
      expect(result.save).toBe(save);
      expect(JSON.stringify(result.save)).toBe(before);
    }
  });

  it("ignores a reply for another objective, an unknown objective and a drill or debug run", () => {
    const save = someProgress();
    const wrong = applyRun(save, registry, request("name-scan"), response("first-sprout", { passed: true, hash: 3, seed: 3 }), NOW, 0);
    expect(wrong.change).toEqual({ kind: "ignored", reason: "objective-mismatch" });
    const unknown = applyRun(save, registry, request("no-such-thing"), response("no-such-thing", { passed: true, hash: 3, seed: 3 }), NOW, 0);
    expect(unknown.change).toEqual({ kind: "ignored", reason: "unknown-objective" });
    for (const mode of ["drill", "debug"] as const) {
      const result = applyRun(save, registry, request("name-scan", "c", mode), response("name-scan", { passed: true, hash: 3, seed: 3 }), NOW, 0);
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

describe("crashes and endless loops (user ruling 2026-12-12)", () => {
  const crashStatuses = ["runtime_error", "time_limit", "memory_limit"] as const;

  function crashReply(objectiveId: string, status: (typeof crashStatuses)[number]): RunResponseV2 {
    // A crash or an endless loop of the player's program has a run part (frames so far); time_limit with run null never reached it.
    return { ...response(objectiveId, { passed: false, hash: 0, seed: 0 }), status, verdict: null, run: { frames: [] } as never };
  }

  function crash(save: Save, objectiveId: string, n: number, status: (typeof crashStatuses)[number] = "runtime_error") {
    return applyRun(save, registry, request(objectiveId, `crash${n}`), crashReply(objectiveId, status), NOW + n, 0);
  }

  function seeded(): Save {
    let save = empty();
    save = run(save, "first-sprout", { passed: true, hash: 1, seed: 1 }).save;
    save = run(save, "name-scan", { passed: false, hash: 2, seed: 2 }).save;
    return save;
  }

  /** Everything the ruling forbids a crash to change, with the help fields of the run's objective and concepts blanked. */
  function withoutHelpFields(save: Save, objectiveId: string): unknown {
    const copy = JSON.parse(JSON.stringify(save)) as Save & Record<string, unknown>;
    const progress = copy.progress as unknown as { objectives: Record<string, Record<string, unknown>>; concepts: Record<string, Record<string, unknown>> };
    const objective = progress.objectives[objectiveId];
    delete objective.failedRuns;
    delete objective.notRightRuns;
    delete objective.solutionUnlocked;
    delete objective.lastRunHash;
    for (const concept of registry.conceptsOf.get(objectiveId) ?? []) {
      delete progress.concepts[concept]?.failStreak;
      delete progress.concepts[concept]?.recapDue;
    }
    delete (copy as Record<string, unknown>).updatedAt;
    return copy;
  }

  it.each(crashStatuses)("counts a %s run with changed code", (status) => {
    const result = crash(seeded(), "name-scan", 1, status);
    expect(result.change).toMatchObject({ kind: "fail", counted: true });
    expect(result.save.progress.objectives["name-scan"]).toMatchObject({ failedRuns: 2, lastRunHash: runHash(request("name-scan", "crash1").files) });
    expect(result.save.progress.concepts["B2.1.2"].failStreak).toBe(2);
  });

  it("counts the first run of an objective, even a crash with no verdict", () => {
    const result = crash(empty(), "name-scan", 1, "memory_limit");
    expect(result.change).toMatchObject({ kind: "fail", counted: true });
    expect(result.save.progress.objectives["name-scan"]).toMatchObject({ status: "open", failedRuns: 1 });
  });

  it("counts the same crashing code sent twice once", () => {
    const first = crash(empty(), "name-scan", 1);
    const again = crash(first.save, "name-scan", 1, "time_limit");
    expect(again.change).toMatchObject({ kind: "fail", counted: false });
    expect(again.save).toBe(first.save);
    expect(again.save.progress.objectives["name-scan"].failedRuns).toBe(1);
  });

  it("does not count a crash whose code equals the previous ok run's", () => {
    const failed = run(empty(), "name-scan", { passed: false, hash: 2, seed: 2 }).save;
    const crashed = applyRun(failed, registry, request("name-scan", "code2"), crashReply("name-scan", "time_limit"), NOW, 0);
    expect(crashed.change).toMatchObject({ kind: "fail", counted: false });
    expect(crashed.save).toBe(failed);
  });

  it("sets recapDue after 3 crashes in a row and unlocks the solution after 2", () => {
    let save = empty();
    save = crash(save, "name-scan", 1).save;
    expect(save.progress.objectives["name-scan"].solutionUnlocked).toBe(false);
    save = crash(save, "name-scan", 2).save;
    expect(save.progress.objectives["name-scan"].solutionUnlocked).toBe(true);
    expect(save.progress.concepts["B2.1.2"].recapDue).toBe(false);
    const third = crash(save, "name-scan", 3, "time_limit");
    expect(third.change).toMatchObject({ kind: "fail", newRecaps: ["B2.1.2"] });
    expect(third.save.progress.concepts["B2.1.2"]).toMatchObject({ failStreak: 3, recapDue: true });
    save = crash(third.save, "name-scan", 4, "memory_limit").save;
    expect(save.progress.objectives["name-scan"]).toMatchObject({ failedRuns: 4, solutionUnlocked: true });
    expect(viewSolution(save, registry, "name-scan", NOW).ok).toBe(true);
  });

  it("mixes crashes and failing verdicts in one streak", () => {
    let save = run(empty(), "name-scan", { passed: false, hash: 1, seed: 1 }).save;
    save = crash(save, "name-scan", 2).save;
    save = run(save, "name-scan", { passed: false, hash: 3, seed: 3 }).save;
    expect(save.progress.concepts["B2.1.2"]).toMatchObject({ failStreak: 3, recapDue: true });
  });

  it.each(crashStatuses)("a %s run leaves every non-help field deep-equal", (status) => {
    const save = seeded();
    const result = crash(save, "name-scan", 1, status);
    expect(result.save).not.toBe(save);
    expect(withoutHelpFields(result.save, "name-scan")).toEqual(withoutHelpFields(save, "name-scan"));
    // Passes, credits, mastery, status, saved code, world, practice and settings in particular.
    expect(result.save.progress.objectives["name-scan"].passes).toBe(save.progress.objectives["name-scan"].passes);
    expect(result.save.progress.objectives["first-sprout"]).toBe(save.progress.objectives["first-sprout"]);
    expect(result.save.code).toBe(save.code);
    expect(result.save.xp).toBe(save.xp);
    expect(result.save.practice).toBe(save.practice);
    expect(result.save.settings).toBe(save.settings);
  });

  it("never wipes progress: a crash after passes keeps them", () => {
    let save = run(empty(), "name-scan", { passed: true, hash: 1, seed: 1 }).save;
    save = crash(save, "name-scan", 2).save;
    expect(save.progress.objectives["name-scan"]).toMatchObject({ status: "passed" });
    expect(save.progress.concepts["B2.1.2"].credits).toBe(1);
  });

  it("ignores a crash reply for another objective, with null ids, or in drill mode", () => {
    const save = seeded();
    const other = applyRun(save, registry, request("name-scan"), crashReply("first-sprout", "runtime_error"), NOW, 0);
    expect(other).toEqual({ save, change: { kind: "ignored", reason: "objective-mismatch" } });
    const nulls = applyRun(save, registry, request("name-scan"), { ...crashReply("name-scan", "time_limit"), objectiveId: null, runId: null }, NOW, 0);
    expect(nulls.save).toBe(save);
    const drill = applyRun(save, registry, request("name-scan", "c", "drill"), crashReply("name-scan", "runtime_error"), NOW, 0);
    expect(drill.save).toBe(save);
    const unknown = applyRun(save, registry, request("no-such-thing"), crashReply("no-such-thing", "runtime_error"), NOW, 0);
    expect(unknown.change).toEqual({ kind: "ignored", reason: "unknown-objective" });
  });

  it("hashes files by content and name, independent of order", () => {
    const a = { name: "A.java", content: "x" };
    const b = { name: "B.java", content: "y" };
    expect(runHash([a, b])).toBe(runHash([b, a]));
    expect(runHash([a, b])).toMatch(/^[0-9a-f]{16}$/);
    expect(runHash([a])).not.toBe(runHash([{ ...a, content: "x " }]));
    expect(runHash([a])).not.toBe(runHash([{ ...a, name: "C.java" }]));
    // FNV-1a 64 over the UTF-8 bytes of "[]", the canonical text of no files.
    expect(runHash([])).toBe("09612b07b5ecb5a5");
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
    expect(parseSave(JSON.parse(JSON.stringify(save))).ok).toBe(true);
  });
});

describe("a custom registry", () => {
  it("counts credits over the objectives it is given", () => {
    const custom = buildRegistry({
      islands: [{ id: "x", order: 1, objectives: ["a-one", "b-two"] }],
      objectives: [
        { id: "a-one", island: "x", ib: { primary: "Z1", secondary: ["Z2"] } },
        { id: "b-two", island: "x", ib: { primary: "Z1", secondary: [] } },
      ],
    });
    let save: Save = { ...empty(), unlocks: { ids: [], fieldLevel: 0, islands: ["x"] } };
    const go = (id: string, n: number) => {
      save = applyRun(save, custom, request(id, `c${n}`), response(id, { passed: true, hash: n, seed: n }), NOW, 0).save;
    };
    go("a-one", 1);
    go("a-one", 2);
    expect(save.progress.concepts["Z1"].mastered).toBe(false);
    go("b-two", 3);
    expect(save.progress.concepts["Z1"]).toMatchObject({ credits: 3, mastered: false });
    expect(save.progress.concepts["Z2"]).toMatchObject({ credits: 2, mastered: false });
  });
});
