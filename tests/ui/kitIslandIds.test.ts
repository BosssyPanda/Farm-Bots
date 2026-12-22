// @vitest-environment node
import { describe, expect, it } from "vitest";
import { KIT_ISLAND_IDS, hasKitScreen } from "@/components/screens/kitIsland/kitIslands";
import { BLOCKY_SCENES } from "@/components/world/islands/blockyScenes";
import { ISLAND_IDS } from "@/components/world/islands/registry";

describe("the islands that have the game screen", () => {
  it("are exactly the islands with a 3D world registered in blockyScenes.ts, so no island is forgotten", () => {
    expect([...KIT_ISLAND_IDS].sort()).toEqual(Object.keys(BLOCKY_SCENES).sort());
  });

  it("are registry islands, each named once", () => {
    expect(new Set(KIT_ISLAND_IDS).size).toBe(KIT_ISLAND_IDS.length);
    for (const id of KIT_ISLAND_IDS) expect(ISLAND_IDS).toContain(id);
  });

  it("hasKitScreen answers for every island from that one list", () => {
    for (const id of ISLAND_IDS) expect(hasKitScreen(id), id).toBe(KIT_ISLAND_IDS.includes(id));
  });
});
