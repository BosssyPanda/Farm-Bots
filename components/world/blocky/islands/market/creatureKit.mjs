// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/creatureKit.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Turns creature part data (creatures.js: SHOPPER, DONKEY, CART, CAT, PIGEON) into three.js groups, the way bossy.js does
// it: one mesh per part, hung on a group at the part's pivot so the scene can turn a head, swing an arm, flap a wing.
// Boxes are in metres relative to the pivot; the creature faces +z and its origin is between its feet.

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';

const cache = new WeakMap(); // boxes array -> BufferGeometry, so thirty shoppers share a handful of geometries

function geometryFor(boxes) {
  let g = cache.get(boxes);
  if (!g) {
    const b = new GeoBuilder();
    for (const [x0, y0, z0, x1, y1, z1, colour, emissive] of boxes) b.box(x0, y0, z0, x1, y1, z1, colour, emissive ? { emissive: 1, warm: 1 } : {});
    g = b.build();
    cache.set(boxes, g);
  }
  return g;
}

// model: { parts: { name: { pivot: [x, y, z], boxes } }, scale? }.  Returns { group, parts } where parts[name] is the
// pivot group of that part. Several models can share one group (the donkey and its cart): pass `into`.
export function buildCreature(model, materials, { scale = model.scale || 1, name = 'creature', into = null, at = null } = {}) {
  const group = into || new THREE.Group();
  if (!into) group.name = name;
  const holder = into ? new THREE.Group() : group;
  if (into) {
    into.add(holder);
    if (at) holder.position.set(at[0], at[1], at[2]);
  }
  holder.scale.setScalar(scale);
  const parts = {};
  for (const [partName, part] of Object.entries(model.parts)) {
    const pivot = new THREE.Group();
    pivot.name = partName;
    pivot.position.set(part.pivot[0], part.pivot[1], part.pivot[2]);
    const mesh = new THREE.Mesh(geometryFor(part.boxes), materials.block);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.noPick = true;
    pivot.add(mesh);
    holder.add(pivot);
    pivot.userData.rest = { position: pivot.position.clone(), rotation: pivot.rotation.clone() };
    parts[partName] = pivot;
  }
  return { group, parts };
}
