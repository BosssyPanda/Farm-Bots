/**
 * Clockwork Workshop's block build, run inside the island worker: the workshop island (the Assembly Floor, the gear-and-waterwheel
 * mill, the foundry, the boiler house, the yard, the iron-banded underside) and its two islets, meshed, plus the site data its
 * world needs (the slag spill, the hanging gears, the rail, the mice's yard cells, what hangs on each islet). Values from
 * look-samples commit b452884, blocky/islands/clockwork/plan.js, option B (the founder's pick). Worker-only: it imports the voxel
 * build. Nothing in the payload is a function or a voxel world: structured clone takes it all.
 */
import type { FallBox } from "@/components/world/blocky/island.mjs";
import { meshWorld } from "@/components/world/blocky/voxels-core.mjs";
import { build as buildMill } from "@/components/world/blocky/islands/clockwork/buildings/gearMill.mjs";
import { buildIsland, type Blocks, type HangingGear } from "@/components/world/blocky/islands/clockwork/plan.mjs";
import { countsOf, islandPartOf, mainIslandPartOf, type IslandBuild, type IsletPart } from "@/components/world/host/islandPayload";

const BLOCK = 0.5;

/** What hangs on one islet beyond its mesh (blocks). */
export interface IsletDress {
  readonly glows: ReadonlyArray<Blocks>;
  readonly gear: Blocks | null;
}

/** What Clockwork Workshop's world reads beyond the meshes (everything is data). */
export interface ClockworkSite {
  readonly slag: { readonly x: number; readonly z: number } | null;
  readonly slagBox: FallBox | null;
  readonly pipeEnd: Blocks | null;
  readonly landmarkLift: number;
  readonly hangingGears: ReadonlyArray<HangingGear>;
  readonly rail: { readonly x0: number; readonly x1: number; readonly z: number; readonly y: number };
  readonly mice: ReadonlyArray<{ readonly x: number; readonly z: number }>;
  readonly clutter: number;
  readonly isletDress: ReadonlyArray<IsletDress>;
}

export function buildClockworkWorkshop(): IslandBuild<ClockworkSite> {
  const island = buildIsland({ landmark: buildMill }, { option: "B" }).finish(meshWorld);
  const main = mainIslandPartOf(island.mesh, island.kit, island.world);
  const islets: IsletPart[] = island.islets.map((islet) => ({
    ...islandPartOf(islet.mesh, islet.kit.bits, islet.world),
    at: [islet.x * BLOCK, islet.y * BLOCK, islet.z * BLOCK] as const,
    fallBox: islet.fallBox,
  }));
  const site: ClockworkSite = {
    slag: island.slag === null ? null : { x: island.slag.x, z: island.slag.z },
    slagBox: island.slagBox,
    pipeEnd: island.pipeEnd,
    landmarkLift: island.landmarkLift,
    hangingGears: island.hangingGears.map(({ x, y, z, r, dir }) => ({ x, y, z, r, dir })),
    rail: { ...island.rail },
    mice: island.mice.map(({ x, z }) => ({ x, z })),
    clutter: island.clutter.length,
    isletDress: island.islets.map((islet) => ({ glows: islet.kit.glows.map((g) => [g[0], g[1], g[2]] as const), gear: islet.anchors.gear ?? null })),
  };
  return { island: main, islets, site, counts: countsOf(main, island.kit) };
}
