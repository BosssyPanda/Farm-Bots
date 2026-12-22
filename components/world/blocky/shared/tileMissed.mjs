// New file (look options for the beginner fixes, development only until one is picked). The marks for tiles that
// should have a crop after a run and do not: "missed-1" a pale ring of low blocks, "missed-2" the ring and a pale
// see-through copy of the crop that should stand there. (The third look of the first round, a paper flag with the
// crop's name, was dropped.) Plain-colour boxes in the island's palette, metres; no glow, no glass, no red, nothing that shakes.

import * as THREE from 'three';
import { toGeometry } from '../voxels.mjs';
import { GeoBuilder, paletteColor } from '../voxels-core.mjs';
import { createField } from '../bits.mjs';
import { addTileRing } from './tileRing.mjs';

export const MISSED_OPTIONS = Object.freeze({
  'missed-1': 'Pale outline',
  'missed-2': 'Outline and ghost crop',
});

const RING = { color: 'cream', y: 0.012, height: 0.09, thick: 0.105 };
const GHOST = { opacity: 0.78, pale: 0.28, stage: 3 };
function ringGeometry(tiles, field) {
  const builder = new GeoBuilder();
  for (const { c, r } of tiles) addTileRing(builder, { x: field.x0 + c + 0.5, z: field.z0 + r + 0.5, ...RING });
  return builder.empty ? null : toGeometry(builder.toArrays());
}

/** The ghost crop's own field (blocks, like the island): the crop's ripe shape, pale and half see-through. */
function createGhost(materials, tweens, field) {
  const material = materials.bit.clone();
  material.defines = { BIT: '' };
  material.onBeforeCompile = materials.bit.onBeforeCompile;
  material.customProgramCacheKey = () => 'blocky2-bit-ghost';
  Object.assign(material, { transparent: true, opacity: GHOST.opacity, depthWrite: false });
  const crops = createField(material, { bx0: field.x0 * 2, bz0: field.z0 * 2, cols: field.cols, rows: field.rows, y: 0 }, tweens);
  crops.clear();
  crops.update();
  crops.mesh.visible = false;
  crops.mesh.renderOrder = 4;
  const cream = paletteColor('cream');
  const show = (tiles) => {
    const at = new Set(tiles.map(({ c, r }) => `${c},${r}`));
    crops.preset((c, r) => (at.has(`${c},${r}`) ? GHOST.stage : 0));
    crops.update();
    const colors = crops.mesh.instanceColor.array;
    for (let i = 0; i < colors.length; i += 3) for (let k = 0; k < 3; k += 1) colors[i + k] += (cream[k] - colors[i + k]) * GHOST.pale;
    crops.mesh.instanceColor.needsUpdate = true;
    crops.mesh.visible = tiles.length > 0;
  };
  const group = new THREE.Group();
  group.scale.setScalar(0.5);
  group.add(crops.mesh);
  return { group, show, hide: () => show([]), dispose: () => { crops.mesh.geometry.dispose(); crops.mesh.dispose(); material.dispose(); } };
}

/**
 * The option's marks as a group of the scene's own (metres). `show(tiles)`: [{ c, r, crop }] the tiles that missed;
 * `clear()` takes them away; `dispose()` frees what the marks hold.
 */
export function createMissedMarks({ option, materials, tweens, field }) {
  if (!MISSED_OPTIONS[option]) throw new Error(`unknown missed option "${option}"`);
  const group = new THREE.Group();
  group.name = `look-${option}`;
  const ghost = option === 'missed-2' ? createGhost(materials, tweens, field) : null;
  if (ghost) group.add(ghost.group);
  let shown = [];
  const clear = () => {
    for (const child of shown) {
      child.removeFromParent();
      child.traverse((o) => o.geometry?.dispose());
    }
    shown = [];
    ghost?.hide();
  };
  const add = (object) => {
    group.add(object);
    shown.push(object);
  };
  return {
    group,
    show(tiles) {
      clear();
      const ring = ringGeometry(tiles, field);
      if (ring) add(new THREE.Mesh(ring, materials.block));
      ghost?.show(tiles);
    },
    clear,
    dispose() {
      clear();
      ghost?.dispose();
      group.removeFromParent();
    },
  };
}
