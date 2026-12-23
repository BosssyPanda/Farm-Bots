// @vitest-environment node
// Practice for the 14 database topics (Archive Tower): their questions are playable like the Java ones, the first return is the missed
// step itself, and "Go for gold" follows the same rule as every other topic.
import { describe, expect, it } from "vitest";
import { answerGold, goldMissing, goldState, noteCleanPass } from "@/lib/game/gold";
import { answerCard, dueCards, recordMiss } from "@/lib/game/practice";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { createEmptySave } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";
import { isDatabaseTopic, practiceContentOf } from "@/lib/ui/practice/content";

const NOW = 1_800_000_000_000;
const D0 = "2026-12-23";
const content = practiceContentOf(catalogRegistry);
const DB = "A3.3.2";

describe("database topics in the practice content", () => {
  it("have their 2 questions and are playable", () => {
    expect(content.practiceOf(DB)).toEqual([`${DB}/predict-2`, `${DB}/fill-2`]);
    expect(content.playable?.(DB)).toBe(true);
    const dbTopics = [...catalogRegistry.gateOf.keys()].filter(isDatabaseTopic);
    expect(dbTopics.length).toBe(14);
    for (const code of dbTopics) expect(content.practiceOf(code)).toHaveLength(2);
  });
});

describe("a missed database step comes back", () => {
  const missed = (): Save => {
    const save = createEmptySave("db", NOW);
    return recordMiss(save, catalogRegistry, DB, `${DB}/predict`, 3, D0);
  };
  it("as the missed step itself first, then predict-2, then fill-2", () => {
    const save = { ...missed(), review: { ...missed().review, topics: { [DB]: { ...missed().review.topics[DB], lessons: 0 } } } };
    const first = dueCards(save, content, D0);
    expect(first[0]).toMatchObject({ concept: DB, kind: "step", step: `${DB}/predict` });
    const next = answerCard(save, content, first[0], true, D0);
    expect(next.review.topics[DB]?.stage).toBe(2);
  });
});

describe("gold for a database topic", () => {
  it("follows the rule of every topic: a clean pass, then both questions right on the first try", () => {
    let save = noteCleanPass(createEmptySave("db", NOW), DB, false);
    expect(goldState(save, DB, D0)).toBe("ready");
    expect(goldMissing(save, DB)).toEqual(["predict-2", "fill-2"]);
    save = answerGold(save, DB, "predict-2", true, D0, NOW, 0).save;
    const done = answerGold(save, DB, "fill-2", true, D0, NOW, 0);
    expect(done.mastered).toBe(true);
    expect(goldState(done.save, DB, D0)).toBe("done");
  });
});
