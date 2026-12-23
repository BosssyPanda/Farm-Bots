/** Types for harvestPool.mjs (the one instanced mesh that draws the harvest's cubes). Keep in step with the implementation. */
import type * as THREE from "three";
import type { FxBox } from "./harvestFx.mjs";

export interface HarvestPool {
  readonly mesh: THREE.InstancedMesh;
  /** Draws these cubes and hides the ones drawn last time (boxes beyond the capacity are dropped). */
  draw(boxes: ReadonlyArray<FxBox>): void;
  dispose(): void;
}
/** `material` is the farm's own bit material (instanced block material with the BIT define). */
export function create(material: THREE.Material, capacity?: number): HarvestPool;
