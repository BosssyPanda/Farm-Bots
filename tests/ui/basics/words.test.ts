import { describe, expect, it } from "vitest";
import { HOME_FARM_AFTER_BASICS, ISLAND_INTROS, introLinesFor } from "@/lib/ui/islandIntro";
import { BASICS_STEPS, BASICS_WORDS, answerText, askText, markWord, progressText, stepAt } from "@/lib/ui/basics/words";

describe("the approved words", () => {
  it("has 14 steps numbered in order, every chapter step existing once", () => {
    expect(BASICS_STEPS.map((s) => s.n)).toEqual(Array.from({ length: 14 }, (_, i) => i + 1));
    expect(BASICS_WORDS.chapters.flatMap((c) => c.steps)).toEqual(BASICS_STEPS.map((s) => s.n));
  });

  it("writes the progress words with the step", () => {
    expect(progressText(1)).toBe("Step 1 of 14");
    expect(progressText(9)).toBe("Step 9 of 14");
    expect(progressText(14)).toBe("Step 14 of 14");
  });

  it("shows the step 9 'Your turn.' once: the label has it, the task does not repeat it", () => {
    expect(BASICS_WORDS.buttons.tryLabel).toBe("Your turn");
    expect(stepAt(9).try.ask.startsWith("Your turn. ")).toBe(true);
    expect(askText(stepAt(9))).toBe("Make a box called weight that holds 2.5.");
    expect(askText(stepAt(1))).toBe(stepAt(1).try.ask);
  });

  it("marks the new word of a step in its text, whole word only", () => {
    for (const step of BASICS_STEPS) {
      const marked = markWord(step);
      if (marked === null) continue;
      expect(`${marked.before}${marked.word}${marked.after}`).toBe(step.text);
      expect(marked.word.toLowerCase()).toBe(step.word.toLowerCase());
    }
    expect(BASICS_STEPS.filter((s) => markWord(s) !== null).length).toBeGreaterThanOrEqual(12);
  });

  it("answers right, a plain wrong, and fills {n}, {x}, {y}", () => {
    expect(answerText(stepAt(10), "wrong", { n: 1 })).toBe("That is index 1. The first nest is 0, so count 0, 1, 2.");
    expect(answerText(stepAt(11), "wrong", { x: 1, y: 2 })).toBe("That is (1, 2). Go 2 right, then 1 down. Start at 0.");
    expect(answerText(stepAt(1), "right")).toBe(stepAt(1).try.right);
    expect(answerText(stepAt(1), "wrong")).toBe("That one is not about the eggs. Look for a number.");
  });

  it("picks the sort answer by the wrong value and the build answer by the place", () => {
    expect(answerText(stepAt(7), "wrong", { value: "12" })).toBe(stepAt(7).try.wrongFor?.["12"]);
    expect(answerText(stepAt(9), "wrong", { at: 0 })).toBe("Start with the type. 2.5 has a point, so it is a double.");
    expect(answerText(stepAt(9), "wrong", { at: 99 })).toBeNull();
  });
});

describe("Home Farm's hello", () => {
  it("is the approved shorter hello after a finished tutorial, and today's four lines otherwise", () => {
    expect(HOME_FARM_AFTER_BASICS).toEqual(BASICS_WORDS.homeFarmGreeting.proposedAfterTutorial);
    expect(ISLAND_INTROS["home-farm"]).toEqual(BASICS_WORDS.homeFarmGreeting.today);
    expect(introLinesFor("home-farm", "done")).toEqual(HOME_FARM_AFTER_BASICS);
    for (const status of ["new", "started", "skipped"] as const) expect(introLinesFor("home-farm", status)).toHaveLength(4);
    expect(introLinesFor("other-island", "done")).toBeUndefined();
  });
});
