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

  it("finds every island coming soon in today's registry, so no island scene shows outside /dev/", () => {
    expect(ISLAND_IDS.some(isPlayable)).toBe(false);
    for (const id of ISLAND_IDS) expect(stageViewFor(`/island/${id}`), id).toEqual({ kind: "map" });
  });

  it.each(ISLAND_IDS)("draws the map under the coming-soon page of /island/%s", (id) => {
    expect(stageViewFor(`/island/${id}`, () => false)).toEqual({ kind: "map" });
  });

  it.each(ISLAND_IDS)("draws island %s on /island/<id> once it is playable", (id) => {
    expect(stageViewFor(`/island/${id}`, everyIslandPlayable)).toEqual({ kind: "island", id, look: "placeholder" });
  });

  it("decides per island", () => {
    expect(stageViewFor("/island/home-farm", onlyHomeFarm)).toEqual({ kind: "island", id: "home-farm", look: "placeholder" });
    expect(stageViewFor("/island/market-town", onlyHomeFarm)).toEqual({ kind: "map" });
  });

  it.each(ISLAND_IDS)("draws island %s on the private /dev/island/<id>, coming soon or not", (id) => {
    const look = id === "home-farm" ? "blocky" : "placeholder";
    expect(stageViewFor(`/dev/island/${id}`)).toEqual({ kind: "island", id, look });
    expect(stageViewFor(`/dev/island/${id}`, () => false)).toEqual({ kind: "island", id, look });
  });

  it("shows the approved block world on /dev/island/<id> only until step 3 (brief-world-w6 item 9)", () => {
    expect(BLOCKY_ON_PLAYER_ROUTES).toBe(false);
    expect(stageViewFor("/dev/island/home-farm")).toMatchObject({ look: "blocky" });
    expect(stageViewFor("/island/home-farm", onlyHomeFarm)).toMatchObject({ look: "placeholder" });
    expect(stageViewFor("/dev/island/market-town")).toMatchObject({ look: "placeholder" });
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
