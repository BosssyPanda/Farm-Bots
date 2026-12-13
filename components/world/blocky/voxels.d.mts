/** Types for voxels.mjs (the three half of the mesher; D3). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { VoxelWorld } from './grid.mjs';
import type { GeoBuilder as CoreBuilder, MeshArrays } from './voxels-core.mjs';

export { paletteColor } from './voxels-core.mjs';
export type { MeshArrays, BoxOptions } from './voxels-core.mjs';

/** The same class as in voxels-core.mjs; once this module is loaded, build() returns a THREE.BufferGeometry. */
export class GeoBuilder extends CoreBuilder {
  build(): THREE.BufferGeometry;
}

export function meshWorld(world: VoxelWorld): { solid: GeoBuilder; water: GeoBuilder };

/** Makes the BufferGeometry from the core's arrays (main thread). */
export function toGeometry(arrays: MeshArrays): THREE.BufferGeometry;
