/** Types for skilltree/markers.mjs. Keep in step with the implementation. */
import type { MeshArrays } from '../voxels-core.mjs';

export interface MarkerArrays {
  blossom: MeshArrays;
  apple: MeshArrays;
  next: MeshArrays;
  ring: MeshArrays;
  bud: MeshArrays;
  woodBud: MeshArrays;
}
export function markerArrays(): MarkerArrays;
