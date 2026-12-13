/**
 * Home Farm's block build, run inside the island worker (port plan must-have 1): the sample's island with its
 * field left as grass (D2, `{ soil: false }`), its two islets, and the site data its field stage needs. Values
 * from look-samples commit 6362a5d, blocky/index.js (the islets) and blocky/island.js. Worker-only: it imports the
 * voxel build.
 */
import { buildIsland, buildIslet, type FallBox, type FieldSite, type Island, type IsletOptions } from "@/components/world/blocky/island.mjs";
import { fieldLayerOf, type FieldLayer } from "@/components/world/host/fieldLayer";
import { countsOf, islandPartOf, mainIslandPartOf, type IslandBuild, type IsletPart } from "@/components/world/host/islandPayload";

/** The islets the sample floats beside the island, and where (blocky/index.js). */
export const HOME_FARM_ISLETS: ReadonlyArray<{ readonly at: readonly [number, number, number]; readonly options: IsletOptions }> = Object.freeze([
  { at: [-30, 4, -6], options: { radius: 6, seed: 11 } },
  { at: [29, -3, -14], options: { radius: 4.6, seed: 29, blossom: true, fall: true } },
]);

/** What Home Farm's stage (the crop field) and its life need beyond the meshes. */
export interface HomeFarmSite {
  readonly field: FieldSite;
  readonly fall: FallBox;
  readonly petals: Island["petals"];
  readonly coop: Island["coop"];
  readonly fieldLayer: FieldLayer;
}

export function buildHomeFarm(seed: number): IslandBuild<HomeFarmSite> {
  const island = buildIsland(seed, { soil: false });
  const main = mainIslandPartOf(island.mesh, island.kit, island.world);
  const islets: IsletPart[] = HOME_FARM_ISLETS.map(({ at, options }) => {
    const built = buildIslet(options);
    return { ...islandPartOf(built.mesh, built.kit.bits, built.world), at, fallBox: built.fallBox };
  });
  return {
    island: main,
    islets,
    site: { field: island.field, fall: island.fall, petals: island.petals, coop: island.coop, fieldLayer: fieldLayerOf(island) },
    counts: countsOf(main, island.kit),
  };
}
