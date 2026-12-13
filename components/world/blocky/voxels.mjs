// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/voxels.js). Changes: D0, D3. To re-sync: copy the file again and re-apply the named changes.
// D3: the mesher is split. voxels-core.mjs is the array core (no three; runs in a Web Worker). This file keeps the
// original module's exports and adds toGeometry(arrays), which makes the BufferGeometry on the main thread.

import * as THREE from 'three';
import { registerGeometryFactory } from './voxels-core.mjs';

export { paletteColor, GeoBuilder, meshWorld } from './voxels-core.mjs';

export function toGeometry(arrays) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arrays.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(arrays.normals, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(arrays.colors, 3));
  g.setAttribute('aData', new THREE.BufferAttribute(arrays.data, 4));
  g.setIndex(new THREE.BufferAttribute(arrays.index, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

registerGeometryFactory(toGeometry);
