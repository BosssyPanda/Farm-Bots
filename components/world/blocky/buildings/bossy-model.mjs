// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/buildings/bossy-model.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Bossy v2: the panda foreman as a plain data model (no three.js, no DOM), in METRES.
// Origin = the ground point between his feet, y up, he faces +z. His left (the clipboard side) is +x.
// Every box is [x0, y0, z0, x1, y1, z1, colourName, emissive?] relative to its group's pivot.
// Boxes never overlap in volume inside a group except where a part passes through another on purpose
// (ears through the hat brim, the skull under the brim), so no two faces share a plane.
//
// Groups the scene animates:
//   body    pivot [0,0,0]          legs, belly, vest, tail, pack, rotor frame
//   head    pivot at the neck      skull, face, ears, hard hat
//   armL    pivot at the shoulder  hangs down in the rest pose, holds the clipboard
//   armR    pivot at the shoulder
//   rotors  4 groups, pivot at the hub, spin about y

import { PALETTE } from '../grid.mjs';

const mirror = (x0, y0, z0, x1, y1, z1, c, e) => [
  [x0, y0, z0, x1, y1, z1, c, e],
  [-x1, y0, z0, -x0, y1, z1, c, e],
];
// A box on the +x side and its twin on the -x side.
const pair = (x0, x1, y0, y1, z0, z1, c, e) => mirror(x0, y0, z0, x1, y1, z1, c, e);
const one = (x0, y0, z0, x1, y1, z1, c, e) => [[x0, y0, z0, x1, y1, z1, c, e]];
const flat = (list) => list.flat(1);

// ---------------------------------------------------------------- body
const body = flat([
  // short sturdy legs and feet
  pair(0.08, 0.44, 0.1, 0.4, -0.2, 0.18, 'ink'),
  pair(0.06, 0.46, 0, 0.1, -0.22, 0.38, 'ink'),
  // round belly under the vest, tail, neck
  one(-0.44, 0.4, -0.34, 0.44, 0.68, 0.4, 'fur'),
  one(-0.36, 0.42, 0.4, 0.36, 0.66, 0.47, 'white'),
  one(-0.15, 0.44, -0.54, 0.15, 0.7, -0.34, 'white'),
  one(-0.42, 1.42, -0.3, 0.42, 1.54, 0.34, 'fur'),
  // vest: hem, body, two stripes front and back (split around the band), band around
  one(-0.54, 0.68, -0.4, 0.54, 0.76, 0.4, 'vest_dark'),
  one(-0.52, 0.76, -0.38, 0.52, 1.42, 0.38, 'vest'),
  pair(0.3, 0.42, 0.76, 1.04, 0.38, 0.44, 'cream'),
  pair(0.3, 0.42, 1.12, 1.42, 0.38, 0.44, 'cream'),
  one(-0.52, 1.04, 0.38, 0.52, 1.12, 0.44, 'cream'),
  pair(0.3, 0.42, 0.76, 1.04, -0.44, -0.38, 'cream'),
  pair(0.3, 0.42, 1.12, 1.42, -0.44, -0.38, 'cream'),
  pair(0.3, 0.52, 1.04, 1.12, -0.44, -0.38, 'cream'),
  pair(0.52, 0.58, 1.04, 1.12, -0.44, 0.44, 'cream'),
  // the drone-pack with its light
  one(-0.3, 0.78, -0.8, 0.3, 1.48, -0.38, 'pack'),
  one(-0.1, 1.0, -0.86, 0.1, 1.16, -0.8, 'lantern', 1),
  one(-0.3, 1.24, -0.86, 0.3, 1.36, -0.8, 'vest'),
  one(-0.3, 0.7, -0.74, -0.2, 0.78, -0.48, 'iron'),
  one(0.2, 0.7, -0.74, 0.3, 0.78, -0.48, 'iron'),
  // rotor frame: crossbar behind the pack, a rail down each side, a mast and motor at each rotor
  pair(0.3, 1.38, 1.2, 1.32, -0.64, -0.5, 'steel'),
  pair(1.38, 1.52, 1.2, 1.32, -1.07, -0.03, 'steel'),
  pair(1.39, 1.51, 1.32, 1.76, -1.06, -0.94, 'steel'),
  pair(1.39, 1.51, 1.32, 1.76, -0.16, -0.04, 'steel'),
  pair(1.35, 1.55, 1.76, 1.91, -1.1, -0.9, 'pack'),
  pair(1.35, 1.55, 1.76, 1.91, -0.2, 0, 'pack'),
]);

// ---------------------------------------------------------------- head (pivot at the neck, 1.5 m up)
const head = flat([
  // skull and chubby cheeks
  // (the back edges and the chin are stepped in, so the head reads rounder than a plain cube)
  one(-0.65, 0.1, -0.45, 0.65, 0.94, 0.55, 'fur'),
  one(-0.55, 0.1, -0.55, 0.55, 0.94, -0.45, 'fur'),
  one(-0.57, 0, -0.45, 0.57, 0.1, 0.55, 'fur'),
  pair(0.65, 0.72, 0.06, 0.3, 0.12, 0.5, 'fur'),
  // face layer 1: eye patches (tilted down and outward), muzzle, cheeks, brows
  pair(0.1, 0.26, 0.5, 0.7, 0.55, 0.61, 'ink'),
  pair(0.26, 0.5, 0.38, 0.66, 0.55, 0.61, 'ink'),
  pair(0.5, 0.62, 0.28, 0.52, 0.55, 0.61, 'ink'),
  one(-0.24, 0.08, 0.55, 0.24, 0.34, 0.65, 'white'),
  pair(0.46, 0.62, 0.08, 0.2, 0.55, 0.61, 'blush'),
  pair(0.14, 0.28, 0.74, 0.8, 0.55, 0.61, 'ink'),
  pair(0.28, 0.46, 0.77, 0.83, 0.55, 0.61, 'ink'),
  // face layer 2: eyes with a glint, nose, philtrum, smile
  pair(0.3, 0.46, 0.44, 0.64, 0.61, 0.67, 'iris'),
  pair(0.34, 0.42, 0.54, 0.62, 0.67, 0.73, 'white'),
  one(-0.1, 0.22, 0.65, 0.1, 0.32, 0.71, 'ink'),
  one(-0.03, 0.17, 0.65, 0.03, 0.22, 0.69, 'ink'),
  one(-0.15, 0.1, 0.65, 0.15, 0.16, 0.69, 'ink'),
  pair(0.15, 0.21, 0.16, 0.22, 0.65, 0.69, 'ink'),
  // ears: pass up through the brim and the dome's shoulders, flanking the raised crown
  pair(0.34, 0.6, 0.84, 1.36, -0.16, 0.2, 'ink'),
  pair(0.36, 0.58, 1.36, 1.5, -0.12, 0.16, 'ink'),
  // hard hat: two-layer brim and peak (dark underside), dome in two tiers, ridge, front lamp
  one(-0.78, 0.84, -0.58, 0.78, 0.9, 0.62, 'hat_dark'),
  one(-0.78, 0.9, -0.58, 0.78, 0.96, 0.62, 'hat'),
  one(-0.38, 0.84, 0.62, 0.38, 0.9, 0.74, 'hat_dark'),
  one(-0.38, 0.9, 0.62, 0.38, 0.96, 0.74, 'hat'),
  one(-0.62, 0.96, -0.52, 0.62, 1.2, 0.52, 'hat'),
  one(-0.3, 1.2, -0.42, 0.3, 1.38, 0.42, 'hat'),
  one(-0.09, 1.38, -0.42, 0.09, 1.44, 0.42, 'hat_dark'),
  one(-0.12, 1.0, 0.52, 0.12, 1.14, 0.58, 'lantern', 1),
  one(-0.14, 0.99, -0.58, 0.14, 1.07, -0.52, 'hat_dark'),
]);

// ---------------------------------------------------------------- arms (pivot at the shoulder)
const armBoxes = (sign) => [
  [-0.14, -0.66, -0.14, 0.14, -0.2, 0.14, 'ink'],
  [-0.16, -0.8, -0.16, 0.16, -0.66, 0.2, 'ink'],
  [-0.17, -0.2, -0.17, 0.17, 0.12, 0.17, 'vest'],
].map((b) => (sign > 0 ? b : [-b[3], b[1], b[2], -b[0], b[4], b[5], b[6]]));

const armL = {
  pivot: [0.7, 1.36, 0],
  boxes: [
    ...armBoxes(1),
    // clipboard: board, paper, clip, three lines of writing
    [-0.08, -0.92, 0.2, 0.32, -0.36, 0.26, 'timber'],
    [-0.04, -0.86, 0.26, 0.28, -0.46, 0.32, 'paper'],
    [0.02, -0.46, 0.26, 0.18, -0.38, 0.32, 'iron'],
    [0.0, -0.6, 0.32, 0.24, -0.54, 0.38, 'iron'],
    [0.0, -0.72, 0.32, 0.24, -0.66, 0.38, 'iron'],
    [0.0, -0.84, 0.32, 0.14, -0.78, 0.38, 'iron'],
  ],
};
const armR = { pivot: [-0.7, 1.36, 0], boxes: armBoxes(-1) };

// ---------------------------------------------------------------- rotors (pivot at the hub)
const rotor = (x, z) => ({
  pivot: [x, 1.94, z],
  boxes: [
    [-0.28, -0.03, -0.06, 0.28, 0.03, 0.06, 'iron'],
    [0.28, -0.03, -0.06, 0.38, 0.03, 0.06, 'vest'],
    [-0.38, -0.03, -0.06, -0.28, 0.03, 0.06, 'vest'],
    [-0.06, -0.03, 0.06, 0.06, 0.03, 0.28, 'iron'],
    [-0.06, -0.03, -0.28, 0.06, 0.03, -0.06, 'iron'],
    [-0.06, -0.03, 0.28, 0.06, 0.03, 0.38, 'vest'],
    [-0.06, -0.03, -0.38, 0.06, 0.03, -0.28, 'vest'],
    [-0.08, 0.03, -0.08, 0.08, 0.11, 0.08, 'lantern', 1],
  ],
});

export const BOSSY = {
  height: 2.96,
  hover: 0.54,
  parts: {
    body: { pivot: [0, 0, 0], boxes: body },
    head: { pivot: [0, 1.5, 0.04], boxes: head },
    armL,
    armR,
    rotors: [rotor(1.45, -0.1), rotor(-1.45, -0.1), rotor(1.45, -1.0), rotor(-1.45, -1.0)],
  },
};

// ---------------------------------------------------------------- picture tool
// Draws him standing on at = { x, z } (block coordinates), hovering, with a 3 x 3 patch of field under him
// and a 1.7 m post beside him for scale. Metres become blocks (x 2) at each group's pivot offset.
export function build(kit, at) {
  const ax = Math.round(at.x);
  const az = Math.round(at.z);
  // each field tile is 2 x 2 blocks = 1 m, so the patch is 6 x 6 blocks
  kit.fill(ax - 3, -1, az - 3, ax + 2, -1, az + 2, 'soil');
  // The picture tool orders boxes by their near corner, which is only exact for equal cubes on one lattice. So the
  // picture snaps every box to a 0.06 m lattice (the smallest feature size, an error of at most 0.03 m) and draws it
  // as 0.06 m cubes; the game itself uses the exact boxes in BOSSY.
  const CELL = 0.06;
  const snap = (v) => Math.round(v / CELL + 1e-9);
  const draw = (group) => {
    const [px, py, pz] = group.pivot;
    for (const [x0, y0, z0, x1, y1, z1, colour, emissive] of group.boxes) {
      if (!PALETTE[colour]) throw new Error(`unknown colour "${colour}"`);
      const i0 = snap(px + x0);
      const j0 = snap(BOSSY.hover + py + y0);
      const k0 = snap(pz + z0);
      const i1 = Math.max(i0 + 1, snap(px + x1));
      const j1 = Math.max(j0 + 1, snap(BOSSY.hover + py + y1));
      const k1 = Math.max(k0 + 1, snap(pz + z1));
      const opts = emissive ? { emissive: 1 } : {};
      const c2 = CELL * 2;
      for (let i = i0; i < i1; i++)
        for (let j = j0; j < j1; j++)
          for (let k = k0; k < k1; k++) kit.detail(ax + i * c2, j * c2, az + k * c2, ax + (i + 1) * c2, (j + 1) * c2, az + (k + 1) * c2, colour, opts);
    }
  };
  const { body: b, head: h, armL: l, armR: r, rotors } = BOSSY.parts;
  [b, h, l, r, ...rotors].forEach(draw);
  // report through the tool's inventory line: box count, and extents in mm
  const groups = [b, h, l, r, ...rotors];
  let n = 0;
  let top = 0;
  let hx = 0;
  for (const g of groups) for (const bx of g.boxes) {
    n++;
    top = Math.max(top, g.pivot[1] + bx[4]);
  }
  for (const bx of h.boxes) hx = Math.max(hx, bx[3]);
  kit.count('bossy_boxes', n);
  kit.count('top_mm', Math.round(top * 1000));
  kit.count('skull_half_width_mm', Math.round(0.65 * 1000));
  // a 1.7 m plain post for scale, 0.3 m square, 2.8 m to his right
  kit.detail(ax + 5.3, 0, az - 0.3, ax + 5.9, 3.4, az + 0.3, 'cloth');
}
