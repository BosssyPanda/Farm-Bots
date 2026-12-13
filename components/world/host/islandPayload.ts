/**
 * What the island worker builds and sends back, for any island with a block build: the island's and its islets'
 * meshes as typed arrays, the plant bits with the light createGrowth reads, the kit's named points, and the
 * island's own site data (what its stage needs), so the main thread never runs the voxel build. Each island brings
 * its builder (components/world/islands/<id>/); this module holds the shared shape and the helpers builders use.
 * Worker-side, and it imports no three and no island module: the host names no island.
 *
 * The voxel world itself stays in the worker. Its uses on the page travel as data: the light each plant bit reads
 * (createGrowth calls world.lightAt) and, for a field stage, the open layer above the field (fieldLayer.ts).
 */
import type { Bit, Kit, VoxelWorld } from "@/components/world/blocky/grid.mjs";
import type { IslandMesh } from "@/components/world/blocky/island.mjs";
import type { MeshArrays } from "@/components/world/blocky/voxels-core.mjs";
import type { BuildRequest } from "./islandWorkerProtocol";

export interface IslandPart {
  /** Null when the builder is empty: the sample adds no mesh then. */
  readonly solid: MeshArrays | null;
  readonly water: MeshArrays | null;
  readonly bits: ReadonlyArray<Bit>;
  /** Warm and cool light per bit, as createGrowth reads them: world.lightAt(b.x, b.y + 0.5, b.z). */
  readonly bitLight: Float64Array;
}

/** The island itself: its part, plus the kit's named points, lantern glows and inventory. */
export interface MainIslandPart extends IslandPart {
  readonly anchors: Kit["anchors"];
  readonly glows: Kit["glows"];
  readonly inventory: Kit["inventory"];
}

export interface IsletPart extends IslandPart {
  readonly at: readonly [number, number, number];
  readonly fallBox: { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number } | null;
}

export interface BuildCounts {
  readonly solidTriangles: number;
  readonly waterTriangles: number;
  readonly bits: number;
  readonly details: number;
}

/** What an island's builder returns. `site` is the island's own data for its stage (Home Farm: its field). */
export interface IslandBuild<S> {
  readonly island: MainIslandPart;
  readonly islets: ReadonlyArray<IsletPart>;
  readonly site: S;
  readonly counts: BuildCounts;
}

export interface IslandPayload<S = unknown> extends IslandBuild<S> {
  readonly islandId: string;
  readonly seed: number;
}

export type IslandBuilder<S = unknown> = (seed: number) => IslandBuild<S>;

/** Islands with an approved block build, by island id. */
export type IslandBuilders<S = unknown> = Readonly<Record<string, IslandBuilder<S> | undefined>>;

function bitLightOf(bits: ReadonlyArray<Bit>, world: VoxelWorld): Float64Array {
  const light = new Float64Array(bits.length * 2);
  bits.forEach((bit, i) => {
    const [warm, cool] = world.lightAt(bit.x, bit.y + 0.5, bit.z);
    light[i * 2] = warm;
    light[i * 2 + 1] = cool;
  });
  return light;
}

export function islandPartOf(mesh: IslandMesh, bits: ReadonlyArray<Bit>, world: VoxelWorld): IslandPart {
  return {
    solid: mesh.solid.empty ? null : mesh.solid.toArrays(),
    water: mesh.water.empty ? null : mesh.water.toArrays(),
    bits,
    bitLight: bitLightOf(bits, world),
  };
}

export function mainIslandPartOf(mesh: IslandMesh, kit: Kit, world: VoxelWorld): MainIslandPart {
  const { anchors, glows, inventory } = kit;
  return { ...islandPartOf(mesh, kit.bits, world), anchors, glows, inventory };
}

export function countsOf(island: IslandPart, kit: Pick<Kit, "bits" | "details">): BuildCounts {
  return {
    solidTriangles: (island.solid?.index.length ?? 0) / 3,
    waterTriangles: (island.water?.index.length ?? 0) / 3,
    bits: kit.bits.length,
    details: kit.details.length,
  };
}

export function buildIslandPayload<S>(request: BuildRequest, builders: IslandBuilders<S>): IslandPayload<S> {
  const builder = builders[request.islandId];
  if (builder === undefined) throw new RangeError(`island "${request.islandId}" has no block build yet`);
  return { islandId: request.islandId, seed: request.seed, ...builder(request.seed) };
}
