// Ported as written from the founder-approved look sample (look-samples commit 8a8aeba, blocky/islands/archive/landmarkParts.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Drawing helpers shared by the two Archive Tower landmarks (towerDrawers.js and towerBooks.js).
//
// D(kit, x0, y0, z0, x1, y1, z1, colour, opts)  a free box in BLOCK units, cut into pieces of at most 1 block per axis, because
//   the picture tool sorts boxes by their minimum corner and a long thin box vanishes under its neighbours (Market Town's mistake 2).
// drawParts(kit, at, items)  draws movable-part data (metres, see creatures.js) in its REST POSE. A box whose six edges all sit
//   on whole blocks is set as blocks; every other box becomes split details. items: [{ parts, x, y, z, turns, skip }] where x, y, z
//   are metres from the centre of the footprint on the ground (at = the footprint centre in blocks), turns = quarter turns
//   about y (0 faces +z), skip(partName, box) -> true hides a box (a drawer's body behind the wall).

import { PALETTE } from '../../grid.mjs';

const EPS = 1e-6;
const isWhole = (v) => Math.abs(v - Math.round(v)) < EPS;

export function D(kit, x0, y0, z0, x1, y1, z1, colour, opts) {
  const nx = Math.max(1, Math.ceil(x1 - x0 - 0.2));
  const ny = Math.max(1, Math.ceil(y1 - y0 - 0.2));
  const nz = Math.max(1, Math.ceil(z1 - z0 - 0.2));
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      for (let k = 0; k < nz; k++)
        kit.detail(
          x0 + ((x1 - x0) * i) / nx, y0 + ((y1 - y0) * j) / ny, z0 + ((z1 - z0) * k) / nz,
          x0 + ((x1 - x0) * (i + 1)) / nx, y0 + ((y1 - y0) * (j + 1)) / ny, z0 + ((z1 - z0) * (k + 1)) / nz,
          colour, opts,
        );
}

const rotate = (turns, x, z) => {
  switch (turns & 3) {
    case 1: return [z, -x];
    case 2: return [-x, -z];
    case 3: return [-z, x];
    default: return [x, z];
  }
};

export function drawParts(kit, at, items) {
  let count = 0;
  for (const it of items) {
    const s = it.scale || 1;
    for (const [name, part] of Object.entries(it.parts)) {
      const [px, py, pz] = part.pivot;
      for (const box of part.boxes) {
        if (it.skip && it.skip(name, box)) continue;
        const [x0, y0, z0, x1, y1, z1, colour, emissive] = box;
        if (!PALETTE[colour]) throw new Error(`unknown colour "${colour}" in part ${name}`);
        const [ax, az] = rotate(it.turns || 0, px + x0, pz + z0);
        const [bx, bz] = rotate(it.turns || 0, px + x1, pz + z1);
        // metres -> blocks, with the model origin at the footprint centre on the ground
        const X0 = at.x + ((it.x || 0) + Math.min(ax, bx) * s) * 2;
        const X1 = at.x + ((it.x || 0) + Math.max(ax, bx) * s) * 2;
        const Z0 = at.z + ((it.z || 0) + Math.min(az, bz) * s) * 2;
        const Z1 = at.z + ((it.z || 0) + Math.max(az, bz) * s) * 2;
        const Y0 = ((it.y || 0) + (py + y0) * s) * 2;
        const Y1 = ((it.y || 0) + (py + y1) * s) * 2;
        count++;
        if (!emissive && [X0, X1, Y0, Y1, Z0, Z1].every(isWhole)) kit.fill(X0, Y0, Z0, X1 - 1, Y1 - 1, Z1 - 1, colour);
        else D(kit, X0, Y0, Z0, X1, Y1, Z1, colour, emissive ? { emissive: 1 } : undefined);
      }
    }
  }
  kit.count('part_boxes', count);
}

// Size of everything solid that a build() left in the world and in kit.details, in blocks (for the header-comment check).
export function measure(world, kit) {
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (let y = world.oy; y < world.oy + world.ny; y++)
    for (let z = world.oz; z < world.oz + world.nz; z++)
      for (let x = world.ox; x < world.ox + world.nx; x++)
        if (world.get(x, y, z) !== 0) {
          x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1);
          y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
          z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1);
        }
  for (const d of kit.details) {
    x0 = Math.min(x0, d[0]); x1 = Math.max(x1, d[3]);
    y0 = Math.min(y0, d[1]); y1 = Math.max(y1, d[4]);
    z0 = Math.min(z0, d[2]); z1 = Math.max(z1, d[5]);
  }
  return { x: [x0, x1], y: [y0, y1], z: [z0, z1], size: [x1 - x0, y1 - y0, z1 - z0] };
}
