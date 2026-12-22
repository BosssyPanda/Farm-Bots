/**
 * Harbor Warehouse's block build, run inside the island worker: the island with the crane, warehouse, harbourmaster's
 * office, net loft, kiosk and container stack, its two islets, and the site data its scene needs (where the parts, boats,
 * creatures, lamps and clutter stand). Values from look-samples commit 587a904, blocky/islands/harbor/index.js and plan.js.
 * Worker-only: it imports the voxel build. Nothing in the payload is a function, a voxel world or a build report:
 * structured clone takes it all (the typed arrays travel as they are).
 *
 * The page has no voxel world. The movable parts bake the lantern light of their cells at build time (moveParts.mjs), so
 * the cells they read travel as one sorted Uint32Array (harbor.mjs packLight).
 */
import { buildHarbor, packLight, type BoatSlot, type Blocks, type BuoyCall, type HarborClutter, type HarborPlanSite, type PackedLight } from "@/components/world/blocky/islands/harbor/harbor.mjs";
import { countsOf, islandPartOf, mainIslandPartOf, type IslandBuild, type IsletPart } from "@/components/world/host/islandPayload";

/** What Harbor Warehouse's scene reads beyond the meshes (everything is data). */
export interface HarborSite {
  /** plan.mjs SITE: the footprints and places of the buildings, the stage, the basin and the islets (blocks). */
  readonly plan: HarborPlanSite;
  readonly partAnchors: Readonly<Record<string, Readonly<Record<string, Blocks>>>>;
  readonly boatSlots: { readonly queue: ReadonlyArray<BoatSlot>; readonly idle: ReadonlyArray<BoatSlot>; readonly entrance: Blocks; readonly exit: Blocks };
  readonly creatureSpots: {
    readonly gullPosts: ReadonlyArray<Blocks>;
    readonly crabSpots: ReadonlyArray<Blocks>;
    readonly sealSpots: ReadonlyArray<Blocks>;
    readonly dockCat: Blocks;
  };
  readonly clutter: ReadonlyArray<HarborClutter>;
  readonly buoyLamps: ReadonlyArray<Blocks>;
  readonly lampPosts: ReadonlyArray<Blocks>;
  readonly fallBox: { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number; readonly axis: "x" | "z" };
  /** The six standing buoys the plan drew without their parts; the movable ones stand in their places. */
  readonly buoyCalls: ReadonlyArray<BuoyCall>;
  /** Each islet's lantern glows (blocks, relative to the islet), in the islets' order. */
  readonly isletGlows: ReadonlyArray<ReadonlyArray<Blocks>>;
  /** The lantern light the movable parts read. */
  readonly light: PackedLight;
}

const BLOCK = 0.5;

export function buildHarborWarehouse(): IslandBuild<HarborSite> {
  const { island, buoyCalls } = buildHarbor();
  const main = mainIslandPartOf(island.mesh, island.kit, island.world);
  const islets: IsletPart[] = island.islets.map((islet) => ({
    ...islandPartOf(islet.mesh, islet.kit.bits, islet.world),
    at: [islet.x * BLOCK, islet.y * BLOCK, islet.z * BLOCK],
    fallBox: islet.fallBox,
  }));
  const site: HarborSite = {
    plan: island.site,
    partAnchors: island.partAnchors,
    boatSlots: island.boatSlots,
    creatureSpots: island.creatureSpots,
    clutter: island.clutter,
    buoyLamps: island.buoyLamps,
    lampPosts: island.lampPosts,
    fallBox: island.fallBox,
    buoyCalls,
    isletGlows: island.islets.map((islet) => islet.kit.glows),
    light: packLight(island.world),
  };
  return { island: main, islets, site, counts: countsOf(main, island.kit) };
}
