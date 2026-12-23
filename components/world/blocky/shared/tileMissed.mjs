// The tiles a wrong run missed (founder pick 2026-12-22, "Frame plus crop"): a pale frame of low blocks and a pale
// see-through copy of the crop that should stand on each tile (a tile that should be empty has the frame only). Plain-colour
// boxes in the island's palette, metres; no glow, no red, nothing that shakes. The marks are built for one field and
// stay until clear() or dispose().

import * as THREE from 'three';
import { toGeometry } from '../voxels.mjs';
import { GeoBuilder, paletteColor } from '../voxels-core.mjs';
import { createField } from '../bits.mjs';
import { addTileRing } from './tileRing.mjs';

const RING = { color: 'cream', y: 0.012, height: 0.09, thick: 0.105 };
// On dark soil (the planter box) the frame has its own light, a thicker bar and a paler, denser crop.
const LIT = { height: 0.12, thick: 0.13, emissive: 0.2, pale: 0.55, opacity: 0.92 };
const GHOST = { opacity: 0.78, pale: 0.28, stage: 3 };
const BLOCK_METRES = 0.5;

function ringGeometry(tiles, field, lit) {
  const builder = new GeoBuilder();
  for (const { x, y } of tiles) addTileRing(builder, { x: field.x0 + x + 0.5, z: field.z0 + y + 0.5, ...RING, ...(lit ? { height: LIT.height, thick: LIT.thick, emissive: LIT.emissive } : {}) });
  return builder.empty ? null : toGeometry(builder.toArrays());
}

/** The ghost crop's own field (blocks, like the island): the crop's ripe shape, pale and half see-through. */
function createGhost(materials, tweens, field, lit) {
  const material = materials.bit.clone();
  material.defines = { BIT: '' };
  material.onBeforeCompile = materials.bit.onBeforeCompile;
  material.customProgramCacheKey = () => 'blocky2-bit-ghost';
  Object.assign(material, { transparent: true, opacity: lit ? LIT.opacity : GHOST.opacity, depthWrite: false });
  const crops = createField(material, { bx0: field.x0 / BLOCK_METRES, bz0: field.z0 / BLOCK_METRES, cols: field.cols, rows: field.rows, y: 0 }, tweens);
  crops.clear();
  crops.update();
  crops.mesh.visible = false;
  crops.mesh.renderOrder = 4;
  const cream = paletteColor('cream');
  const show = (tiles) => {
    const at = new Map(tiles.map(({ x, y, crop }) => [`${x},${y}`, crop]));
    crops.preset((c, r) => (at.has(`${c},${r}`) ? GHOST.stage : 0), (c, r) => at.get(`${c},${r}`) ?? 'NONE');
    crops.update();
    const colors = crops.mesh.instanceColor.array;
    for (let i = 0; i < colors.length; i += 3) for (let k = 0; k < 3; k += 1) colors[i + k] += (cream[k] - colors[i + k]) * (lit ? LIT.pale : GHOST.pale);
    crops.mesh.instanceColor.needsUpdate = true;
    crops.mesh.visible = tiles.length > 0;
  };
  const group = new THREE.Group();
  group.scale.setScalar(BLOCK_METRES);
  group.add(crops.mesh);
  return { group, show, dispose: () => { crops.mesh.geometry.dispose(); crops.mesh.dispose(); material.dispose(); } };
}

/**
 * The marks for one field as a group of the scene's own (metres, from the field's ground up; the caller places the group
 * at that height). `show(tiles)`: [{ x, y, crop }] the tiles that ended wrong, `crop` the name of the crop that should stand
 * there (NONE: nothing should); `clear()` takes them away; `dispose()` frees what the marks hold.
 */
export function createMissedMarks({ materials, tweens, field }) {
  const group = new THREE.Group();
  group.name = 'missed-tiles';
  const lit = (field.y ?? 0) > 0;
  const ghost = createGhost(materials, tweens, field, lit);
  group.add(ghost.group);
  let ring = null;
  const clear = () => {
    if (ring) {
      ring.removeFromParent();
      ring.geometry.dispose();
      ring = null;
    }
    ghost.show([]);
  };
  return {
    group,
    show(tiles) {
      clear();
      const geometry = ringGeometry(tiles, field, lit);
      if (geometry) {
        ring = new THREE.Mesh(geometry, materials.block);
        ring.name = 'missed-frames';
        ring.userData.noPick = true;
        group.add(ring);
      }
      ghost.show(tiles.filter((tile) => tile.crop !== 'NONE'));
    },
    clear,
    dispose() {
      clear();
      ghost.dispose();
      group.removeFromParent();
    },
  };
}
