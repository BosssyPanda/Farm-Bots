/**
 * Hedge Maze's block build, run inside the island worker: the garden island with its maze, Call Rail, Topiary Tree, cottage and
 * glasshouse, its two islets, and the site data its scene needs (the pool's falls, the lamp posts, the islets' lanterns). Values from
 * look-samples commit 59f111a, blocky/islands/hedge/ (option B, the founder's pick). Worker-only: it imports the voxel build. Nothing
 * in the payload is a function, a voxel world or a build report: structured clone takes it all.
 */
import type { FallBox } from "@/components/world/blocky/island.mjs";
import { buildHedgeMaze, type HedgeIsletBuild } from "@/components/world/blocky/islands/hedge/build.mjs";
import { countsOf, islandPartOf, mainIslandPartOf, type IslandBuild, type IsletPart } from "@/components/world/host/islandPayload";

const BLOCK = 0.5;

/** What Hedge Maze's scene reads beyond the meshes (everything is data). */
export interface HedgeSite {
  /** The pool canal's falls over the east rim, in blocks. */
  readonly fall: FallBox;
  /** The six lamp posts' lantern centres, in blocks (the moths circle them). */
  readonly lampPosts: ReadonlyArray<readonly [number, number, number]>;
  /** Each islet's lantern positions, in blocks of that islet's own frame, in the order of `islets`. */
  readonly isletGlows: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>>;
  /** How many yard props the plan placed (the inventory). */
  readonly clutter: number;
}

/** One islet's part: its world and its details meshed together (island.finish did both), placed in metres as the sample's islets are. */
function isletPart(spec: HedgeIsletBuild): IsletPart {
  return { ...islandPartOf(spec.mesh, spec.kit.bits, spec.world), at: [spec.x * BLOCK, spec.y * BLOCK, spec.z * BLOCK], fallBox: spec.fallBox };
}

export function buildHedgeMazeIsland(): IslandBuild<HedgeSite> {
  const hedge = buildHedgeMaze();
  const main = mainIslandPartOf(hedge.mesh, hedge.kit, hedge.world);
  return {
    island: main,
    islets: hedge.islets.map(isletPart),
    site: {
      fall: hedge.fallBox,
      lampPosts: hedge.lampPosts,
      isletGlows: hedge.islets.map((islet) => islet.kit.glows),
      clutter: hedge.clutter.length,
    },
    counts: countsOf(main, hedge.kit),
  };
}
