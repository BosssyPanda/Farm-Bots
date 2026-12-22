// @vitest-environment node
import { describe, expect, it } from "vitest";
import { IslandSceneError, checkIslandScene, type IslandScene } from "@/components/world/host/islandScene";
import { BLOCKY_BUILDER_LOADERS } from "@/components/world/islands/blockyBuilders";
import { BLOCKY_SCENES, blockySceneOf } from "@/components/world/islands/blockyScenes";
import { HARBOR_WAREHOUSE_SCENE } from "@/components/world/islands/harbor-warehouse/blockyScene";
import { HOME_FARM_SCENE } from "@/components/world/islands/home-farm/blockyScene";
import { MARKET_TOWN_SCENE } from "@/components/world/islands/market-town/blockyScene";
import { ISLAND_IDS } from "@/components/world/islands/registry";
import type { SkyTime } from "@/lib/stores/sky";

const withSky = (sky: Partial<IslandScene["sky"]>): IslandScene => ({ ...HOME_FARM_SCENE, sky: { ...HOME_FARM_SCENE.sky, ...sky } });

const BAD_SCENES: ReadonlyArray<readonly [string, IslandScene, RegExp]> = [
  ["a fractional seed", { ...HOME_FARM_SCENE, seed: 1.5 }, /seed 1.5/],
  ["an empty day cycle", withSky({ order: [] }), /no presets/],
  ["a repeated preset", withSky({ order: ["golden", "golden"] }), /repeats/],
  ["an opening the cycle never reaches", withSky({ opening: "night", order: ["golden", "day"] }), /never reaches/],
  ["an unknown time of day", withSky({ order: ["golden", "noon" as SkyTime] }), /unknown times of day noon/],
  ["a screen whose first time is not the opening light", { ...MARKET_TOWN_SCENE, screen: { ...MARKET_TOWN_SCENE.screen!, times: [{ value: "day", label: "Day" }] } }, /first time of day must be its opening light/],
  ["an empty screen text", { ...MARKET_TOWN_SCENE, screen: { ...MARKET_TOWN_SCENE.screen!, hint: " " } }, /"hint" is empty/],
  ["a camera tour naming a pose it has not got", { ...MARKET_TOWN_SCENE, camera: { ...MARKET_TOWN_SCENE.camera!, tour: ["hero", "windmill"] } }, /poses it has not got: windmill/],
  ["no world loader", { ...HOME_FARM_SCENE, world: undefined as unknown as IslandScene["world"] }, /no world loader/],
];

describe("island scenes: islands as data for the blocky host", () => {
  it("holds Home Farm's sample values: seed 20261212, opens on golden hour, cycles golden, dusk, night, day", () => {
    const { id, seed, sky } = HOME_FARM_SCENE;
    expect({ id, seed, sky }).toEqual({ id: "home-farm", seed: 20261212, sky: { opening: "golden", order: ["golden", "dusk", "night", "day"] } });
    expect(typeof HOME_FARM_SCENE.world).toBe("function");
    expect(checkIslandScene(HOME_FARM_SCENE)).toBe(HOME_FARM_SCENE);
  });

  it("looks islands up by id and refuses one without an approved block look", () => {
    expect(blockySceneOf("home-farm")).toBe(HOME_FARM_SCENE);
    expect(blockySceneOf("market-town")).toBe(MARKET_TOWN_SCENE);
    expect(blockySceneOf("harbor-warehouse")).toBe(HARBOR_WAREHOUSE_SCENE);
    expect(() => blockySceneOf("signal-lighthouse")).toThrow(/signal-lighthouse/);
  });

  it("holds Market Town's sample values: opens in the morning light, cycles morning, day, dusk, night, has its own camera and words", () => {
    const { id, sky, camera, screen } = MARKET_TOWN_SCENE;
    expect({ id, sky }).toEqual({ id: "market-town", sky: { opening: "morning", order: ["morning", "day", "dusk", "night"] } });
    expect(camera?.tour).toEqual(["hero", "tower", "field", "canal", "under", "wide", "hero"]);
    expect(screen?.name).toBe("Market Town");
    expect(screen?.times.map((time) => time.value)).toEqual(["morning", "day", "dusk", "night"]);
    expect(checkIslandScene(MARKET_TOWN_SCENE)).toBe(MARKET_TOWN_SCENE);
  });

  it("holds Harbor Warehouse's sample values: opens at blue hour, cycles blue, night, day, dusk, has its own camera and words", () => {
    const { id, sky, camera, screen } = HARBOR_WAREHOUSE_SCENE;
    expect({ id, sky }).toEqual({ id: "harbor-warehouse", sky: { opening: "blue", order: ["blue", "night", "day", "dusk"] } });
    expect(camera?.tour).toEqual(["hero", "crane", "field", "quay", "basin", "under", "wide", "hero"]);
    expect(screen?.kicker).toBe("Island 04");
    expect(screen?.name).toBe("Harbor Warehouse");
    expect(screen?.times.map((time) => time.value)).toEqual(["blue", "day", "dusk", "night"]);
    expect(checkIslandScene(HARBOR_WAREHOUSE_SCENE)).toBe(HARBOR_WAREHOUSE_SCENE);
  });

  it("keeps the page's scenes and the worker's builds in step, each under a real island id", () => {
    const scenes = Object.keys(BLOCKY_SCENES).sort();
    expect(Object.keys(BLOCKY_BUILDER_LOADERS).sort()).toEqual(scenes);
    for (const id of scenes) {
      expect(ISLAND_IDS).toContain(id);
      expect(blockySceneOf(id).id).toBe(id);
    }
  });

  it.each(BAD_SCENES)("refuses %s, naming the island", (_case, scene, problem) => {
    expect(() => checkIslandScene(scene)).toThrow(IslandSceneError);
    expect(() => checkIslandScene(scene)).toThrow(problem);
    expect(() => checkIslandScene(scene)).toThrow(new RegExp(`island "${scene.id}"`));
  });
});
