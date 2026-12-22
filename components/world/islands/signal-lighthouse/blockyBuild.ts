/**
 * Signal Lighthouse's block build, run inside the island worker: the headland with the banded tower, the Signal Deck (without the parts a run
 * changes), the cottage, boathouse, mast, foghorn shed and workshop, its two islets, and the site data its scene needs (where the deck
 * stands, the parts the world moves: the mast's flags, the skiff, the bell buoy's bell). Values from look-samples commit 012bd1c, option A,
 * blocky/islands/lighthouse/plan.js and index.js. Worker-only: it imports the voxel build. Nothing in the payload is a function, a voxel
 * world or a build report: structured clone takes it all.
 */
import type { FallBox } from "@/components/world/blocky/island.mjs";
import { meshWorld } from "@/components/world/blocky/voxels-core.mjs";
import { BUILD_PARTS } from "@/components/world/blocky/islands/lighthouse/parts.mjs";
import { buildIsland, SITE, type LighthouseIslet, type MovingPart } from "@/components/world/blocky/islands/lighthouse/plan.mjs";
import { countsOf, islandPartOf, mainIslandPartOf, type IslandBuild, type IsletPart } from "@/components/world/host/islandPayload";

/** What Signal Lighthouse's scene reads beyond the meshes (everything is data). */
export interface LighthouseSite {
  readonly fall: FallBox;
  /** The Signal Deck: its centre cell and the truth board's corner cell, in blocks. */
  readonly deck: { readonly at: { readonly x: number; readonly z: number }; readonly truth: { readonly x: number; readonly z: number } };
  /** The tower's axis cell and how many blocks its knoll lifted it. */
  readonly tower: { readonly at: { readonly x: number; readonly z: number }; readonly dy: number };
  /** The parts the buildings did not bake: the world moves them. */
  readonly moving: { readonly flags: ReadonlyArray<MovingPart>; readonly skiff: MovingPart | null };
  /** Where Bossy hovers while a run plays: in front of the lamp row, in metres (x, z). */
  readonly hover: readonly [number, number];
  readonly isletNames: ReadonlyArray<string>;
  readonly isletBells: ReadonlyArray<MovingPart | null>;
  readonly isletGlows: ReadonlyArray<ReadonlyArray<ReadonlyArray<number>>>;
}

const BLOCK = 0.5;
/** How far south of the lamp row Bossy hovers (metres). */
const HOVER_SOUTH_METRES = 3.6;

/** One islet's part, in metres, its world and details meshed together (plan.mjs finish lit them). */
function isletPart(spec: LighthouseIslet): IsletPart {
  if (spec.mesh === null) throw new TypeError(`islet "${spec.name}" was not meshed`);
  return { ...islandPartOf(spec.mesh, spec.kit.bits, spec.world), at: [spec.x * BLOCK, spec.y * BLOCK, spec.z * BLOCK], fallBox: spec.fallBox };
}

export function buildSignalLighthouse(): IslandBuild<LighthouseSite> {
  const island = buildIsland(BUILD_PARTS, { option: "A" }).finish(meshWorld);
  if (island.mesh === null) throw new TypeError("Signal Lighthouse was not meshed");
  const main = mainIslandPartOf(island.mesh, island.kit, island.world);
  const lamp3 = island.kit.anchors.deck_lamp3;
  const lamp4 = island.kit.anchors.deck_lamp4;
  return {
    island: main,
    islets: island.islets.map(isletPart),
    site: {
      fall: island.fall,
      deck: { at: SITE.deck.at, truth: SITE.truth },
      tower: { at: island.tower.at, dy: island.tower.dy },
      moving: island.moving,
      hover: [((lamp3[0] + lamp4[0]) / 2) * BLOCK, lamp3[2] * BLOCK + HOVER_SOUTH_METRES],
      isletNames: island.islets.map((islet) => islet.name),
      isletBells: island.islets.map((islet) => islet.moving.bell ?? null),
      isletGlows: island.islets.map((islet) => islet.kit.glows),
    },
    counts: countsOf(main, island.kit),
  };
}
