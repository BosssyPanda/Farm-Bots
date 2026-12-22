// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/buildings/containers.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Container Stack and loose crates of Harbor Warehouse (island 3).
// One block = 0.5 m. +z is SOUTH (toward the camera), +x EAST, y = 0 is the first course above the deck.
// build(kit, at, opts) where at = { x, z } is the block the footprint is centred on.
//
// ---------------------------------------------------------------------------------------------------------------
// THE STACK  stack(kit, at)
//   Footprint 15 x 12 blocks (x width 15, z depth 12), height 12 blocks (y 0..11, top at 12.0). The brief says
//   10 x 8; the coordinator's reading is used: 3 containers along x by 2 along z, each 5 x 5 blocks (2.5 m),
//   a 2-block lane between the two rows, 3 containers high at most, each 4 blocks (2 m) tall.
//   Cells: x at.x-7 .. at.x+7, z at.z-6 .. at.z+5, y 0..11. Nothing, not even a detail, leaves that box.
//   North row (z at.z-6..at.z-2) heights [3,2,3]; south row (z at.z+1..at.z+5) heights [3,3,2] (west to east).
//   Lane z at.z-1 .. at.z. Colours: container_teal / mustard / navy / oxblood, no two touching faces equal.
//   Door ends face SOUTH (recessed doors, two iron locking bars, brass handles, white stencil blocks on the
//   header row). South row, middle column, ground level: door ajar (east leaf swung open, crates inside).
//   Corrugation on every free west / east / north face: two recessed columns. Corner castings: iron.
//   Ladder on the WEST face of the south row west column (metal rails in a vertical channel).
//   Lantern hung in a niche in the front edge of the south row middle column, top container.
//   Tarp (cloth blocks) over the east half of the south row east column top, with a hump and lashing ropes.
//   Rope coil lying on the roof of the north row middle column.
// ANCHORS (ABSOLUTE; written relative to at in brackets):
//   stackFront  ground point south of the middle column   [  0.5, 0,  6.5 ]
//   ladderBase  ground point west of the ladder foot      [ -7.5, 0,  3.0 ]
//   lantern0    centre of the lantern cube                [  0.5, 11.35, 5.5 ]
// MOVABLE PARTS of the stack: none (the stack is static blocks and details).
//
// THE CRATE  crate(kit, at, opts)    footprint 2 x 2 blocks (x at.x-1..at.x, z at.z-1..at.z), height 2 (stack 2 = 4)
//   opts.hue one of CRATE_HUES, opts.stack 1 | 2, opts.turn 0..3 (quarter turns), opts.hue2 hue of the upper crate.
//   Built only from free boxes that tile the 1 m cube without overlap, nothing leaves the cube: runner base,
//   4 iron corner posts, wood core, hue band on four faces, rope handle on east and west, white stencil dot
//   on the front, lid ring with a hue panel.
// CRATE_PARTS(hue)  movable model data, METRES. Origin: centre of the crate's base on the ground. +z front.
//   part 'body'  pivot [0, 0, 0]       everything except the lid
//   part 'lid'   pivot [0, 0.9, -0.5]   the lid's BACK edge (hinge): rotate about the x axis to crack it open
//   CRATE_PARTS('egg') is the cream crate with an egg_yolk splat on its front face.
// CRATE_HUES = ['teal','mustard','navy','oxblood','orange','cream']
// ---------------------------------------------------------------------------------------------------------------

import { PALETTE } from '../../../grid.mjs';

export const CRATE_HUES = ['teal', 'mustard', 'navy', 'oxblood', 'orange', 'cream'];
const HUE_COLOUR = {
  teal: 'container_teal',
  mustard: 'container_mustard',
  navy: 'container_navy',
  oxblood: 'container_oxblood',
  orange: 'crane_orange',
  cream: 'cream',
};
const hueColour = (h) => HUE_COLOUR[h] || HUE_COLOUR.teal;

// The preview tool paints boxes by their near corner, so a big or long detail is cut into pieces of at most
// 1.2 blocks on every axis before it is handed to the kit.
function splitKit(rawKit) {
  const kit = Object.create(rawKit);
  kit.detail = (x0, y0, z0, x1, y1, z1, color, opts = {}) => {
    const lo = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)];
    const hi = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
    const n = lo.map((l, i) => (hi[i] - l > 1.2 ? Math.ceil(hi[i] - l - 1e-9) : 1));
    for (let i = 0; i < n[0]; i++)
      for (let j = 0; j < n[1]; j++)
        for (let k = 0; k < n[2]; k++) {
          const a = [lo[0] + ((hi[0] - lo[0]) * i) / n[0], lo[1] + ((hi[1] - lo[1]) * j) / n[1], lo[2] + ((hi[2] - lo[2]) * k) / n[2]];
          const b = [lo[0] + ((hi[0] - lo[0]) * (i + 1)) / n[0], lo[1] + ((hi[1] - lo[1]) * (j + 1)) / n[1], lo[2] + ((hi[2] - lo[2]) * (k + 1)) / n[2]];
          rawKit.detail(a[0], a[1], a[2], b[0], b[1], b[2], color, opts);
        }
  };
  return kit;
}

// ============================================================================================ THE STACK
const COLS = ['container_teal', 'container_mustard', 'container_navy', 'container_oxblood'];
const HEIGHTS = [
  [3, 2, 3], // row 0, north
  [3, 3, 2], // row 1, south
];
// A container's colour. Neighbours along x differ by 1, along y by 2 (mod 4): never equal.
const colourOf = (ix, row, L) => COLS[(ix + 2 * L + row) % 4];
const AJAR = { ix: 1, row: 1, L: 0 };
const TARP = { ix: 2, row: 1, L: 1 };
const COIL = { ix: 1, row: 0, L: 1 };
const LANTERN = { ix: 1, row: 1, L: 2 };
const LADDER_ROW = 1;
const TARP_CLOTH = 'cloth_blue';

export function stack(rawKit, at) {
  const kit = splitKit(rawKit);
  const X0 = at.x - 7;
  const ZN = at.z - 6;
  const ZS = at.z + 1;
  const is = (c, ix, row, L) => c.ix === ix && c.row === row && c.L === L;

  for (let row = 0; row < 2; row++)
    for (let ix = 0; ix < 3; ix++)
      for (let L = 0; L < HEIGHTS[row][ix]; L++) container(ix, row, L);

  function container(ix, row, L) {
    const cx = X0 + 5 * ix;
    const cz = row ? ZS : ZN;
    const cy = 4 * L;
    const c = colourOf(ix, row, L);
    const D = (x0, y0, z0, x1, y1, z1, col, o) => kit.detail(cx + x0, cy + y0, cz + z0, cx + x1, cy + y1, cz + z1, col, o);
    const clear = (i0, j0, k0, i1, j1, k1) => kit.clear(cx + i0, cy + j0, cz + k0, cx + i1, cy + j1, cz + k1);
    const put = (i, j, k, col) => kit.set(cx + i, cy + j, cz + k, col);
    const hasW = ix > 0 && HEIGHTS[row][ix - 1] > L;
    const hasE = ix < 2 && HEIGHTS[row][ix + 1] > L;
    const top = L === HEIGHTS[row][ix] - 1;
    const ajar = is(AJAR, ix, row, L);
    const tarp = is(TARP, ix, row, L);

    kit.fill(cx, cy, cz, cx + 4, cy + 3, cz + 4, c);

    // corrugation: two recessed columns (1 block deep) on every free west, east and north face
    for (const k of [1, 3]) {
      if (!hasW) clear(0, 1, k, 0, 2, k);
      if (!hasE) clear(4, 1, k, 4, 2, k);
    }
    for (const i of [1, 3]) clear(i, 1, 0, i, 2, 0);
    // corner castings in iron, eight per container
    for (const i of [0, 4]) for (const j of [0, 3]) for (const k of [0, 4]) put(i, j, k, 'iron');

    // roof relief: two shallow grooves running north-south (not under the tarp, not where the rope coil lies)
    if (top && !is(COIL, ix, row, L)) {
      for (const i of tarp ? [1] : [1, 3]) clear(i, 3, 1, i, 3, 3);
    }

    // ------------------------------------------------------------------ the door end, facing south
    const bar = (x) => {
      D(x - 0.1, 0.45, 4.2, x + 0.1, 2.85, 4.35, 'iron');
      D(x - 0.15, 1.15, 4.35, x + 0.15, 1.6, 4.5, 'brass');
    };
    if (ajar) {
      // a deep porch: two cells cleared, door plane at z 3.0, closed west leaf, east leaf swung open 90 degrees
      clear(1, 0, 3, 3, 2, 4);
      D(1, 0, 3.0, 4, 0.3, 4.5, 'iron'); // sill
      D(1, 0.3, 3.0, 2.5, 3.0, 3.2, c); // closed leaf
      D(2.45, 0.3, 3.2, 2.55, 3.0, 3.28, 'iron'); // seam
      D(1.6, 0.45, 3.2, 1.8, 2.85, 3.35, 'iron');
      D(1.55, 1.15, 3.35, 1.85, 1.6, 3.5, 'brass');
      D(3.6, 0.3, 3.0, 3.8, 3.0, 4.5, c); // the open leaf, edge on to the sun
      D(3.8, 0.45, 4.1, 3.95, 2.85, 4.25, 'iron'); // its locking bar
      D(3.8, 1.15, 3.55, 3.95, 1.6, 3.8, 'brass');
      // the hold: one cell deeper, with cargo, a dark back wall, a plank floor
      clear(2, 1, 2, 3, 2, 2);
      put(2, 0, 2, 'plank_dark');
      put(3, 0, 2, 'plank_dark');
      put(2, 1, 1, 'ink');
      put(3, 1, 1, 'ink');
      put(2, 2, 1, 'ink');
      put(3, 2, 1, 'ink');
      put(3, 1, 2, 'crate');
      put(3, 2, 2, 'crate_dark');
      put(2, 1, 2, 'crate_dark');
      // cargo pulled out into the porch where the camera can see it: two crates and a sack-coloured rope coil
      put(1, 0, 4, 'crate');
      put(1, 1, 4, 'crate_dark');
      put(2, 0, 4, 'crate_dark');
      D(2.2, 1.0, 4.2, 2.8, 1.18, 4.8, 'rope');
    } else {
      clear(1, 0, 4, 3, 2, 4);
      D(1, 0.3, 4.0, 4, 3.0, 4.2, c); // door leaves
      D(1, 0, 4.0, 4, 0.3, 4.5, 'iron'); // sill
      D(2.45, 0.3, 4.2, 2.55, 3.0, 4.28, 'iron'); // seam between the leaves
      bar(1.8);
      bar(3.2);
    }
    // stencil marks on the header row (white blocks, 1 x 1): only on the ground-level containers, a code per container
    const lantern = is(LANTERN, ix, row, L);
    if (L === 0 && !ajar) {
      const pat = (ix + row) % 3;
      if (pat !== 1) put(1, 3, 4, 'white');
      if (pat === 1 || pat === 2) put(3, 3, 4, 'white');
    }
    if (lantern) clear(2, 3, 4, 2, 3, 4); // the niche for the lantern: the middle header cell is cleared

    // stencil on a free east face (flush columns 0, 2, 4, one row up): a container code
    if (!hasE && ((ix === 2 && row === 1 && L === 0) || (ix === 2 && row === 0 && L === 2))) {
      for (const k of [0, 2, 4]) put(4, 2, k, 'white');
    }
    if (!hasW && ix === 0 && row === 0 && L === 1) {
      for (const k of [0, 2, 4]) put(0, 2, k, 'white');
    }
    if (row === 0 && ((ix === 0 && L === 1) || (ix === 2 && L === 2) || (ix === 1 && L === 0))) {
      for (const i of [0, 2, 4]) put(i, 2, 0, 'white');
    }
  }

  // ------------------------------------------------------------------ ladder channel on the west face of the south row
  // (the roof lip of the top container stays solid; the ladder runs up to it)
  for (let L = 0; L < HEIGHTS[LADDER_ROW][0]; L++) kit.clear(X0, 4 * L, ZS + 1, X0, 4 * L + (L === HEIGHTS[LADDER_ROW][0] - 1 ? 2 : 3), ZS + 2);
  {
    const top = 4 * HEIGHTS[LADDER_ROW][0] - 1;
    kit.detail(X0 + 0.6, 0, ZS + 1.15, X0 + 0.85, top - 0.2, ZS + 1.4, 'metal');
    kit.detail(X0 + 0.6, 0, ZS + 2.6, X0 + 0.85, top - 0.2, ZS + 2.85, 'metal');
    for (let y = 0.5; y < top - 0.2; y += 1) kit.detail(X0 + 0.62, y, ZS + 1.4, X0 + 0.82, y + 0.18, ZS + 2.6, 'metal');
    // wall brackets (iron) behind the rails, every third course
    for (let y = 1.0; y < top - 0.5; y += 3) {
      kit.detail(X0 + 0.85, y, ZS + 1.15, X0 + 1.0, y + 0.2, ZS + 1.4, 'iron');
      kit.detail(X0 + 0.85, y, ZS + 2.6, X0 + 1.0, y + 0.2, ZS + 2.85, 'iron');
    }
  }

  // ------------------------------------------------------------------ the tarp: east half of the south row east column, top
  {
    const cx = X0 + 10;
    const cz = ZS;
    const y = 8; // roof of the 2-high container
    const T = TARP_CLOTH;
    for (let i = 2; i <= 4; i++) for (let k = 0; k <= 4; k++) if (!(i === 2 && (k === 0 || k === 4))) kit.set(cx + i, y, cz + k, T);
    for (let k = 1; k <= 3; k++) kit.set(cx + 3, y + 1, cz + k, T); // a hump over the cargo underneath
    kit.set(cx + 4, y + 1, cz + 2, T);
    for (let k = 0; k <= 4; k++) kit.set(cx + 4, 7, cz + k, T); // the drape down the east face, pulled toward the front
    for (let k = 1; k <= 4; k++) kit.set(cx + 4, 6, cz + k, T);
    for (const k of [3, 4]) kit.set(cx + 4, 5, cz + k, T);
    // lashing ropes over the tarp and the hump
    kit.detail(cx + 2.0, y + 1.0, cz + 0.55, cx + 5.0, y + 1.14, cz + 0.72, 'rope');
    kit.detail(cx + 2.0, y + 1.0, cz + 4.28, cx + 5.0, y + 1.14, cz + 4.45, 'rope');
    kit.detail(cx + 3.0, y + 2.0, cz + 1.0, cx + 4.0, y + 2.14, cz + 1.17, 'rope');
    kit.detail(cx + 3.0, y + 2.0, cz + 2.83, cx + 4.0, y + 2.14, cz + 3.0, 'rope');
    kit.detail(cx + 3.43, y + 2.0, cz + 1.0, cx + 3.6, y + 2.14, cz + 4.0, 'rope');
    for (const k of [0.5, 4.2]) kit.detail(cx + 2.05, y + 1.0, cz + k, cx + 2.3, y + 1.2, cz + k + 0.25, 'iron'); // eyelets
  }

  // ------------------------------------------------------------------ rope coil on the roof of the north middle column
  {
    const cx = X0 + 5;
    const cz = ZN;
    const y = 8;
    const r = (x0, z0, x1, z1) => kit.detail(cx + x0, y, cz + z0, cx + x1, y + 0.22, cz + z1, 'rope');
    r(1.1, 1.1, 3.9, 1.35);
    r(1.1, 3.65, 3.9, 3.9);
    r(1.1, 1.35, 1.35, 3.65);
    r(3.65, 1.35, 3.9, 3.65);
    r(1.7, 1.7, 3.3, 1.9);
    r(1.7, 3.1, 3.3, 3.3);
    r(1.7, 1.9, 1.9, 3.1);
    r(3.1, 1.9, 3.3, 3.1);
    kit.detail(cx + 2.3, y, cz + 2.3, cx + 2.7, y + 0.3, cz + 2.7, 'rope');
    kit.detail(cx + 3.9, y, cz + 2.0, cx + 4.7, y + 0.18, cz + 2.18, 'rope'); // the loose end
  }

  // ------------------------------------------------------------------ the lantern in its niche, top front container
  {
    const lx = X0 + 5 + 2.5;
    const lz = ZS + 4.5;
    const ly = 11.35; // cube 10.9 .. 11.8, cap up to 12.0 exactly: the lantern sits in the notch of the roof edge
    kit.lantern(lx, ly, lz);
    kit.anchor('lantern0', lx, ly, lz);
  }
  kit.anchor('stackFront', at.x + 0.5, 0, at.z + 6.5);
  kit.anchor('ladderBase', at.x - 7.5, 0, ZS + 2);
}

// ============================================================================================ THE CRATE
// Crate design in block units, local 0..2 on every axis, +z is the front. Boxes tile the cube without overlap.
function crateBoxes(hueCol, { egg = false } = {}) {
  const body = [];
  const lid = [];
  const B = (list, x0, y0, z0, x1, y1, z1, col) => list.push([x0, y0, z0, x1, y1, z1, col]);
  B(body, 0, 0, 0, 2, 0.3, 2, 'crate_dark'); // runner base
  for (const [px, pz] of [[0, 0], [1.7, 0], [0, 1.7], [1.7, 1.7]]) B(body, px, 0.3, pz, px + 0.3, 1.8, pz + 0.3, 'iron'); // corner posts
  B(body, 0.3, 0.3, 0.3, 1.7, 1.8, 1.7, 'crate'); // wood core
  const by0 = 0.85;
  const by1 = 1.25;
  B(body, 0.3, by0, 0.1, 1.7, by1, 0.3, hueCol); // hue band, back
  B(body, 1.7, by0, 0.3, 1.9, by1, 1.7, hueCol); // east
  B(body, 0.1, by0, 0.3, 0.3, by1, 1.7, hueCol); // west
  if (egg) {
    // front band: cream with a yolk splat that spills over the band
    B(body, 0.3, by0, 1.7, 0.55, by1, 1.9, hueCol);
    B(body, 1.5, by0, 1.7, 1.7, by1, 1.9, hueCol);
    B(body, 0.55, by0, 1.7, 1.5, by1, 1.9, 'egg_yolk');
    B(body, 0.55, by1, 1.7, 1.45, 1.7, 1.9, 'egg_yolk'); // spill upward over the wood
    B(body, 0.45, 0.45, 1.7, 0.85, by0, 1.9, 'egg_yolk'); // drip
    B(body, 1.1, 0.6, 1.7, 1.3, by0, 1.8, 'egg_yolk'); // second drip
  } else {
    B(body, 0.3, by0, 1.7, 1.7, by1, 1.9, hueCol); // hue band, front
    B(body, 0.85, 1.35, 1.7, 1.15, 1.65, 1.8, 'white'); // stencil dot
  }
  // rope handles on east and west faces, above the band
  for (const [xa, xb] of [[1.7, 1.8], [0.2, 0.3]]) {
    B(body, xa, 1.3, 0.85, xb, 1.6, 0.95, 'rope');
    B(body, xa, 1.3, 1.05, xb, 1.6, 1.15, 'rope');
    B(body, xa, 1.6, 0.85, xb, 1.7, 1.15, 'rope');
  }
  // lid: ring of dark slats, hue panel
  B(lid, 0, 1.8, 1.7, 2, 2.0, 2.0, 'crate_dark');
  B(lid, 0, 1.8, 0, 2, 2.0, 0.3, 'crate_dark');
  B(lid, 0, 1.8, 0.3, 0.3, 2.0, 1.7, 'crate_dark');
  B(lid, 1.7, 1.8, 0.3, 2.0, 2.0, 1.7, 'crate_dark');
  B(lid, 0.3, 1.8, 0.3, 1.7, 2.0, 1.7, hueCol);
  return { body, lid };
}

// rotate a point (x, z) in 0..2 by q quarter turns about the cube centre
const turnPt = (x, z, q) => {
  for (let n = 0; n < (q & 3); n++) [x, z] = [2 - z, x];
  return [x, z];
};

function crateOne(kit, ox, oy, oz, hue, turn) {
  const { body, lid } = crateBoxes(hueColour(hue));
  for (const [x0, y0, z0, x1, y1, z1, col] of [...body, ...lid]) {
    const [a, b] = turnPt(x0, z0, turn);
    const [c, d] = turnPt(x1, z1, turn);
    kit.detail(ox + Math.min(a, c), oy + y0, oz + Math.min(b, d), ox + Math.max(a, c), oy + y1, oz + Math.max(b, d), col);
  }
}

export function crate(rawKit, at, opts = {}) {
  const kit = splitKit(rawKit);
  const hue = opts.hue || 'teal';
  const turn = opts.turn || 0;
  const ox = at.x - 1;
  const oz = at.z - 1;
  crateOne(kit, ox, 0, oz, hue, turn);
  if ((opts.stack || 1) >= 2) crateOne(kit, ox, 2, oz, opts.hue2 || hue, turn + 1);
  rawKit.count('crates', (opts.stack || 1) >= 2 ? 2 : 1);
}

// Movable crate model, metres, origin = centre of the base. Blocks to metres: x 0.5, centred on the cube.
export function CRATE_PARTS(hue = 'teal') {
  const egg = hue === 'egg';
  const { body, lid } = crateBoxes(egg ? 'cream' : hueColour(hue), { egg });
  const conv = (list, pivot) =>
    list.map(([x0, y0, z0, x1, y1, z1, col]) => {
      if (!PALETTE[col]) throw new Error(`unknown colour "${col}"`);
      const r = (v) => Math.round(v * 1000) / 1000;
      return [r(x0 * 0.5 - 0.5 - pivot[0]), r(y0 * 0.5 - pivot[1]), r(z0 * 0.5 - 0.5 - pivot[2]), r(x1 * 0.5 - 0.5 - pivot[0]), r(y1 * 0.5 - pivot[1]), r(z1 * 0.5 - 0.5 - pivot[2]), col];
    });
  return {
    height: 1,
    parts: {
      body: { pivot: [0, 0, 0], boxes: conv(body, [0, 0, 0]) },
      lid: { pivot: [0, 0.9, -0.5], boxes: conv(lid, [0, 0.9, -0.5]) },
    },
  };
}

// ============================================================================================ picture tool helpers
// Draw movable models at rest (copy of market/creatures.js drawCreatures): every box is filled into a 0.025 m cell
// map, only cells with an open face are drawn as free boxes. Metres to blocks: x 2.
export function drawParts(kit, at, items) {
  const ax = Math.round(at.x);
  const az = Math.round(at.z);
  const CELL = 0.025;
  const cells = new Map();
  const key = (i, j, k) => `${i},${j},${k}`;
  const snap = (v) => Math.round(v / CELL + 1e-6);
  const place = (part, x, y, z) => {
    const [px, py, pz] = part.pivot;
    for (const [x0, y0, z0, x1, y1, z1, colour] of part.boxes) {
      if (!PALETTE[colour]) throw new Error(`unknown colour "${colour}"`);
      const i0 = snap(x + px + x0);
      const i1 = Math.max(i0 + 1, snap(x + px + x1));
      const j0 = snap(y + py + y0);
      const j1 = Math.max(j0 + 1, snap(y + py + y1));
      const k0 = snap(z + pz + z0);
      const k1 = Math.max(k0 + 1, snap(z + pz + z1));
      for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) for (let k = k0; k < k1; k++) cells.set(key(i, j, k), colour);
    }
  };
  for (const it of items) for (const p of Object.values(it.parts)) place(p, it.x || 0, it.y || 0, it.z || 0);
  const c2 = CELL * 2;
  for (const [id, colour] of cells) {
    const [i, j, k] = id.split(',').map(Number);
    if (j < 0) continue;
    const open = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => !cells.has(key(i + a, j + b, k + c)));
    if (!open) continue;
    kit.detail(ax + i * c2, j * c2, az + k * c2, ax + (i + 1) * c2, (j + 1) * c2, az + (k + 1) * c2, colour);
  }
}

// A row of the six hues, a pair stacked two high, and the egg crate (rest pose) for the pictures.
export function crateRow(kit, at, opts = {}) {
  CRATE_HUES.forEach((h, n) => crate(kit, { x: at.x + n * 3, z: at.z }, { hue: h }));
  crate(kit, { x: at.x + 19, z: at.z }, { hue: 'teal', hue2: 'mustard', stack: 2, turn: 1 });
  if (opts.parts !== false) drawParts(kit, { x: at.x + 22, z: at.z }, [{ parts: CRATE_PARTS('egg').parts, x: 0, z: 0 }]);
}

export function build(kit, at, opts = {}) {
  stack(kit, at, opts);
  // the six hues beside the stack, for the picture tool only
  crateRow(kit, { x: at.x + 12, z: at.z + 10 }, opts);
}
