// What play's screens read from the save store after a run (founder ruling 2026-12-13, "More challenges in a row"):
// the top bar's level, XP into the level, XP the level needs and coins, and a challenge's latest saved code.
import { describe, expect, it } from "vitest";
import { savedSubmission, topBar } from "@/lib/client/saveReadouts";
import { createEmptySave } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";

const NOW = Date.UTC(2026, 11, 13, 7, 0, 0);

function withXpAndCoins(total: number, coins: number): Save {
  const save = createEmptySave("save-1", NOW);
  return { ...save, xp: { ...save.xp, total }, coins: { ...save.coins, count: coins } };
}

describe("topBar", () => {
  it("reads nothing before a save is loaded", () => {
    expect(topBar(null)).toBeNull();
  });

  it("starts at level 1 with the 60 XP level 1 needs and no coins", () => {
    expect(topBar(createEmptySave("save-1", NOW))).toEqual({ level: 1, into: 0, needed: 60, coins: 0, crops: 0 });
  });

  it("derives the level from the XP total: 60 XP finish level 1 and level 2 needs 72 more", () => {
    expect(topBar(withXpAndCoins(122, 35))).toEqual({ level: 2, into: 62, needed: 72, coins: 35, crops: 0 });
    expect(topBar(withXpAndCoins(132, 0))).toEqual({ level: 3, into: 0, needed: 84, coins: 0, crops: 0 });
  });
});

describe("savedSubmission", () => {
  it("is null before a save is loaded and for a challenge with no saved code", () => {
    expect(savedSubmission(null, "first-sprout")).toBeNull();
    expect(savedSubmission(createEmptySave("save-1", NOW), "first-sprout")).toBeNull();
  });

  it("is the challenge's latest saved wrapper and files", () => {
    const save = createEmptySave("save-1", NOW);
    const files = [{ name: "Strategy.java", content: "drone.plant(Crop.WHEAT);\n" }];
    const withCode: Save = { ...save, code: { ...save.code, "first-sprout": { wrapper: "strategy-body", files } } };
    expect(savedSubmission(withCode, "first-sprout")).toEqual({ wrapper: "strategy-body", files });
    expect(savedSubmission(withCode, "store-the-reading")).toBeNull();
  });
});
