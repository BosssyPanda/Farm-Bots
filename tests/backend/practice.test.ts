// @vitest-environment node
// Practice: what the player got wrong comes back (lib/game/practice.ts). Pure rules, no screen.
import { describe, expect, it } from "vitest";
import practiceIndex from "@/lib/content/practice/index.generated.json";
import { addDays } from "@/lib/game/clock";
import { answerCard, cardsLeftToday, dueCards, missedTopics, recordMiss, type PracticeContent } from "@/lib/game/practice";
import { buildRegistry } from "@/lib/game/registry";
import { createEmptySave, parseSave } from "@/lib/save/schema";
import type { Save, StepRecord } from "@/lib/save/types";

const WALK = ["watch", "predict", "tweak", "watch-2", "fill", "write"];
const CONCEPTS = ["B2.3.1", "B2.3.2", "B2.3.3", "B2.2.1", "B2.2.2"];
const steps = Object.fromEntries(CONCEPTS.map((code) => [code, WALK.map((key) => `${code}/${key}`)]));
const registry = buildRegistry(
  {
    islands: [{ id: "home-farm", order: 1, objectives: CONCEPTS.map((code) => `gate-${code}`) }],
    objectives: CONCEPTS.map((code) => ({ id: `gate-${code}`, island: "home-farm", ib: { primary: code, secondary: [] } })),
  },
  steps,
);
const content: PracticeContent = { registry, practiceOf: (code) => (CONCEPTS.includes(code) ? [`${code}/predict-2`, `${code}/fill-2`] : []) };

const D0 = "2026-03-01";
const day = (n: number) => addDays(D0, n);
const record = (solvedOnTry: number | null, extra: Partial<StepRecord> = {}): StepRecord => ({ done: true, solvedOnTry, xpPaid: 5, answerShown: false, skipped: null, ...extra });

/** A save where every step of the listed topics is done on the first try, except the given ones. */
function saveWith(finishedTopics: readonly string[], exceptions: Readonly<Record<string, StepRecord>> = {}): Save {
  const records: Record<string, StepRecord> = {};
  for (const code of finishedTopics) for (const id of steps[code]!) records[id] = record(1);
  Object.assign(records, exceptions);
  const base = createEmptySave("practice-save", 1_800_000_000_000);
  return { ...base, steps: { records, current: null } };
}

describe("what counts as missed", () => {
  it("a step solved on the 2nd try or later, or with Show me, but never a Watch or a test-out", () => {
    const save = saveWith([], {
      "B2.3.1/fill": record(2),
      "B2.3.2/write": record(1, { answerShown: true }),
      "B2.3.3/watch": record(4),
      "B2.2.1/fill": record(3, { skipped: "test-out" }),
      "B2.2.2/predict": record(1),
    });
    const missed = missedTopics(save, registry);
    expect([...missed.keys()].sort()).toEqual(["B2.3.1", "B2.3.2"]);
    expect(missed.get("B2.3.2")).toMatchObject({ step: "B2.3.2/write" });
  });

  it("a challenge with 2 wrong runs, or its Show me, brings its topic's Fill step back", () => {
    const base = saveWith([]);
    const objective = (failedRuns: number, assistNext = false) => ({ status: "open" as const, passes: [], failedRuns, lastRunHash: null, solutionUnlocked: failedRuns >= 2, assistNext });
    const one = { ...base, progress: { ...base.progress, objectives: { "gate-B2.3.1": objective(1), "gate-B2.3.2": objective(2), "gate-B2.3.3": objective(0, true) } } } as unknown as Save;
    const missed = missedTopics(one, registry);
    expect([...missed.keys()].sort()).toEqual(["B2.3.2", "B2.3.3"]);
    expect(missed.get("B2.3.2")).toMatchObject({ step: "B2.3.2/fill", tries: 3 });
  });
});

describe("the proof topic B2.3.2: Fill solved on the 3rd try", () => {
  it("the real content has both practice questions for B2.3.2", () => {
    expect(practiceIndex["B2.3.2" as keyof typeof practiceIndex]).toEqual({ island: "home-farm", practice: ["B2.3.2/predict-2", "B2.3.2/fill-2"] });
  });

  it("that step after 1 day, then predict-2 after 3 days, then fill-2 after 7 days, then nothing", () => {
    // Two other topics are finished, so the day is never empty for the wrong reason.
    let save = saveWith(["B2.3.2", "B2.3.1", "B2.3.3"], { "B2.3.2/fill": record(3) });
    save = recordMiss(save, "B2.3.2", "B2.3.2/fill", 3, D0);
    const only = (today: string) => dueCards(save, content, today).filter((card) => !card.filler);
    expect(only(D0)).toEqual([]);
    const first = only(day(1));
    expect(first).toEqual([{ concept: "B2.3.2", kind: "step", step: "B2.3.2/fill", filler: false, tries: 3 }]);
    save = answerCard(save, content, first[0]!, true, day(1));
    expect(save.review.topics["B2.3.2"]).toMatchObject({ stage: 2, due: day(4) });
    expect(only(day(3))).toEqual([]);
    const second = only(day(4));
    expect(second.map((card) => [card.kind, card.step])).toEqual([["predict-2", "B2.3.2/predict-2"]]);
    save = answerCard(save, content, second[0]!, true, day(4));
    expect(save.review.topics["B2.3.2"]).toMatchObject({ stage: 3, due: day(11) });
    expect(only(day(10))).toEqual([]);
    const third = only(day(11));
    expect(third.map((card) => [card.kind, card.step])).toEqual([["fill-2", "B2.3.2/fill-2"]]);
    save = answerCard(save, content, third[0]!, true, day(11));
    expect(save.review.topics["B2.3.2"]).toBeUndefined();
    expect(save.review.learned).toEqual(["B2.3.2"]);
    for (const n of [12, 30, 100]) expect(only(day(n))).toEqual([]);
    // A learned topic is not found missed again from the step records.
    expect(missedTopics(save, registry).has("B2.3.2")).toBe(false);
  });

  it("a return that was not right comes again the next day, at the same stage", () => {
    let save = recordMiss(saveWith(["B2.3.2"], { "B2.3.2/fill": record(2) }), "B2.3.2", "B2.3.2/fill", 2, D0);
    const card = dueCards(save, content, day(1))[0]!;
    save = answerCard(save, content, card, false, day(1));
    expect(save.review.topics["B2.3.2"]).toMatchObject({ stage: 1, due: day(2) });
    expect(dueCards(save, content, day(1)).filter((c) => !c.filler)).toEqual([]);
    expect(dueCards(save, content, day(2))[0]).toMatchObject({ kind: "step" });
  });
});

describe("the day", () => {
  it("shows at most 3 cards, the hardest first (most tries, then the one waiting longest), and never the lesson just played", () => {
    const save = saveWith([], { "B2.3.1/fill": record(2), "B2.3.2/fill": record(5), "B2.3.3/fill": record(3), "B2.2.1/fill": record(3), "B2.2.2/predict": record(2) });
    const cards = dueCards(save, content, D0);
    expect(cards.map((card) => card.concept)).toEqual(["B2.3.2", "B2.2.1", "B2.3.3"]);
    expect(dueCards(save, content, D0, { exclude: ["B2.3.2"] }).map((card) => card.concept)).toEqual(["B2.2.1", "B2.3.3", "B2.2.2"]);
  });

  it("an older save with 5 missed steps and no list gives them 3 a day, then the rest", () => {
    let save = saveWith([], { "B2.3.1/fill": record(2), "B2.3.2/fill": record(5), "B2.3.3/fill": record(3), "B2.2.1/fill": record(4), "B2.2.2/fill": record(2) });
    const monday = dueCards(save, content, D0);
    expect(monday).toHaveLength(3);
    for (const card of monday) save = answerCard(save, content, card, true, D0);
    save = { ...save, daily: { ...save.daily, day: D0, reviewCards: 3 } };
    expect(cardsLeftToday(save, D0)).toBe(0);
    expect(dueCards(save, content, D0)).toEqual([]);
    const tuesday = dueCards(save, content, day(1)).filter((card) => !card.filler);
    expect(tuesday.map((card) => card.concept).sort()).toEqual(["B2.2.2", "B2.3.1"]);
  });

  it("fewer than 3 due: filled up with finished topics not seen for the longest time; nothing due and fewer than 2 finished: no practice", () => {
    let save = saveWith(["B2.3.1", "B2.3.2", "B2.3.3"]);
    save = { ...save, review: { ...save.review, seen: { "B2.3.1": day(-5), "B2.3.3": day(-9) } } };
    const cards = dueCards(save, content, D0);
    expect(cards.map((card) => [card.concept, card.filler])).toEqual([["B2.3.2", true], ["B2.3.3", true], ["B2.3.1", true]]);
    expect(dueCards(saveWith(["B2.3.1"]), content, D0)).toEqual([]);
    expect(dueCards(saveWith([]), content, D0)).toEqual([]);
  });
});

describe("a save without the list", () => {
  it("loads with an empty list, and one with a list round-trips", () => {
    const old: Record<string, unknown> = { ...createEmptySave("old-save", 1_800_000_000_000) };
    delete old.review;
    const loaded = parseSave(old);
    expect(loaded.ok).toBe(true);
    if (loaded.ok) expect(loaded.value.review).toEqual({ topics: {}, learned: [], seen: {} });
    const withList = recordMiss(createEmptySave("new-save", 1_800_000_000_000), "B2.3.2", "B2.3.2/fill", 3, D0);
    const again = parseSave(JSON.parse(JSON.stringify(withList)));
    expect(again.ok && again.value.review).toEqual(withList.review);
  });
});
