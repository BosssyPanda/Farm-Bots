// Ported as written from the founder-approved look sample (look-samples commit 17ecbbc, blocky/islands/observatory/modelKit.js). Changes: D0, D1. To re-sync: copy the file again and re-apply the named changes.
// Turns movable-part DATA (the format of the landmark and animal files: { height, parts: { name: { pivot, boxes } } }, METRES, boxes
// relative to the part pivot, [x0, y0, z0, x1, y1, z1, colour, emissive?]) into three.js groups, one merged mesh per part.
//   createModel({ model, materials, world, origin, rest, hidden, parents }) -> { root, parts }
//   origin  [x, y, z] metres, where the model's origin sits in the scene
//   rest    { partName: { rx, ry } } degrees; REST pose turns (rx positive raises local +z, as the landmark files define it)
//   hidden  [partName] hidden at rest
//   parents { child: parentName } a child group sits inside its parent's group (pivot relative to the parent's pivot)
// Lantern light is baked per box (D1: by the island worker, modelLight.mjs, from the island's voxel world, at the box's rest position); emissive boxes are fully lit.
import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';

export function createModel({ model, materials, light = null, origin = [0, 0, 0], rest = {}, hidden = [], parents = {}, shadow = true, skip = '' }) {
  const root = new THREE.Group();
  root.position.set(origin[0], origin[1], origin[2]);
  const parts = {};
  const pivotOf = (n) => model.parts[n].pivot;
  const order = Object.keys(model.parts).sort((a, b) => (parents[a] ? 1 : 0) - (parents[b] ? 1 : 0));
  for (const name of order) {
    const part = model.parts[name];
    const b = new GeoBuilder();
    part.boxes.forEach(([x0, y0, z0, x1, y1, z1, colour, emissive], i) => {
      if (emissive) b.box(x0, y0, z0, x1, y1, z1, colour, { emissive: 1, warm: 1, skip });
      else {
        // D1: the voxel world stays in the island worker, which baked each box's light (modelLight.mjs); no entry is unlit.
        const [warm, cool] = (light && light[name] && light[name][i]) || [0, 0];
        b.box(x0, y0, z0, x1, y1, z1, colour, { warm, cool, skip });
      }
    });
    const g = new THREE.Group();
    g.name = name;
    const parent = parents[name] ? parts[parents[name]] : root;
    const pv = part.pivot;
    const pp = parents[name] ? pivotOf(parents[name]) : [0, 0, 0];
    g.position.set(pv[0] - pp[0], pv[1] - pp[1], pv[2] - pp[2]);
    if (!b.empty) {
      const mesh = new THREE.Mesh(b.build(), materials.block);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      mesh.userData.noPick = true;
      g.add(mesh);
    }
    const r = rest[name];
    if (r) {
      g.rotation.order = 'YXZ';
      g.rotation.x = -(r.rx || 0) * Math.PI / 180;
      g.rotation.y = (r.ry || 0) * Math.PI / 180;
      g.rotation.z = -(r.rz || 0) * Math.PI / 180; // clockwise seen from the south
    }
    if (hidden.includes(name)) g.visible = false;
    g.userData.rest = { position: g.position.clone(), rotation: g.rotation.clone() };
    parent.add(g);
    parts[name] = g;
  }
  return { root, parts };
}
