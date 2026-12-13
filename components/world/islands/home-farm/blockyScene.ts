/**
 * Home Farm as data for the blocky host. Values from the approved sample, look-samples commit 6362a5d: the seed
 * is blocky/island.js's default, the cycle order is shared/timeofday.js's CYCLE, and the island opens on golden
 * hour (founder ruling k). Main-thread safe: data, and a loader for the world code's own chunk.
 */
import type { IslandScene } from "@/components/world/host/islandScene";
import type { SkyTime } from "@/lib/stores/sky";

const SKY_ORDER: ReadonlyArray<SkyTime> = Object.freeze<ReadonlyArray<SkyTime>>(["golden", "dusk", "night", "day"]);

export const HOME_FARM_SCENE: IslandScene = Object.freeze({
  id: "home-farm",
  seed: 20261212,
  sky: Object.freeze({ opening: "golden", order: SKY_ORDER }),
  world: () => import("./blockyWorld"),
});
