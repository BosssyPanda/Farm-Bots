/** Types for build.mjs (Windmill Works' worker-side build). Keep in step with the implementation. */
import type { IslandMesh } from '../../island.mjs';
import type { Kit, VoxelWorld } from '../../grid.mjs';

export type LitBox = [number, number, number, number, number, number, string, number, number, number];
export interface LitPart {
  pivot: number[];
  boxes: LitBox[];
}
export type LitModel = Record<string, LitPart>;

export interface WindmillIslet {
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  world: VoxelWorld;
  kit: Kit;
  mesh: IslandMesh;
  fallBox: { x0: number; x1: number; z0: number; z1: number } | null;
}

export interface WindmillPlan {
  world: VoxelWorld;
  kit: Kit;
  mesh: IslandMesh;
  fall: { x0: number; x1: number; z0: number; z1: number };
  fallBox: { x0: number; x1: number; z0: number; z1: number };
  islets: WindmillIslet[];
  chimneys: ReadonlyArray<[number, number, number]>;
  sparks: ReadonlyArray<[number, number, number]>;
}

export interface WindmillBuilt {
  island: WindmillPlan;
  lit: { landmark: LitModel; wheel: LitModel; cat: LitModel; catStretch: LitModel; goose: LitModel; gooseFlap: LitModel; mouse: LitModel };
  stageLight: Record<string, [number, number]>;
  towerOrigin: [number, number, number];
}

export function buildWindmill(meshWorld: (world: VoxelWorld) => IslandMesh): WindmillBuilt;
