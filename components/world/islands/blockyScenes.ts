/**
 * Islands with an approved block look, as data for the blocky host: one line per island. The host looks islands
 * up here and names none itself. Main-thread safe (data only); the builds are in blockyBuilders.ts, worker-only.
 */
import { checkIslandScene, type IslandScene } from "@/components/world/host/islandScene";
import { ARCHIVE_TOWER_SCENE } from "./archive-tower/blockyScene";
import { CLOCKWORK_WORKSHOP_SCENE } from "./clockwork-workshop/blockyScene";
import { HARBOR_WAREHOUSE_SCENE } from "./harbor-warehouse/blockyScene";
import { HEDGE_MAZE_SCENE } from "./hedge-maze/blockyScene";
import { HOME_FARM_SCENE } from "./home-farm/blockyScene";
import { MARKET_TOWN_SCENE } from "./market-town/blockyScene";
import { OBSERVATORY_SCENE } from "./observatory/blockyScene";
import { WINDMILL_WORKS_SCENE } from "./windmill-works/blockyScene";
import { SIGNAL_LIGHTHOUSE_SCENE } from "./signal-lighthouse/blockyScene";
import type { IslandId } from "./registry";

export const BLOCKY_SCENES: Readonly<Record<string, IslandScene | undefined>> = Object.freeze({
  "archive-tower": checkIslandScene(ARCHIVE_TOWER_SCENE),
  "harbor-warehouse": checkIslandScene(HARBOR_WAREHOUSE_SCENE),
  "hedge-maze": checkIslandScene(HEDGE_MAZE_SCENE),
  "home-farm": checkIslandScene(HOME_FARM_SCENE),
  "market-town": checkIslandScene(MARKET_TOWN_SCENE),
  observatory: checkIslandScene(OBSERVATORY_SCENE),
  "windmill-works": checkIslandScene(WINDMILL_WORKS_SCENE),
  "clockwork-workshop": checkIslandScene(CLOCKWORK_WORKSHOP_SCENE),
  "signal-lighthouse": checkIslandScene(SIGNAL_LIGHTHOUSE_SCENE),
} satisfies Partial<Record<IslandId, IslandScene>>);

export function blockySceneOf(islandId: string): IslandScene {
  const scene = BLOCKY_SCENES[islandId];
  if (scene === undefined) throw new RangeError(`island "${islandId}" has no approved block look yet`);
  return scene;
}
