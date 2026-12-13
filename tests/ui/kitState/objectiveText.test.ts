// @vitest-environment node
import { describe, expect, it } from "vitest";
import { getObjective, objectivesFor } from "@/lib/ui/content";
import { SIGN_ELLIPSIS, SIGN_TEXT_MAX_CHARS, briefingGoal, firstSentence, objectiveSignText } from "@/lib/ui/kit/objectiveText";

describe("briefingGoal: the objective's goal, from its briefing", () => {
  it("takes the first paragraph after the heading, its lines joined", () => {
    const briefing = "# First Sprout\n\nBossy needs wheat\non three tiles.\n\nSecond paragraph.\n\nLesson: [Sequence](lesson:B2.3.1)\n";
    expect(briefingGoal(briefing)).toBe("Bossy needs wheat on three tiles.");
  });

  it("reads first-sprout's real briefing", () => {
    expect(briefingGoal(getObjective("first-sprout").briefing)).toBe(
      "Bossy needs wheat on three tiles of the top row: (1, 0), (2, 0) and (3, 0). Bossy starts on (0, 0), the top-left tile.",
    );
  });

  it("keeps brackets and a multiplication sign, which are code, not markdown", () => {
    expect(briefingGoal(getObjective("field-grader").briefing)).toContain("farm.moisture()[0]");
    expect(briefingGoal(getObjective("compose-helpers").briefing)).toContain("water * 2 + 1");
  });

  it("turns markdown links and inline code into their text", () => {
    expect(briefingGoal("# T\n\nRead [the lesson](lesson:B2.3.1) and call `drone.plant()`.")).toBe(
      "Read the lesson and call drone.plant().",
    );
  });

  it("finds a goal in every Home Farm objective", () => {
    for (const objective of objectivesFor("home-farm")) {
      expect(briefingGoal(objective.briefing).length, objective.id).toBeGreaterThan(0);
    }
  });

  it("throws when no paragraph follows the heading, never inventing one", () => {
    expect(() => briefingGoal("# Only a title\n")).toThrow(/no paragraph/);
    expect(() => briefingGoal("# T\n\nLesson: [Sequence](lesson:B2.3.1)")).toThrow(/no paragraph/);
  });
});

describe("objectiveSignText: the work ticket's text (coordinator ruling, 2026-12-13)", () => {
  const MAX = SIGN_TEXT_MAX_CHARS;

  it("shows the content's goal when it has one", () => {
    const briefing = getObjective("first-sprout").briefing;
    expect(objectiveSignText({ briefing, goal: "Plant wheat on three tiles" })).toBe("Plant wheat on three tiles");
    expect(objectiveSignText({ briefing, goal: "  Plant wheat on three tiles " })).toBe("Plant wheat on three tiles");
  });

  it("without a goal, shows the briefing's first sentence", () => {
    expect(objectiveSignText({ briefing: getObjective("write-a-helper").briefing })).toBe("Seeds ship in packs of 6.");
    expect(objectiveSignText({ briefing: "# T\n\nWater the field. Then rest.", goal: null })).toBe("Water the field.");
  });

  it("cuts a long first sentence at the last word that fits, with an ellipsis, within 48 characters", () => {
    const sign = objectiveSignText({ briefing: getObjective("first-sprout").briefing });
    expect(sign).toBe("Bossy needs wheat on three tiles of the top…");
    expect(sign.length).toBeLessThanOrEqual(MAX);
    const exact = objectiveSignText({ briefing: getObjective("the-long-rows").briefing });
    expect(exact).toBe("Plant wheat on every tile of row 0, from (0, 0)…");
    expect(exact).toHaveLength(MAX);
  });

  it("does not end a sentence at a decimal point or inside a call", () => {
    expect(objectiveSignText({ briefing: "# T\n\nPour 3.5 litres. Then wait." })).toBe("Pour 3.5 litres.");
    expect(firstSentence("Call drone.plant() twice. Then stop.")).toBe("Call drone.plant() twice.");
    expect(firstSentence("No full stop here")).toBe("No full stop here");
  });

  it("keeps every Home Farm sign within 48 characters and whole words: content's goal, else the briefing cut", () => {
    for (const objective of objectivesFor("home-farm")) {
      const sentence = firstSentence(briefingGoal(objective.briefing));
      const sign = objectiveSignText(objective);
      expect(sign.length, objective.id).toBeLessThanOrEqual(MAX);
      if (objective.goal !== null) {
        expect(sign, objective.id).toBe(objective.goal.trim());
        continue;
      }
      if (!sign.endsWith(SIGN_ELLIPSIS)) {
        expect(sign, objective.id).toBe(sentence);
        continue;
      }
      const kept = sign.slice(0, -SIGN_ELLIPSIS.length);
      expect(sentence.startsWith(kept), objective.id).toBe(true);
      expect(sentence.charAt(kept.length), `${objective.id} is cut mid-word`).toMatch(/[\s,;:]/);
    }
  });

  it("shows first-sprout's own goal line (backend pin 24ead1e)", () => {
    expect(objectiveSignText(getObjective("first-sprout"))).toBe("Plant wheat on just the 3 tiles east of Bossy.");
  });

  it("refuses a blank goal or one over 48 characters instead of cutting content's own text", () => {
    const briefing = getObjective("first-sprout").briefing;
    expect(() => objectiveSignText({ briefing, goal: "   " })).toThrow(RangeError);
    expect(() => objectiveSignText({ briefing, goal: "x".repeat(MAX + 1) })).toThrow(RangeError);
  });

  it("refuses a first sentence with no word break to cut at", () => {
    expect(() => objectiveSignText({ briefing: `# T\n\n${"a".repeat(60)}.` })).toThrow(/no word break/);
  });
});
