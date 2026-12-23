// @vitest-environment node
// "Pass + 2 questions" (owner, 23 Dec 2026): a topic is mastered when its challenge was passed without Show me, and then both of its
// practice questions (predict-2 and fill-2) were answered right on the first try, in any order, on any day. +100 XP once.
import { describe, expect, it } from "vitest";
import { MASTERY_XP } from "@/content/economy/params";
import { answerGold, goldState, noteCleanPass } from "@/lib/game/gold";
import { createEmptySave, parseSave } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";
import { NOW, pass, realRegistry, saveWith } from "./fixtures/gameFixtures";

const DAY1 = "2026-12-23";
const DAY2 = "2026-12-24";
const fresh = (): Save => saveWith(["home-farm"]);
const gate = realRegistry.gateOf.get("B2.3.3") as string;

describe("the clean pass", () => {
  it("opens the questions for the topic, and a pass with Show me does not", () => {
    expect(goldState(fresh(), "B2.3.3", DAY1)).toBe("not-yet");
    const clean = noteCleanPass(fresh(), "B2.3.3", false);
    expect(goldState(clean, "B2.3.3", DAY1)).toBe("ready");
    expect(goldState(noteCleanPass(fresh(), "B2.3.3", true), "B2.3.3", DAY1)).toBe("not-yet");
  });
  it("three passes alone do not master a topic any more", () => {
    let save = fresh();
    for (let n = 1; n <= 3; n++) save = pass(save, realRegistry, gate, n).save;
    expect(save.progress.concepts["B2.3.3"]?.credits).toBeGreaterThanOrEqual(1);
    expect(save.progress.concepts["B2.3.3"]?.mastered).toBe(false);
  });
  it("a pass through the game marks the topic ready (no Show me)", () => {
    const save = pass(fresh(), realRegistry, gate, 1).save;
    expect(goldState(save, "B2.3.3", DAY1)).toBe("ready");
  });
});

describe("the 2 questions", () => {
  const ready = (): Save => noteCleanPass(fresh(), "B2.3.3", false);
  it("master the topic and pay 100 XP once when both are right on the first try, in either order", () => {
    const first = answerGold(ready(), "B2.3.3", "fill-2", true, DAY1, NOW, 0);
    expect(first.mastered).toBe(false);
    expect(goldState(first.save, "B2.3.3", DAY1)).toBe("ready");
    const second = answerGold(first.save, "B2.3.3", "predict-2", true, DAY1, NOW, 0);
    expect(second.mastered).toBe(true);
    expect(second.save.progress.concepts["B2.3.3"]?.mastered).toBe(true);
    expect(second.save.xp.total - ready().xp.total).toBe(MASTERY_XP);
    expect(goldState(second.save, "B2.3.3", DAY1)).toBe("done");
    const again = answerGold(second.save, "B2.3.3", "predict-2", true, DAY1, NOW, 0);
    expect(again.save.xp.total).toBe(second.save.xp.total);
  });
  it("a wrong answer keeps the button quiet until the next day", () => {
    const wrong = answerGold(ready(), "B2.3.3", "predict-2", false, DAY1, NOW, 0);
    expect(goldState(wrong.save, "B2.3.3", DAY1)).toBe("tomorrow");
    expect(goldState(wrong.save, "B2.3.3", DAY2)).toBe("ready");
  });
  it("count only after the clean pass: an answer before it is not kept", () => {
    const early = answerGold(fresh(), "B2.3.3", "predict-2", true, DAY1, NOW, 0);
    const later = noteCleanPass(early.save, "B2.3.3", false);
    const both = answerGold(answerGold(later, "B2.3.3", "fill-2", true, DAY1, NOW, 0).save, "B2.3.3", "predict-2", true, DAY1, NOW, 0);
    expect(both.mastered).toBe(true);
    const one = answerGold(later, "B2.3.3", "fill-2", true, DAY1, NOW, 0);
    expect(one.mastered).toBe(false);
  });
  it("leave a topic that was mastered in an old save mastered", () => {
    const old = fresh();
    const mastered: Save = { ...old, progress: { ...old.progress, concepts: { "B2.3.3": { credits: 3, failStreak: 0, recapDue: false, mastered: true } } } };
    expect(goldState(mastered, "B2.3.3", DAY1)).toBe("done");
  });
});

describe("the save", () => {
  it("round-trips the gold notes and loads an older save without them", () => {
    const save = noteCleanPass(fresh(), "B2.3.3", false);
    expect(parseSave(JSON.parse(JSON.stringify(save)))).toEqual({ ok: true, value: save });
    const old = JSON.parse(JSON.stringify(createEmptySave("a", NOW)));
    delete old.review.gold;
    const parsed = parseSave(old);
    expect(parsed.ok && parsed.value.review.gold).toEqual({});
  });
});
