/**
 * The block build of each island in blockyScenes.ts, by island id: one loader per island. Worker-only (imported by
 * the island worker's entry), because the builds import the voxel build; the page never imports this file.
 * Each loader is a dynamic import, so the worker fetches only the build of the island it is asked for (Home Farm's
 * visit does not download Market Town's build code); each island added here costs the others nothing.
 */
import type { IslandBuilder } from "@/components/world/host/islandPayload";
import type { IslandId } from "./registry";

export type IslandBuilderLoader = () => Promise<IslandBuilder>;

export const BLOCKY_BUILDER_LOADERS: Readonly<Partial<Record<IslandId, IslandBuilderLoader>>> = Object.freeze({
  "archive-tower": () => import("./archive-tower/blockyBuild").then((module) => module.buildArchiveTowerIsland),
  "harbor-warehouse": () => import("./harbor-warehouse/blockyBuild").then((module) => module.buildHarborWarehouse),
  "hedge-maze": () => import("./hedge-maze/blockyBuild").then((module) => module.buildHedgeMazeIsland),
  "home-farm": () => import("./home-farm/blockyBuild").then((module) => module.buildHomeFarm),
  "market-town": () => import("./market-town/blockyBuild").then((module) => module.buildMarketTown),
  observatory: () => import("./observatory/blockyBuild").then((module) => module.buildObservatory),
  "windmill-works": () => import("./windmill-works/blockyBuild").then((module) => module.buildWindmillWorks),
  "clockwork-workshop": () => import("./clockwork-workshop/blockyBuild").then((module) => module.buildClockworkWorkshop),
  "signal-lighthouse": () => import("./signal-lighthouse/blockyBuild").then((module) => module.buildSignalLighthouse),
});

/** The build of one island; rejects for an island that has no block build yet. */
export async function loadIslandBuilder(islandId: string): Promise<IslandBuilder> {
  const load = (BLOCKY_BUILDER_LOADERS as Readonly<Record<string, IslandBuilderLoader | undefined>>)[islandId];
  if (load === undefined) throw new RangeError(`island "${islandId}" has no block build yet`);
  return load();
}
