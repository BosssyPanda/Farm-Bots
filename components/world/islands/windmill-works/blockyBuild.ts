/**
 * Windmill Works' block build, run inside the island worker: the mill yard with its tower, granary, forge, cottage, wheelwright shed,
 * bake house, Mill Floor, pond and race, its two islets, and the site data its scene needs (where the signs, the cat's perch, the
 * wheel and the control post are; the lantern light each movable model took at its rest place). Values from look-samples commit
 * 9f34654, blocky/islands/windmill/index.js and plan.js. Worker-only: it imports the voxel build. Nothing in the payload is a
 * function, a voxel world or a build report: structured clone takes it all.
 */
import { meshWorld } from "@/components/world/blocky/voxels-core.mjs";
import { buildWindmill, type LitModel, type WindmillIslet } from "@/components/world/blocky/islands/windmill/build.mjs";
import { countsOf, islandPartOf, mainIslandPartOf, type IslandBuild, type IsletPart } from "@/components/world/host/islandPayload";

/** What Windmill Works' scene reads beyond the meshes (everything is data). */
export interface WindmillSite {
  readonly fall: { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number };
  readonly chimneys: ReadonlyArray<readonly [number, number, number]>;
  readonly sparks: ReadonlyArray<readonly [number, number, number]>;
  /** Each islet's lantern glows, in the islet's own blocks. */
  readonly isletGlows: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>>;
  readonly lit: {
    readonly landmark: LitModel;
    readonly wheel: LitModel;
    readonly cat: LitModel;
    readonly catStretch: LitModel;
    readonly goose: LitModel;
    readonly gooseFlap: LitModel;
    readonly mouse: LitModel;
  };
  /** The warm and cool light each zone of the Mill Floor's movable parts takes. */
  readonly stageLight: Readonly<Record<string, readonly [number, number]>>;
  /** The tower's foot, in metres. */
  readonly towerOrigin: readonly [number, number, number];
}

/** One islet's part: its world and its details meshed together (plan.mjs finish() did that), at the sample's place in metres. */
function isletPart(spec: WindmillIslet): IsletPart {
  return { ...islandPartOf(spec.mesh, spec.kit.bits, spec.world), at: [spec.x * 0.5, spec.y * 0.5, spec.z * 0.5], fallBox: spec.fallBox };
}

export function buildWindmillWorks(): IslandBuild<WindmillSite> {
  const built = buildWindmill(meshWorld);
  const { island } = built;
  const main = mainIslandPartOf(island.mesh, island.kit, island.world);
  return {
    island: main,
    islets: island.islets.map(isletPart),
    site: {
      fall: island.fallBox,
      chimneys: island.chimneys,
      sparks: island.sparks,
      isletGlows: island.islets.map((islet) => islet.kit.glows),
      lit: built.lit,
      stageLight: built.stageLight,
      towerOrigin: built.towerOrigin,
    },
    counts: countsOf(main, island.kit),
  };
}
