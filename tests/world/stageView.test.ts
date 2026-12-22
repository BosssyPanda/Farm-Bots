// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ISLAND_IDS, isPlayable, type IslandId } from "@/components/world/islands/registry";
import { BLOCKY_ON_PLAYER_ROUTES, playableIn, stageViewFor } from "@/components/world/stage/stageView";

const everyIslandPlayable = (): boolean => true;
const onlyHomeFarm = (id: IslandId): boolean => id === "home-farm";
/** What the server hands the stage in development and previews: the islands with a game screen. */
const DEV_OPEN = playableIn(["home-farm", "market-town", "harbor-warehouse", "observatory", "windmill-works", "clockwork-workshop", "archive-tower", "signal-lighthouse"]);
/** What it hands the stage on the production deployment today: only the islands whose island.json says live. */
const PRODUCTION_OPEN = playableIn(["home-farm"]);

describe("stageViewFor", () => {
  it("draws the World Map on /map", () => {
    expect(stageViewFor("/map", PRODUCTION_OPEN)).toEqual({ kind: "map", live: true });
  });

  it("keeps every island coming soon in the registry, while the play side's gate opens the islands the server lists", () => {
    expect(ISLAND_IDS.some(isPlayable)).toBe(false);
    for (const id of ISLAND_IDS) {
      const expected = id === "home-farm" || id === "market-town" || id === "harbor-warehouse" || id === "observatory" || id === "windmill-works" || id === "clockwork-workshop" || id === "archive-tower" || id === "signal-lighthouse" ? { kind: "island", id, look: "blocky" } : { kind: "island", id, look: "blocky", plain: "closed" };
      expect(stageViewFor(`/island/${id}`, DEV_OPEN), id).toEqual(expected);
    }
  });

  it("on production, where Market Town is not live, draws Home Farm on /island/home-farm and Market Town running beside its coming-soon page on /island/market-town", () => {
    expect(stageViewFor("/island/home-farm", PRODUCTION_OPEN)).toEqual({ kind: "island", id: "home-farm", look: "blocky" });
    expect(stageViewFor("/island/market-town", PRODUCTION_OPEN)).toEqual({ kind: "island", id: "market-town", look: "blocky", plain: "closed" });
  });

  it("in development and previews draws Market Town's block world on /island/market-town", () => {
    expect(stageViewFor("/island/market-town", DEV_OPEN)).toEqual({ kind: "island", id: "market-town", look: "blocky" });
  });

  it("an island the server does not list runs beside its coming-soon page, Signal Lighthouse included", () => {
    expect(stageViewFor("/island/signal-lighthouse", playableIn(["home-farm"]))).toEqual({ kind: "island", id: "signal-lighthouse", look: "blocky", plain: "closed" });
  });

  it.each(ISLAND_IDS)("draws the island itself, running, beside its coming-soon page /island/%s", (id) => {
    expect(stageViewFor(`/island/${id}`, () => false)).toMatchObject({ kind: "island", id, plain: "closed" });
  });

  it.each(ISLAND_IDS)("draws island %s on /island/<id> once it is playable", (id) => {
    const look = id === "home-farm" || id === "market-town" || id === "harbor-warehouse" || id === "hedge-maze" || id === "observatory" || id === "windmill-works" || id === "clockwork-workshop" || id === "archive-tower" || id === "signal-lighthouse" ? "blocky" : "placeholder";
    expect(stageViewFor(`/island/${id}`, everyIslandPlayable)).toEqual({ kind: "island", id, look });
  });

  it("draws the island beside the paper of /settings: the one the player comes from, else Home Farm", () => {
    expect(stageViewFor("/settings", () => false)).toEqual({ kind: "island", id: "home-farm", look: "blocky", plain: "settings" });
    expect(stageViewFor("/settings", () => false, "market-town")).toEqual({ kind: "island", id: "market-town", look: "blocky", plain: "settings" });
  });

  it("decides per island", () => {
    expect(stageViewFor("/island/home-farm", onlyHomeFarm)).toEqual({ kind: "island", id: "home-farm", look: "blocky" });
    expect(stageViewFor("/island/market-town", onlyHomeFarm)).toEqual({ kind: "island", id: "market-town", look: "blocky", plain: "closed" });
  });

  it.each(ISLAND_IDS)("draws island %s on the private /dev/island/<id>, coming soon or not", (id) => {
    const look = id === "home-farm" || id === "market-town" || id === "harbor-warehouse" || id === "hedge-maze" || id === "observatory" || id === "windmill-works" || id === "clockwork-workshop" || id === "archive-tower" || id === "signal-lighthouse" ? "blocky" : "placeholder";
    expect(stageViewFor(`/dev/island/${id}`, PRODUCTION_OPEN)).toEqual({ kind: "island", id, look });
    expect(stageViewFor(`/dev/island/${id}`, () => false)).toEqual({ kind: "island", id, look });
  });

  it("shows the approved block world wherever an island has a block scene: /dev/island/<id>, and /island/<id> once playable", () => {
    expect(BLOCKY_ON_PLAYER_ROUTES).toBe(true);
    expect(stageViewFor("/dev/island/home-farm", PRODUCTION_OPEN)).toMatchObject({ look: "blocky" });
    expect(stageViewFor("/island/home-farm", onlyHomeFarm)).toMatchObject({ look: "blocky" });
    expect(stageViewFor("/island/home-farm", () => false)).toMatchObject({ plain: "closed" });
    expect(stageViewFor("/dev/island/market-town", PRODUCTION_OPEN)).toMatchObject({ look: "blocky" });
    expect(stageViewFor("/island/market-town", everyIslandPlayable)).toMatchObject({ look: "blocky" });
    expect(stageViewFor("/dev/island/signal-lighthouse", PRODUCTION_OPEN)).toMatchObject({ look: "blocky" });
    expect(stageViewFor("/island/signal-lighthouse", everyIslandPlayable)).toMatchObject({ look: "blocky" });
  });

  it.each([
    "/",
    "",
    "/title",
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
    expect(stageViewFor(pathname, PRODUCTION_OPEN)).toEqual({ kind: "none" });
    expect(stageViewFor(pathname, everyIslandPlayable)).toEqual({ kind: "none" });
  });
});
