/**
 * The block build of each island in blockyScenes.ts, by island id: one line per island. Worker-only (imported by
 * the island worker's entry), because the builds import the voxel build; the page never imports this file.
 */
import type { IslandBuilder, IslandBuilders } from "@/components/world/host/islandPayload";
import { buildHarborWarehouse } from "./harbor-warehouse/blockyBuild";
import { buildHomeFarm } from "./home-farm/blockyBuild";
import { buildMarketTown } from "./market-town/blockyBuild";
import type { IslandId } from "./registry";

export const BLOCKY_BUILDERS: IslandBuilders = Object.freeze({
  "harbor-warehouse": buildHarborWarehouse,
  "home-farm": buildHomeFarm,
  "market-town": buildMarketTown,
} satisfies Partial<Record<IslandId, IslandBuilder>>);
