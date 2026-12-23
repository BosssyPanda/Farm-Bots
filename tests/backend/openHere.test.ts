// @vitest-environment node
// Islands that are open on this copy of the game (every copy that is not the public site): the save lists them, so a
// passed challenge on island 2 to 9 counts. On the public site the list is empty and only the chain opens islands.
import { describe, expect, it } from "vitest";
import { createSaveStore } from "@/lib/client/saveStore";
import { reconcile } from "@/lib/game/reconcile";
import { createMemoryStore } from "@/lib/save/storage";
import { NOW, pass, realRegistry, saveWith } from "./fixtures/gameFixtures";

const ALL = realRegistry.islands.map((island) => island.id);
const marketObjective = [...realRegistry.islandOf].find(([, island]) => island === "market-town")?.[0] as string;

describe("reconcile with the islands this copy keeps open", () => {
  it("adds every one that is missing, in game order, once", () => {
    const save = reconcile(saveWith(["home-farm"]), realRegistry, NOW, ALL);
    expect(save.unlocks.islands).toEqual(ALL);
    expect(reconcile(save, realRegistry, NOW, ALL)).toBe(save);
  });

  it("changes nothing when the list is empty (the public site)", () => {
    const save = saveWith(["home-farm"]);
    expect(reconcile(save, realRegistry, NOW, []).unlocks.islands).toEqual(["home-farm"]);
    expect(reconcile(save, realRegistry, NOW).unlocks.islands).toEqual(["home-farm"]);
  });

  it("ignores an id the content does not have", () => {
    expect(reconcile(saveWith(["home-farm"]), realRegistry, NOW, ["no-such-island"]).unlocks.islands).toEqual(["home-farm"]);
  });
});

describe("the save store with open islands", () => {
  const make = (alwaysOpen: readonly string[]) => createSaveStore({ registry: realRegistry, kv: createMemoryStore(), now: () => NOW, newId: () => "x", alwaysOpen });

  it("lists them in a new save, so a pass on island 2 counts", () => {
    const store = make(ALL);
    expect(store.getSnapshot().save?.unlocks.islands).toEqual(ALL);
    const before = store.getSnapshot().save;
    if (before === null) throw new Error("no save");
    expect(pass(before, realRegistry, marketObjective, 1).change.kind).toBe("pass");
  });

  it("lists only Home Farm on the public site, where a pass on island 2 is still refused", () => {
    const store = make([]);
    const save = store.getSnapshot().save;
    expect(save?.unlocks.islands).toEqual(["home-farm"]);
    if (save === null) throw new Error("no save");
    expect(pass(save, realRegistry, marketObjective, 1).change.kind).toBe("ignored");
  });
});
