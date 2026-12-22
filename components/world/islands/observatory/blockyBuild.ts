/**
 * The Observatory's block build, run inside the island worker: the island with the Great Dome, the Data Board, the Forecast Field and the
 * Gene Rack, its two islets, and the site data its scene needs (the starfall, the lens-glints, where the dome stands, the stage's anchors,
 * the lantern light of the dome's moving parts, the islets' names and glows). Values from look-samples commit 17ecbbc, option A,
 * blocky/islands/observatory/plan.js. Worker-only: it imports the voxel build. Nothing in the payload is a function, a voxel world or a
 * build report: structured clone takes it all.
 */
import type { FallBox } from "@/components/world/blocky/island.mjs";
import { meshWorld } from "@/components/world/blocky/voxels-core.mjs";
import { LANDMARK } from "@/components/world/blocky/islands/observatory/landmarks.mjs";
import { bakeModelLight, type ModelLight } from "@/components/world/blocky/islands/observatory/modelLight.mjs";
import { buildIsland, type ObservatoryIslet } from "@/components/world/blocky/islands/observatory/plan.mjs";
import { countsOf, islandPartOf, mainIslandPartOf, type IslandBuild, type IsletPart } from "@/components/world/host/islandPayload";

/** What the Observatory's scene reads beyond the meshes (everything is data). */
export interface ObservatorySite {
  readonly fallBox: FallBox;
  readonly lensGlints: ReadonlyArray<ReadonlyArray<number>>;
  readonly landmarkAt: { readonly x: number; readonly z: number };
  readonly mastCell: { readonly x: number; readonly z: number };
  readonly stageAnchors: Record<string, ReadonlyArray<number> | ReadonlyArray<ReadonlyArray<number>>>;
  readonly modelLight: { readonly landmark: ModelLight };
  readonly isletNames: ReadonlyArray<string>;
  readonly isletGlows: ReadonlyArray<ReadonlyArray<ReadonlyArray<number>>>;
}

const BLOCK = 0.5;

/** One islet's part, in metres, its world and details meshed together (plan.mjs finish lit them). */
function isletPart(spec: ObservatoryIslet): IsletPart {
  if (spec.mesh === null) throw new TypeError(`islet "${spec.name}" was not meshed`);
  return { ...islandPartOf(spec.mesh, spec.kit.bits, spec.world), at: [spec.x * BLOCK, spec.y * BLOCK, spec.z * BLOCK], fallBox: spec.fallBox };
}

export function buildObservatory(): IslandBuild<ObservatorySite> {
  const island = buildIsland({ landmark: { build: LANDMARK.build, size: LANDMARK.size } }, { option: "A" }).finish(meshWorld);
  if (island.mesh === null) throw new TypeError("the Observatory was not meshed");
  const main = mainIslandPartOf(island.mesh, island.kit, island.world);
  const at = island.site.landmarkAt;
  return {
    island: main,
    islets: island.islets.map(isletPart),
    site: {
      fallBox: island.fallBox,
      lensGlints: island.lensGlints,
      landmarkAt: { x: at.x, z: at.z },
      mastCell: { x: island.site.mastCell.x, z: island.site.mastCell.z },
      stageAnchors: island.stage,
      modelLight: { landmark: bakeModelLight({ model: LANDMARK.model, world: island.world, origin: [at.x * BLOCK, 0, at.z * BLOCK] }) },
      isletNames: island.islets.map((islet) => islet.name),
      isletGlows: island.islets.map((islet) => islet.kit.glows),
    },
    counts: countsOf(main, island.kit),
  };
}
