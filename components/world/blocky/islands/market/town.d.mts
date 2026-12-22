/** Types for town.mjs (Market Town's build: the island, its islets, and the data the scene reads). Keep in step with the implementation. */
import type { Kit, VoxelWorld } from '../../grid.mjs';
import type { FallBox, IslandMesh } from '../../island.mjs';
import type { meshWorld as MeshWorld } from '../../voxels-core.mjs';

export { STAGE, slotX, LEDGER, ledgerPoint } from './stageSpec.mjs';

export type Metres = readonly [number, number, number];

/** A bunting line between two points (metres), for the win's streamers. */
export interface BuntingLine {
  readonly a: readonly number[];
  readonly b: readonly number[];
}

export interface TownIslet {
  readonly name: string;
  /** The islet group's place in metres. */
  readonly at: Metres;
  readonly world: VoxelWorld;
  readonly kit: Kit;
  readonly fallBox: { x0: number; x1: number; z0: number; z1: number } | null;
}

/** What the scene reads from the build (town.js `island.dress`), without the build's own reports. */
export interface TownDress {
  readonly signs: ReadonlyArray<Metres>;
  readonly perches: { readonly tower: ReadonlyArray<Metres>; readonly gables: ReadonlyArray<Metres> };
  readonly chimneys: ReadonlyArray<Metres>;
  readonly roof3: Metres;
  readonly clockCentre: Metres;
  readonly bell: Metres;
  readonly spire: Metres;
  readonly islets: ReadonlyArray<TownIslet>;
  readonly cast: {
    readonly shoppers: ReadonlyArray<{ look: string; x: number; z: number; yaw: number }>;
    readonly donkey: { x: number; z: number; yaw: number } | null;
    readonly plazaPigeons: ReadonlyArray<{ x: number; z: number; yaw: number }>;
  };
  readonly lines: ReadonlyArray<BuntingLine>;
  readonly clutter: number;
}

export interface Town {
  readonly world: VoxelWorld;
  readonly kit: Kit;
  mesh: IslandMesh;
  readonly fall: FallBox;
  readonly petals: ReadonlyArray<[number, number, number]>;
  readonly dress: TownDress;
  finish(meshWorld: typeof MeshWorld): Town;
}

export function buildTown(): Town;
