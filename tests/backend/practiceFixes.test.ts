// @vitest-environment node
// Seven errors a reviewer found in practice, gold and the crates (findings "gold-practice"): each has its test.
import { describe, expect, it } from "vitest";
import { lessonsDone } from "@/lib/game/crates";
import { answerGold, goldState, goldMissing, noteCleanPass, noteCleanPasses } from "@/lib/game/gold";
import { applyPracticeAnswer } from "@/lib/game/practiceAnswer";
import { reconcile } from "@/lib/game/reconcile";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { buildRegistry } from "@/lib/game/registry";
import { createEmptySave } from "@/lib/save/schema";
import type { Save, StepRecord } from "@/lib/save/types";
import { PRACTICE_COPY } from "@/components/screens/practice/copy";
import { todayKey } from "@/lib/ui/practice/today";
import { practiceContentOf } from "@/lib/ui/practice/content";
import { NOW } from "./fixtures/gameFixtures";

const DAY = "2026-12-23";
const T = "B2.3.2";
const content = practiceContentOf(catalogRegistry);

describe("1. a gold answer does not move the topic's practice schedule", () => {
  it("leaves review.topics alone for a gold card, and moves it for a schedule card", () => {
    let save = createEmptySave("a", NOW);
    save = { ...save, review: { ...save.review, topics: { [T]: { stage: 1, due: DAY, lessons: 0, step: `${T}/fill`, tries: 3 } } } };
    save = noteCleanPass(save, T, false);
    const gold = applyPracticeAnswer(save, content, { concept: T, kind: "predict-2", step: `${T}/predict-2`, filler: false, tries: 0 }, true, true, DAY, NOW, 0);
    expect(gold.save.review.topics[T]).toEqual(save.review.topics[T]);
    const schedule = applyPracticeAnswer(save, content, { concept: T, kind: "step", step: `${T}/fill`, filler: false, tries: 3 }, true, false, DAY, NOW, 0);
    expect(schedule.save.review.topics[T]?.stage).toBe(2);
  });
});

describe("2. crates count the lessons the rest of the game counts", () => {
  const concepts = Array.from({ length: 10 }, (_, i) => `L${String(i + 1).padStart(2, "0")}`);
  const registry = buildRegistry(
    { islands: [{ id: "a", order: 1, objectives: concepts.map((c) => `o-${c}`) }], objectives: concepts.map((c) => ({ id: `o-${c}`, island: "a", ib: { primary: c, secondary: [] } })) },
    Object.fromEntries(concepts.map((c) => [c, [`${c}/watch`, `${c}/watch-2`, `${c}/write`]])),
  );
  const done = (extra: Partial<StepRecord> = {}): StepRecord => ({ done: true, solvedOnTry: 1, xpPaid: 5, answerShown: false, skipped: null, ...extra });
  it("counts a lesson finished before watch-2 existed, and a lesson passed by test", () => {
    const records: Record<string, StepRecord> = {};
    concepts.forEach((c, i) => {
      records[`${c}/watch`] = done();
      records[`${c}/write`] = done();
      if (i >= 5) records[`${c}/watch-2`] = done();
      if (i >= 8) {
        records[`${c}/watch`] = done({ done: false, skipped: "test-out" });
        records[`${c}/write`] = done({ done: false, skipped: "test-out" });
        records[`${c}/watch-2`] = done({ done: false, skipped: "test-out" });
      }
    });
    const save: Save = { ...createEmptySave("c", NOW), steps: { records, current: null } };
    expect(lessonsDone(save, registry)).toBe(10);
  });
});

describe("3. a wrong first try is written at once", () => {
  it("a wrong gold answer keeps the button quiet, and a right one the same day does not count as first try", () => {
    const save = noteCleanPass(createEmptySave("w", NOW), T, false);
    const wrong = answerGold(save, T, "predict-2", false, DAY, NOW, 0).save;
    expect(goldState(wrong, T, DAY)).toBe("tomorrow");
    const after = answerGold(wrong, T, "predict-2", true, DAY, NOW, 0);
    expect(after.save.review.gold[T]?.predict).toBe(false);
    const nextDay = answerGold(wrong, T, "predict-2", true, "2026-12-24", NOW, 0);
    expect(nextDay.save.review.gold[T]?.predict).toBe(true);
  });
  it("a wrong schedule card moves its return on at once", () => {
    let save = createEmptySave("w", NOW);
    save = { ...save, review: { ...save.review, topics: { [T]: { stage: 2, due: DAY, lessons: 0, step: `${T}/fill`, tries: 2 } } } };
    const wrong = applyPracticeAnswer(save, content, { concept: T, kind: "predict-2", step: `${T}/predict-2`, filler: false, tries: 2 }, false, false, DAY, NOW, 0, true);
    expect(wrong.save.review.topics[T]?.due > DAY).toBe(true);
    expect(wrong.xp).toBe(0);
  });
});

describe("4. an earlier clean pass counts for Go for gold", () => {
  it("makes a note for a topic passed without Show me before gold existed, once, when the save is read", () => {
    const gate = catalogRegistry.gateOf.get(T) as string;
    const save = createEmptySave("old", NOW);
    const passed: Save = { ...save, progress: { ...save.progress, objectives: { [gate]: { status: "passed", passes: [{ at: NOW, codeHash: "0123456789abcdef", seed: 1, assisted: false, credited: true }], failedRuns: 0, notRightRuns: 0, lastRunHash: null, solutionUnlocked: false, assistNext: false } } } };
    expect(goldState(passed, T, DAY)).toBe("not-yet");
    const loaded = reconcile(passed, catalogRegistry, NOW);
    expect(goldState(loaded, T, DAY)).toBe("ready");
    expect(goldMissing(loaded, T)).toEqual(["predict-2", "fill-2"]);
    expect(noteCleanPasses(loaded, catalogRegistry)).toBe(loaded);
  });
  it("does not make one for a pass that used Show me", () => {
    const gate = catalogRegistry.gateOf.get(T) as string;
    const save = createEmptySave("old", NOW);
    const helped: Save = { ...save, progress: { ...save.progress, objectives: { [gate]: { status: "passed", passes: [{ at: NOW, codeHash: "0123456789abcdef", seed: 1, assisted: true, credited: false }], failedRuns: 0, notRightRuns: 0, lastRunHash: null, solutionUnlocked: true, assistNext: false } } } };
    expect(goldState(reconcile(helped, catalogRegistry, NOW), T, DAY)).toBe("not-yet");
  });
});

describe("5. the day is read at each use", () => {
  it("changes when the clock crosses 4 in the morning", async () => {
    const { vi } = await import("vitest");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-23T01:00:00"));
    const before = todayKey();
    vi.setSystemTime(new Date("2026-12-23T05:00:00"));
    const after = todayKey();
    vi.useRealTimers();
    expect(before).not.toBe(after);
  });
});

describe("6. the closing line when no question was right", () => {
  it("says both come again tomorrow", () => {
    expect(PRACTICE_COPY.goldPartly(0, 2)).toBe("0 of 2 right. Try both again tomorrow.");
    expect(PRACTICE_COPY.goldPartly(1, 2)).toBe("1 of 2 right. Try the other one again tomorrow.");
  });
});
