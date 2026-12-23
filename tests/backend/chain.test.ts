// @vitest-environment node
// The island chain on screen: what an island still needs (the words the map and the closed page show), from lib/game/islands.ts.
import { describe, expect, it } from "vitest";
import { chainNeed } from "@/lib/game/islands";
import { markNoticeShown } from "@/lib/game/notices";
import { arrivalNotice, chainSentence, chainTag } from "@/lib/ui/chainWords";
import { pass, realRegistry, saveWith } from "./fixtures/gameFixtures";

const gates = (island: string) => (realRegistry.gateConceptsOf.get(island) ?? []).map((concept) => realRegistry.gateOf.get(concept) as string);

describe("chainNeed", () => {
  it("is null for the first island and for an unknown one", () => {
    expect(chainNeed(saveWith(["home-farm"]), realRegistry, "home-farm")).toBeNull();
    expect(chainNeed(saveWith(["home-farm"]), realRegistry, "nope")).toBeNull();
  });

  it("counts the lesson challenges of the island before, with 75 percent rounded up as the need", () => {
    let save = saveWith(["home-farm"]);
    expect(chainNeed(save, realRegistry, "market-town")).toEqual({ previous: "home-farm", have: 0, required: 9, total: 12 });
    for (const [n, id] of gates("home-farm").slice(0, 4).entries()) save = pass(save, realRegistry, id, n + 1).save;
    expect(chainNeed(save, realRegistry, "market-town")).toMatchObject({ have: 4, required: 9 });
  });

  it("opens the next island at 9 of 12 and not at 8", () => {
    let save = saveWith(["home-farm"]);
    const ids = gates("home-farm");
    for (const [n, id] of ids.slice(0, 8).entries()) save = pass(save, realRegistry, id, n + 1).save;
    expect(save.unlocks.islands).toEqual(["home-farm"]);
    save = pass(save, realRegistry, ids[8], 9).save;
    expect(save.unlocks.islands).toEqual(["home-farm", "market-town"]);
  });
});

describe("the words", () => {
  it("says what is missing, in plain words", () => {
    expect(chainSentence({ previous: "home-farm", have: 4, required: 9, total: 12 }, "Home Farm")).toBe("Opens after 9 of 12 lesson challenges on Home Farm. You have 4.");
    expect(chainSentence({ previous: "home-farm", have: 0, required: 9, total: 12 }, "Home Farm")).toBe("Opens after 9 of 12 lesson challenges on Home Farm. You have 0.");
    expect(chainTag({ previous: "home-farm", have: 4, required: 9, total: 12 })).toBe("4 of 9 passed");
  });

  it("keeps the reveal notice id one the save accepts", () => {
    for (const id of ["market-town", "observatory"]) expect(markNoticeShown(saveWith(["home-farm"]), arrivalNotice(id), 1).ok).toBe(true);
  });
});
