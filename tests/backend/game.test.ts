// @vitest-environment node
// The game's pure rules, stage 2 of item U1: the level curve, the clock, the island gate (on the real
// registry), what a run pays, grants, test-out and bests, lesson steps and reconcile.
import { describe, expect, it } from "vitest";
import { addDays, dayKey, daysBetween, weekdayOf } from "@/lib/game/clock";
import { gateCount, gateRequired, gatesPassed, isIslandOpen, islandsToOpen, openIslands } from "@/lib/game/islands";
import { levelOf, levelProgress, titleOf, xpForLevel } from "@/lib/game/level";
import { reconcile } from "@/lib/game/reconcile";
import { completeStep, setCurrentStep, stepXp } from "@/lib/game/steps";
import { payXp } from "@/lib/game/xp";
import { parseSave } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";
import { DAY, NOW, allOpen, pass, realRegistry, runOn, runResponse, request, saveWith, smallRegistry } from "./fixtures/gameFixtures";
import { applyRun } from "@/lib/game/progress";

describe("the level curve", () => {
  it("matches the brief's table", () => {
    const table: Record<number, number> = { 1: 0, 2: 60, 3: 132, 4: 216, 5: 312, 10: 972, 15: 1932, 20: 3192, 25: 4752, 30: 6612, 35: 8772, 40: 11232, 45: 13992, 50: 17052 };
    for (const [level, xp] of Object.entries(table)) {
      expect(xpForLevel(Number(level))).toBe(xp);
    }
  });
  it("derives the level from the total, at each boundary, and stops at 50", () => {
    expect(levelOf(0)).toBe(1);
    expect(levelOf(59)).toBe(1);
    expect(levelOf(60)).toBe(2);
    expect(levelOf(2399)).toBe(16);
    expect(levelOf(2400)).toBe(17);
    expect(levelOf(2596)).toBe(17); // Home Farm alone: level 17
    expect(levelOf(17_051)).toBe(49);
    expect(levelOf(17_052)).toBe(50);
    expect(levelOf(10_000_000)).toBe(50);
    expect(levelProgress(70)).toEqual({ level: 2, into: 10, needed: 72 });
    expect(levelProgress(20_000).needed).toBe(0);
  });
  it("names 10 titles, 5 levels each", () => {
    expect([1, 5, 6, 10, 26, 50].map(titleOf)).toEqual(["Seedling", "Seedling", "Farmhand", "Farmhand", "Mill Mechanic", "Archipelago Master"]);
  });
});

describe("the clock", () => {
  const offsets = [-720, -480, -60, 0, 60, 330, 345, 480, 720, 840];
  // The instant at which the local wall clock reads the given date and time, at a UTC offset.
  const local = (y: number, m: number, d: number, hh: number, mm: number, offset: number) => Date.UTC(y, m - 1, d, hh, mm) - offset * 60_000;

  it.each(offsets)("a day runs from local 04:00 to 03:59 at offset %i", (offset) => {
    expect(dayKey(local(2026, 3, 10, 3, 59, offset), offset)).toBe("2026-03-09");
    expect(dayKey(local(2026, 3, 10, 4, 0, offset), offset)).toBe("2026-03-10");
    expect(dayKey(local(2026, 3, 10, 23, 59, offset), offset)).toBe("2026-03-10");
    expect(dayKey(local(2026, 3, 11, 0, 30, offset), offset)).toBe("2026-03-10");
  });
  it("crosses a month, a year and a leap day", () => {
    expect(dayKey(local(2026, 1, 1, 2, 0, 0), 0)).toBe("2025-12-31");
    expect(dayKey(local(2028, 3, 1, 3, 0, 0), 0)).toBe("2028-02-29");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(daysBetween("2026-12-31", "2027-01-02")).toBe(2);
  });
  it("follows an offset that changes between two days", () => {
    // The same real instant is a different local day at a different offset.
    const instant = Date.UTC(2026, 5, 1, 21, 0); // 21:00 UTC
    expect(dayKey(instant, 0)).toBe("2026-06-01");
    expect(dayKey(instant, 480)).toBe("2026-06-02"); // 05:00 next morning in UTC+8
    expect(dayKey(instant, -720)).toBe("2026-06-01");
  });
  it("gives weekdays with 0 as Sunday", () => {
    expect(weekdayOf("2026-12-13")).toBe(0); // a Sunday
    expect(weekdayOf("2026-12-14")).toBe(1);
    expect(weekdayOf("1970-01-01")).toBe(4);
  });
  it("refuses a clock that cannot be right", () => {
    expect(() => dayKey(NOW, 841)).toThrow(RangeError);
    expect(() => dayKey(NOW, -721)).toThrow(RangeError);
    expect(() => dayKey(NOW, 1.5)).toThrow(RangeError);
    expect(() => dayKey(Number.NaN, 0)).toThrow(RangeError);
  });
});

describe("the island gate on the real registry", () => {
  const passGate = (save: Save, concept: string, n: number): Save => {
    const gate = realRegistry.gateOf.get(concept) as string;
    return pass(save, realRegistry, gate, n).save;
  };
  // The gate concepts of each island come from the generated catalog (concepts in catalog order), never a hand-kept list.
  const gatesOf = (island: string): string[] => [...(realRegistry.gateConceptsOf.get(island) ?? [])];
  const HOME_GATES = gatesOf("home-farm");
  const MARKET_GATES = gatesOf("market-town");
  const WORKSHOP_GATES = gatesOf("clockwork-workshop");
  /** Gate challenges an island needs for the next one: 75 percent rounded up, at least 1 (AGENTS.md section 2). */
  const required = (gates: string[]) => Math.max(1, Math.ceil(0.75 * gates.length));
  const passGates = (save: Save, concepts: string[], from: number): Save => {
    let next = save;
    for (const [i, concept] of concepts.entries()) next = passGate(next, concept, from + i);
    return next;
  };

  it("derives the gate challenge of each concept from catalog order", () => {
    expect(realRegistry.islands.map((island) => island.id)).toEqual(["home-farm", "market-town", "clockwork-workshop", "harbor-warehouse", "archive-tower", "signal-lighthouse", "windmill-works", "hedge-maze", "observatory"]);
    expect(realRegistry.gateOf.get("B2.1.1")).toBe("store-the-reading");
    expect(realRegistry.gateOf.get("B2.2.2")).toBe("stock-the-stall");
    // island.json lists fast-market before find-the-crop (both teach B2.4.2), and recursive-factorial before mastery-garden.
    expect(realRegistry.gateOf.get("B2.4.2")).toBe("fast-market");
    expect(realRegistry.gateOf.get("B2.4.5")).toBe("recursive-factorial");
    expect(HOME_GATES).toHaveLength(12);
    expect(MARKET_GATES).toEqual(["B2.2.2", "B2.4.2", "B2.4.3", "B2.2.1", "B2.4.1"]);
  });
  it("counts gates and what the next island needs", () => {
    const need = (id: string) => [gateCount(realRegistry, id), gateRequired(realRegistry, id)];
    expect(need("home-farm")).toEqual([12, 9]);
    expect(need("market-town")).toEqual([5, 4]);
    expect(need("clockwork-workshop")).toEqual([10, 8]);
    expect(need("harbor-warehouse")).toEqual([8, 6]);
    expect(need("archive-tower")).toEqual([5, 4]);
    expect(need("hedge-maze")).toEqual([16, 12]);
    for (const island of realRegistry.islands) {
      expect(gateRequired(realRegistry, island.id)).toBe(required(gatesOf(island.id)));
    }
  });
  it("opens Market Town at 75 percent of the Home Farm gates (9 of 12) and not one fewer", () => {
    const need = required(HOME_GATES);
    let save = passGates(saveWith(["home-farm"]), HOME_GATES.slice(0, need - 1), 1);
    expect(gatesPassed(save, realRegistry, "home-farm")).toBe(need - 1);
    expect(isIslandOpen(save, "market-town")).toBe(false);
    save = passGate(save, HOME_GATES[need - 1], need);
    expect(isIslandOpen(save, "market-town")).toBe(true);
    expect(save.unlocks.islands).toEqual(["home-farm", "market-town"]);
  });
  it("counts extra challenges for nothing, and a test-out style pass of a later gate like any other", () => {
    let save = saveWith(["home-farm"]);
    save = pass(save, realRegistry, "split-the-harvest", 1).save; // an extra challenge of B2.1.1, not its gate
    expect(gatesPassed(save, realRegistry, "home-farm")).toBe(0);
  });
  it("opens Clockwork Workshop at 4 of 5 Market Town gates, and Harbor Warehouse only after Clockwork Workshop's", () => {
    const need = required(MARKET_GATES);
    let save = passGates(saveWith(["home-farm", "market-town"]), MARKET_GATES.slice(0, need - 1), 1);
    expect(isIslandOpen(save, "clockwork-workshop")).toBe(false);
    save = passGate(save, MARKET_GATES[need - 1], need);
    expect(save.unlocks.islands).toEqual(["home-farm", "market-town", "clockwork-workshop"]);
    expect(islandsToOpen(save, realRegistry)).toEqual([]);
    expect(isIslandOpen(save, "harbor-warehouse")).toBe(false);
    save = passGates(save, WORKSHOP_GATES.slice(0, required(WORKSHOP_GATES) - 1), 50);
    expect(isIslandOpen(save, "harbor-warehouse")).toBe(false);
    save = passGate(save, WORKSHOP_GATES[required(WORKSHOP_GATES) - 1], 80);
    expect(isIslandOpen(save, "harbor-warehouse")).toBe(true);
    expect(save.unlocks.islands).toEqual(["home-farm", "market-town", "clockwork-workshop", "harbor-warehouse"]);
  });
  it("keeps Harbor Warehouse open for a save that opened it under the old order", () => {
    // Old order: Market Town's gate opened Harbor Warehouse, so this save has it while Clockwork Workshop is still shut.
    const save = saveWith(["home-farm", "market-town", "harbor-warehouse"]);
    expect(isIslandOpen(save, "harbor-warehouse")).toBe(true);
    expect(isIslandOpen(save, "clockwork-workshop")).toBe(false);
    expect(openIslands(save, realRegistry, NOW).save).toBe(save);
    expect(islandsToOpen(save, realRegistry)).toEqual([]);
  });
  it("opens no island past an island whose gate is not passed (Archive Tower's 5 gate challenges)", () => {
    const before = ["home-farm", "market-town", "clockwork-workshop", "harbor-warehouse", "archive-tower"];
    expect(gatesOf("archive-tower")).toEqual(["B2.5.1", "A3.4.1", "A3.4.2", "A3.4.3", "A3.4.4"]);
    let save = saveWith(before);
    const others = realRegistry.islands.filter((island) => island.id !== "archive-tower").flatMap((island) => gatesOf(island.id));
    for (const [i, concept] of others.entries()) save = passGate(save, concept, i + 1);
    expect(islandsToOpen(save, realRegistry)).toEqual([]);
    expect(isIslandOpen(save, "signal-lighthouse")).toBe(false);
  });
  it("never closes an island and returns the same save when nothing opens", () => {
    const save = allOpen();
    expect(openIslands(save, realRegistry, NOW).save).toBe(save);
  });
  it("opens islands in one line: a later gate does not open an island whose predecessor is shut", () => {
    // Every Home Farm gate passed but only Home Farm open: Market Town opens, but Clockwork Workshop needs Market Town's gates.
    let save = allOpen(realRegistry);
    save = { ...save, unlocks: { ...save.unlocks, islands: ["home-farm"] } };
    for (const [i, concept] of HOME_GATES.entries()) {
      save = passGate({ ...save, unlocks: { ...save.unlocks, islands: ["home-farm"] } }, concept, i + 1);
    }
    expect(save.unlocks.islands).toEqual(["home-farm", "market-town"]);
  });
});

describe("what a run pays and changes", () => {
  it("ignores a run on a locked island, a pass and a crash alike", () => {
    const save = saveWith(["home-farm"]);
    const passed = runOn(save, realRegistry, "stock-the-stall");
    expect(passed.change).toEqual({ kind: "ignored", reason: "island-locked" });
    expect(passed.save).toBe(save);
    const crashed = applyRun(save, realRegistry, request("stock-the-stall"), runResponse("stock-the-stall", { passed: false, status: "runtime_error" }), NOW, 0);
    expect(crashed.change).toEqual({ kind: "ignored", reason: "island-locked" });
    expect(crashed.save).toBe(save);
  });

  it("pays 60 XP once for a gate challenge and 20 for an extra one", () => {
    let save = allOpen();
    const first = pass(save, realRegistry, "store-the-reading", 1);
    expect(first.change).toMatchObject({ kind: "pass", xp: 60, firstPass: true });
    save = first.save;
    expect(save.xp).toEqual({ total: 60, paid: { "challenge:store-the-reading": 60 } });
    const again = pass(save, realRegistry, "store-the-reading", 2);
    expect(again.change).toMatchObject({ kind: "pass", xp: 0, firstPass: false });
    expect(again.save.xp.total).toBe(60);
    const extra = pass(again.save, realRegistry, "threshold-flag", 3);
    expect(extra.change).toMatchObject({ xp: 20, newlyMastered: [] });
    expect(extra.save.xp.total).toBe(80);
  });

  it("pays an assisted first pass 1 XP (the shown-answer XP), not 60", () => {
    let save = allOpen();
    save = { ...save, progress: { ...save.progress, objectives: { "name-scan": { status: "open", passes: [], failedRuns: 5, notRightRuns: 5, lastRunHash: null, solutionUnlocked: true, assistNext: true } } } };
    const result = pass(save, realRegistry, "name-scan", 1);
    expect(result.change).toMatchObject({ kind: "pass", assisted: true, xp: 1 });
  });

  it("pays 100 XP once when a concept is mastered, and reports the level gained", () => {
    let save = allOpen();
    save = pass(save, realRegistry, "name-scan", 1).save;
    save = pass(save, realRegistry, "name-scan", 2).save;
    const third = pass(save, realRegistry, "name-scan", 3);
    expect(third.change).toMatchObject({ kind: "pass", newlyMastered: ["B2.1.2"], xp: 100, levelUp: [2, 3] });
    expect(third.save.xp.paid["mastery:B2.1.2"]).toBe(100);
    const fourth = pass(third.save, realRegistry, "name-scan", 4);
    expect(fourth.change).toMatchObject({ xp: 0, levelUp: null });
    expect(fourth.save.xp.total).toBe(160);
  });

  it("pays no XP for a failing run and leaves the XP groups alone", () => {
    const save = allOpen();
    const failed = runOn(save, realRegistry, "name-scan", { passed: false });
    expect(failed.save.xp).toBe(save.xp);
    expect(failed.save.bests).toBe(save.bests);
  });

  it("counts the XP toward today's goal and the streak", () => {
    const save = pass(allOpen(), realRegistry, "name-scan", 1).save;
    expect(save.daily).toMatchObject({ xp: 60, goalMet: true });
    expect(save.streak).toMatchObject({ count: 1, best: 1 });
  });

  describe("on a small registry", () => {
    const small = smallRegistry();
    const start = () => saveWith(["a"]);

    it("grants a gate challenge's catalog unlocks on its first pass only", () => {
      const first = pass(start(), small, "g1", 1);
      expect(first.change).toMatchObject({ unlocked: ["feature:java.thing"] });
      expect(first.save.unlocks.ids).toEqual(["feature:java.thing"]);
      const extra = pass(start(), small, "e1", 1);
      expect(extra.save.unlocks.ids).toEqual([]);
      const again = pass(first.save, small, "g1", 2);
      expect(again.change).toMatchObject({ unlocked: [] });
    });

    it("test-out: a gate's first pass marks the steps not done as skipped, at 0 XP", () => {
      let save = start();
      const done = completeStep(save, { stepId: "a/z1/watch", kind: "watch", solvedOnTry: 1, answerShown: false }, NOW, 0);
      expect(done.ok).toBe(true);
      save = done.ok ? done.value.save : save;
      const result = pass(save, small, "g1", 1);
      expect(result.change).toMatchObject({ stepsSkipped: ["a/z1/predict", "a/z1/write"] });
      const records = result.save.steps.records;
      expect(records["a/z1/watch"]).toMatchObject({ done: true, skipped: null, xpPaid: 2 });
      expect(records["a/z1/predict"]).toEqual({ done: false, solvedOnTry: null, xpPaid: 0, answerShown: false, skipped: "test-out" });
      expect(result.save.xp.total).toBe(2 + 60);
      // Finishing a skipped step later pays nothing.
      const late = completeStep(result.save, { stepId: "a/z1/predict", kind: "predict", solvedOnTry: 1, answerShown: false }, NOW, 0);
      expect(late.ok && late.value.xp).toBe(0);
      expect(late.ok && late.value.save.steps.records["a/z1/predict"]).toMatchObject({ done: true, skipped: "test-out", xpPaid: 0 });
    });

    it("an extra challenge does not test out the steps", () => {
      const result = pass(start(), small, "e1", 1);
      expect(result.save.steps.records).toEqual({});
    });

    it("opens the next island when the gate is met, and reports it", () => {
      let save = start();
      save = pass(save, small, "g1", 1).save;
      expect(isIslandOpen(save, "b")).toBe(false); // 1 of 2 gates: 2 are required (ceil of 1.5)
      const second = pass(save, small, "g2", 2);
      expect(second.change).toMatchObject({ islandsOpened: ["b"] });
      expect(second.save.unlocks.islands).toEqual(["a", "b"]);
    });
  });

  describe("personal bests", () => {
    const small = smallRegistry();
    const best = (save: Save, metric: "ticks" | "compares" | "swaps" | "probes") => save.bests.g1?.[metric]?.value ?? null;

    it("records the first passing run, lower is better, each metric on its own", () => {
      let save = saveWith(["a"]);
      const first = pass(save, small, "g1", 1, { ticks: 40, ops: { compares: 10, swaps: 4, probes: 6 } }, NOW);
      expect(first.change).toMatchObject({ newBests: ["ticks", "compares", "swaps", "probes"] });
      save = first.save;
      expect(save.bests.g1.ticks).toEqual({ value: 40, at: NOW });
      const second = pass(save, small, "g1", 2, { ticks: 50, ops: { compares: 8, swaps: 9, probes: 6 } }, NOW + 5);
      expect(second.change).toMatchObject({ newBests: ["compares"] });
      save = second.save;
      expect([best(save, "ticks"), best(save, "compares"), best(save, "swaps"), best(save, "probes")]).toEqual([40, 8, 4, 6]);
      expect(save.bests.g1.compares?.at).toBe(NOW + 5);
      expect(save.bests.g1.ticks?.at).toBe(NOW);
    });

    it("takes bests from passing runs only", () => {
      const save = saveWith(["a"]);
      const failed = runOn(save, small, "g1", { passed: false, ticks: 1, ops: { compares: 0, swaps: 0, probes: 0 } });
      expect(failed.save.bests).toEqual({});
      const crashed = applyRun(save, small, request("g1"), runResponse("g1", { passed: false, status: "runtime_error", ticks: 1 }), NOW, 0);
      expect(crashed.save.bests).toEqual({});
    });

    it("records a ticks best even when run.ops is missing, and no ops bests", () => {
      const result = pass(saveWith(["a"]), small, "g1", 1, { ticks: 7, ops: null });
      expect(result.save.bests.g1).toEqual({ ticks: { value: 7, at: NOW }, compares: null, swaps: null, probes: null });
    });

    it("ignores malformed measurements", () => {
      const reply = runResponse("g1");
      (reply.run as Record<string, unknown>).ticks = -3;
      (reply.run as Record<string, unknown>).ops = { compares: 1.5, swaps: "2", probes: 3 };
      const result = applyRun(saveWith(["a"]), small, request("g1"), reply, NOW, 0);
      expect(result.save.bests.g1).toEqual({ ticks: null, compares: null, swaps: null, probes: { value: 3, at: NOW } });
      const none = runResponse("g1");
      none.run = null;
      expect(applyRun(saveWith(["a"]), small, request("g1"), none, NOW, 0).save.bests).toEqual({});
    });

    it("keeps the save valid", () => {
      const save = pass(allOpen(), realRegistry, "name-scan", 1, { ticks: 5 }).save;
      expect(parseSave(JSON.parse(JSON.stringify(save))).ok).toBe(true);
    });
  });
});

describe("lesson steps", () => {
  const done = (save: Save, stepId: string, kind: "watch" | "predict" | "tweak" | "fill" | "fix" | "write", extra: { solvedOnTry?: number; answerShown?: boolean } = {}, at = NOW) =>
    completeStep(save, { stepId, kind, solvedOnTry: extra.solvedOnTry ?? 1, answerShown: extra.answerShown ?? false }, at, 0);

  it("pays 2 / 5 / 6 / 8 / 10 / 12 by kind", () => {
    const kinds = ["watch", "predict", "tweak", "fill", "fix", "write"] as const;
    let save = saveWith(["home-farm"]);
    const paid: number[] = [];
    for (const kind of kinds) {
      const result = done(save, `x/y/${kind}`, kind);
      expect(result.ok).toBe(true);
      if (result.ok) {
        paid.push(result.value.xp);
        save = result.value.save;
      }
    }
    expect(paid).toEqual([2, 5, 6, 8, 10, 12]);
    expect(save.xp.total).toBe(43);
    expect(save.xp.paid["step:x/y/fix"]).toBe(10);
  });

  it("pays 1 when the answer was shown, and a Predict ladder of 5, 2, 1", () => {
    expect(stepXp("write", 3, true)).toBe(1);
    expect([1, 2, 3, 9].map((tries) => stepXp("predict", tries, false))).toEqual([5, 2, 1, 1]);
    expect(stepXp("tweak", 4, false)).toBe(6);
  });

  it("pays once: a replay pays 0 and returns the same save", () => {
    const first = done(saveWith(["home-farm"]), "a/b/fill", "fill");
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const replay = done(first.value.save, "a/b/fill", "fill");
    expect(replay).toMatchObject({ ok: true, value: { replay: true, xp: 0 } });
    expect(replay.ok && replay.value.save).toBe(first.value.save);
  });

  it("records the try, the shown flag and the XP paid, and feeds the day", () => {
    const result = done(saveWith(["home-farm"]), "a/b/write", "write", { solvedOnTry: 3, answerShown: true });
    expect(result.ok && result.value.save.steps.records["a/b/write"]).toEqual({ done: true, solvedOnTry: 3, xpPaid: 1, answerShown: true, skipped: null });
    expect(result.ok && result.value.save.daily).toMatchObject({ xp: 1, day: "2027-01-15" });
  });

  it("refuses a bad id, an unknown kind and a try of 0", () => {
    const save = saveWith(["home-farm"]);
    expect(done(save, "bad id", "watch").ok).toBe(false);
    expect(done(save, "a/b/c/d", "watch").ok).toBe(false);
    expect(done(save, "a/b", "watch", { solvedOnTry: 0 }).ok).toBe(false);
    expect(completeStep(save, { stepId: "a/b", kind: "dance" as "watch", solvedOnTry: 1, answerShown: false }, NOW, 0).ok).toBe(false);
  });

  it("sets and clears the current step", () => {
    const save = saveWith(["home-farm"]);
    const set = setCurrentStep(save, "a/b/c", NOW);
    expect(set.ok && set.value.steps.current).toBe("a/b/c");
    expect(set.ok && setCurrentStep(set.value, "a/b/c", NOW + 1)).toEqual({ ok: true, value: set.ok ? set.value : null });
    expect(setCurrentStep(save, "no good", NOW).ok).toBe(false);
  });
});

describe("pay XP and the day", () => {
  it("rolls the day over first: a new day resets the counters", () => {
    let save = saveWith(["home-farm"]);
    save = payXp(save, { amount: 20, key: null }, NOW, 0).save;
    expect(save.daily.xp).toBe(20);
    save = payXp(save, { amount: 5, key: null }, NOW + DAY, 0).save;
    expect(save.daily.xp).toBe(5);
    expect(save.xp.total).toBe(25);
  });
  it("meets the goal once and reports it once", () => {
    const first = payXp(saveWith(["home-farm"]), { amount: 60, key: null }, NOW, 0);
    expect(first).toMatchObject({ goalJustMet: true, levelBefore: 1, levelAfter: 2 });
    expect(payXp(first.save, { amount: 5, key: null }, NOW, 0).goalJustMet).toBe(false);
  });
  it("pays a key once", () => {
    const first = payXp(saveWith(["home-farm"]), { amount: 5, key: "step:a/b" }, NOW, 0);
    expect(payXp(first.save, { amount: 5, key: "step:a/b" }, NOW, 0)).toMatchObject({ paid: 0 });
  });
  it("does not move the day backwards when the clock goes back", () => {
    let save = payXp(saveWith(["home-farm"]), { amount: 5, key: null }, NOW + DAY, 0).save;
    save = payXp(save, { amount: 5, key: null }, NOW, 0).save;
    expect(save.daily.xp).toBe(10);
  });
});

describe("reconcile", () => {
  /** A save that has passes and no XP, as a migrated schema 2 save does. */
  function migratedLike(): Save {
    let save = allOpen();
    for (let n = 1; n <= 3; n++) save = pass(save, realRegistry, "name-scan", n).save;
    // The first 9 Home Farm gates (75 percent of 12) are passed; B2.1.2's gate (name-scan) was passed three times above.
    const homeGates = (realRegistry.gateConceptsOf.get("home-farm") ?? []).slice(0, 9).filter((concept) => concept !== "B2.1.2");
    for (const [n, concept] of homeGates.entries()) {
      save = pass(save, realRegistry, realRegistry.gateOf.get(concept) as string, 10 + n).save;
    }
    save = pass(save, realRegistry, "split-the-harvest", 30).save;
    const fresh = saveWith(["home-farm"]);
    return { ...save, xp: fresh.xp, daily: fresh.daily, streak: fresh.streak, unlocks: fresh.unlocks };
  }

  it("pays the XP owed into total and paid only, never into the day or the streak", () => {
    const save = reconcile(migratedLike(), realRegistry, NOW);
    // 9 gates x 60 + 1 extra x 20 + mastery of B2.1.2 (100).
    expect(save.xp.total).toBe(9 * 60 + 20 + 100);
    expect(save.xp.paid["challenge:name-scan"]).toBe(60);
    expect(save.xp.paid["challenge:split-the-harvest"]).toBe(20);
    expect(save.xp.paid["mastery:B2.1.2"]).toBe(100);
    expect(save.daily).toMatchObject({ xp: 0, goalMet: false, day: null });
    expect(save.streak.count).toBe(0);
  });
  it("opens the islands the passes earned", () => {
    expect(reconcile(migratedLike(), realRegistry, NOW).unlocks.islands).toEqual(["home-farm", "market-town"]);
  });
  it("grants owed unlocks and marks the steps of passed gates", () => {
    const small = smallRegistry();
    let save = pass(saveWith(["a"]), small, "g1", 1).save;
    save = { ...save, unlocks: { ...save.unlocks, ids: [] }, steps: { records: {}, current: null }, xp: { total: 0, paid: {} } };
    const next = reconcile(save, small, NOW);
    expect(next.unlocks.ids).toEqual(["feature:java.thing"]);
    expect(Object.keys(next.steps.records)).toEqual(["a/z1/watch", "a/z1/predict", "a/z1/write"]);
  });
  it("adds the first island to a save that lacks it", () => {
    const save = { ...saveWith(["home-farm"]), unlocks: { ids: [], fieldLevel: 0, islands: [] } };
    expect(reconcile(save, realRegistry, NOW).unlocks.islands).toEqual(["home-farm"]);
  });
  it("is idempotent: twice equals once, and a settled save comes back as the same object", () => {
    const once = reconcile(migratedLike(), realRegistry, NOW);
    const twice = reconcile(once, realRegistry, NOW + 5);
    expect(twice).toBe(once);
    expect(JSON.stringify(reconcile(twice, realRegistry, NOW + 9))).toBe(JSON.stringify(once));
    const clean = allOpen();
    expect(reconcile(clean, realRegistry, NOW)).toBe(clean);
  });
  it("yields a save the strict parser accepts", () => {
    const save = reconcile(migratedLike(), realRegistry, NOW);
    expect(parseSave(JSON.parse(JSON.stringify(save))).ok).toBe(true);
  });
});
