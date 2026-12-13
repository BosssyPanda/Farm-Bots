/** Types for materials.mjs. Keep in step with the implementation. */
import type * as THREE from 'three';

export interface SharedUniforms {
  uWarm: { value: THREE.Color };
  uCool: { value: THREE.Color };
  uBlockGain: { value: number };
  uEmissiveGain: { value: number };
  uTime: { value: number };
  uWet: { value: number };
  uWind: { value: number };
  /** xy = origin (x, z) in metres, z = radius, w = strength. */
  uWave: { value: THREE.Vector4 };
}

export interface BlockyMaterials {
  shared: SharedUniforms;
  block: THREE.MeshLambertMaterial;
  glass: THREE.Material;
  bit: THREE.MeshLambertMaterial;
  water: THREE.ShaderMaterial;
}

export function createMaterials(): BlockyMaterials;
