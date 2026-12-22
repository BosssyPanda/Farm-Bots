// Adapted from the founder-approved look sample (look-samples commit 9f34654, blocky/islands/windmill/parts.js). Changes: D0, D20. To re-sync: copy the file again and re-apply the named changes.
// D20: the voxel world stays in the island worker, so the lantern light each box takes is baked there (partsLight.mjs, `litModel`) and
//      travels as data; here `createModelParts` takes that lit model ({ part: { pivot, boxes: [x0, y0, z0, x1, y1, z1, colour, warm, cool, emissive] } }).
// Movable parts of Windmill Works (island 07) as three.js groups AT REST: the landmark's sails, hub, fantail, clock hands and gears, the
// overshot water wheel, the cat, the geese and the mice. Each part is its own group at its pivot holding ONE merged mesh of its boxes
// (shared block material). The island plan is built with { parts: false }, so nothing is drawn twice.
//
//   createModelParts({ scene, materials, lit, origin: [x, y, z] metres, rest: { partName: { axis, deg } } })
//     -> { root, parts: { name: group } }   group.rotation is already set to the rest turn; spin by setting rotation[axis] = turn(deg).
//   turnOf(axis, deg)  the rotation angle (radians) for a rest turn in degrees "clockwise seen from the south" (z axis: negative about +z)

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';

export const turnOf = (axis, deg) => (axis === 'z' ? -1 : 1) * (deg * Math.PI) / 180;

export function createModelParts({ scene, materials, lit, origin, rest = {}, parent = null, shadow = true }) {
  const root = new THREE.Group();
  root.position.set(origin[0], origin[1], origin[2]);
  (parent || scene).add(root);
  const parts = {};
  for (const [name, def] of Object.entries(lit)) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(def.pivot[0], def.pivot[1], def.pivot[2]);
    const b = new GeoBuilder();
    for (const [x0, y0, z0, x1, y1, z1, colour, warm, cool, emissive] of def.boxes) {
      if (emissive) b.box(x0, y0, z0, x1, y1, z1, colour, { emissive: 1, warm: 1 });
      else b.box(x0, y0, z0, x1, y1, z1, colour, { warm, cool });
    }
    const mesh = new THREE.Mesh(b.build(), materials.block);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.userData.noPick = true;
    g.add(mesh);
    const r = rest[name];
    if (r) g.rotation[r.axis] = turnOf(r.axis, r.deg);
    root.add(g);
    parts[name] = g;
  }
  return { root, parts };
}
