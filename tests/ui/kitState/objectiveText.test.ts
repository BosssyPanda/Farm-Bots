// @vitest-environment node
import { describe, expect, it } from "vitest";
import { getObjective, objectivesFor } from "@/lib/ui/content";
import { briefingGoal } from "@/lib/ui/kit/objectiveText";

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
