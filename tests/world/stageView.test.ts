// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ISLAND_IDS, isPlayable, type IslandId } from "@/components/world/islands/registry";
import { BLOCKY_ON_PLAYER_ROUTES, stageViewFor } from "@/components/world/stage/stageView";

const everyIslandPlayable = (): boolean => true;
const onlyHomeFarm = (id: IslandId): boolean => id === "home-farm";

describe("stageViewFor", () => {
  it("draws the World Map on /map", () => {
    expect(stageViewFor("/map")).toEqual({ kind: "map" });
  });

  it("keeps every island coming soon in the registry, while the play side's gate opens Home Farm alone", () => {
    expect(ISLAND_IDS.some(isPlayable)).toBe(false);
    for (const id of ISLAND_IDS) {
      const expected = id === "home-farm" ? { kind: "island", id, look: "blocky" } : { kind: "map" };
      expect(stageViewFor(`/island/${id}`), id).toEqual(expected);
    }
  });

  it("draws Home Farm on /island/home-farm by default (its kit screen runs real code), and the map on /island/market-town", () => {
    expect(stageViewFor("/island/home-farm")).toEqual({ kind: "island", id: "home-farm", look: "blocky" });
    expect(stageViewFor("/island/market-town")).toEqual({ kind: "map" });
  });

  it.each(ISLAND_IDS)("draws the map under the coming-soon page of /island/%s", (id) => {
    expect(stageViewFor(`/island/${id}`, () => false)).toEqual({ kind: "map" });
  });

  it.each(ISLAND_IDS)("draws island %s on /island/<id> once it is playable", (id) => {
    const look = id === "home-farm" || id === "market-town" ? "blocky" : "placeholder";
    expect(stageViewFor(`/island/${id}`, everyIslandPlayable)).toEqual({ kind: "island", id, look });
  });

  it("decides per island", () => {
    expect(stageViewFor("/island/home-farm", onlyHomeFarm)).toEqual({ kind: "island", id: "home-farm", look: "blocky" });
    expect(stageViewFor("/island/market-town", onlyHomeFarm)).toEqual({ kind: "map" });
  });

  it.each(ISLAND_IDS)("draws island %s on the private /dev/island/<id>, coming soon or not", (id) => {
    const look = id === "home-farm" || id === "market-town" ? "blocky" : "placeholder";
    expect(stageViewFor(`/dev/island/${id}`)).toEqual({ kind: "island", id, look });
    expect(stageViewFor(`/dev/island/${id}`, () => false)).toEqual({ kind: "island", id, look });
  });

  it("shows the approved block world wherever an island has a block scene: /dev/island/<id>, and /island/<id> once playable", () => {
    expect(BLOCKY_ON_PLAYER_ROUTES).toBe(true);
    expect(stageViewFor("/dev/island/home-farm")).toMatchObject({ look: "blocky" });
    expect(stageViewFor("/island/home-farm", onlyHomeFarm)).toMatchObject({ look: "blocky" });
    expect(stageViewFor("/island/home-farm", () => false)).toEqual({ kind: "map" });
    expect(stageViewFor("/dev/island/market-town")).toMatchObject({ look: "blocky" });
    expect(stageViewFor("/island/market-town", everyIslandPlayable)).toMatchObject({ look: "blocky" });
    expect(stageViewFor("/dev/island/harbor-warehouse")).toMatchObject({ look: "placeholder" });
    expect(stageViewFor("/island/harbor-warehouse", everyIslandPlayable)).toMatchObject({ look: "placeholder" });
  });

  it.each([
    "/",
    "",
    "/title",
    "/settings",
    "/dev",
    "/dev/world",
    "/dev/playback",
    "/dev/island",
    "/dev/island/",
    "/dev/island/atlantis",
    "/dev/island/home-farm/extra",
    "/dev/islands/home-farm",
    "/island",
    "/island/",
    "/island/atlantis",
    "/island/HOME-FARM",
    "/island/home-farm/extra",
    "/map/",
    "/map/home-farm",
    "/maps",
    "/islands/home-farm",
  ])("draws nothing on %j", (pathname) => {
    expect(stageViewFor(pathname)).toEqual({ kind: "none" });
    expect(stageViewFor(pathname, everyIslandPlayable)).toEqual({ kind: "none" });
  });
});
