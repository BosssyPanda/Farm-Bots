/**
 * Market Town's block build, run inside the island worker: the town with its buildings, canal, stalls and clutter, its
 * two islets, and the site data its scene needs (where the signs, perches, chimneys, clock and bell are; where the cast
 * stands). Values from look-samples commit 3541bc7, blocky/islands/market/index.js and town.js. Worker-only: it imports
 * the voxel build. Nothing in the payload is a function, a voxel world or a build report: structured clone takes it all.
 */
import type { FallBox } from "@/components/world/blocky/island.mjs";
import { meshWorld } from "@/components/world/blocky/voxels-core.mjs";
import { buildTown, type TownDress, type TownIslet } from "@/components/world/blocky/islands/market/town.mjs";
import { countsOf, islandPartOf, mainIslandPartOf, type IslandBuild, type IsletPart } from "@/components/world/host/islandPayload";

/** What Market Town's scene reads beyond the meshes (everything is data). */
export interface MarketSite {
  readonly fall: FallBox;
  readonly petals: ReadonlyArray<[number, number, number]>;
  readonly dress: Omit<TownDress, "islets">;
}

/** One islet's part: its world and its details meshed together, lit the way the island's are (index.js). */
function isletPart(spec: TownIslet): IsletPart {
  const mesh = meshWorld(spec.world);
  for (const [x0, y0, z0, x1, y1, z1, color, options] of spec.kit.details) {
    const [warm, cool] = spec.world.lightAt((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    mesh.solid.box(x0, y0, z0, x1, y1, z1, color, { emissive: options.emissive || 0, warm: options.emissive ? 1 : warm, cool });
  }
  return { ...islandPartOf(mesh, spec.kit.bits, spec.world), at: spec.at, fallBox: spec.fallBox };
}

export function buildMarketTown(): IslandBuild<MarketSite> {
  const town = buildTown().finish(meshWorld);
  const main = mainIslandPartOf(town.mesh, town.kit, town.world);
  // The town's `named`, `report` and `debugMap` are build-time helpers (functions); only the data a scene reads travels.
  const { signs, perches, chimneys, roof3, clockCentre, bell, spire, cast, lines, clutter, islets } = town.dress;
  const dress = { signs, perches, chimneys, roof3, clockCentre, bell, spire, cast, lines, clutter };
  return {
    island: main,
    islets: islets.map(isletPart),
    site: { fall: town.fall, petals: town.petals, dress },
    counts: countsOf(main, town.kit),
  };
}
