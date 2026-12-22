/**
 * Islands with an approved block look, as data for the blocky host: one line per island. The host looks islands
 * up here and names none itself. Main-thread safe (data only); the builds are in blockyBuilders.ts, worker-only.
 */
import { checkIslandScene, type IslandScene } from "@/components/world/host/islandScene";
import { HARBOR_WAREHOUSE_SCENE } from "./harbor-warehouse/blockyScene";
import { HOME_FARM_SCENE } from "./home-farm/blockyScene";
import { MARKET_TOWN_SCENE } from "./market-town/blockyScene";
import { SIGNAL_LIGHTHOUSE_SCENE } from "./signal-lighthouse/blockyScene";
import type { IslandId } from "./registry";

export const BLOCKY_SCENES: Readonly<Record<string, IslandScene | undefined>> = Object.freeze({
  "harbor-warehouse": checkIslandScene(HARBOR_WAREHOUSE_SCENE),
  "home-farm": checkIslandScene(HOME_FARM_SCENE),
  "market-town": checkIslandScene(MARKET_TOWN_SCENE),
  "signal-lighthouse": checkIslandScene(SIGNAL_LIGHTHOUSE_SCENE),
} satisfies Partial<Record<IslandId, IslandScene>>);

export function blockySceneOf(islandId: string): IslandScene {
  const scene = BLOCKY_SCENES[islandId];
  if (scene === undefined) throw new RangeError(`island "${islandId}" has no approved block look yet`);
  return scene;
}
