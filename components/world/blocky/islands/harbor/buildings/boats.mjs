// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/buildings/boats.js). Changes: D0. D19 (unused names removed for lint, no change in behaviour). To re-sync: copy the file again and re-apply the named changes.
// The seven boats of Harbor Warehouse (island 3): movable models as plain data, plus a picture builder.
// Units: METRES in the models. Every box edge sits on a 0.05 m lattice. +z is the model's front (the BOW), +x is the
// starboard side as seen from the stern... in the world +z is SOUTH, +x EAST (boats lie bow to the south).
// Model origin = the centre of the hull at the WATERLINE (y 0 = water surface). Boxes are
// [x0, y0, z0, x1, y1, z1, colourName, emissive?] relative to their part's pivot. Boxes inside one part never overlap.
//
// HULL  3 x 2 blocks = 1.5 m long (z -0.75..+0.75) x 1.0 m wide (x -0.5..+0.5). Lowest box -0.20 m (bob range 0.15 m
// is safe), gunwale top +0.30 m, mast tip +1.50 m. EVERY MODEL IS 1.50 m HIGH, measured (script at the end of the task).
//
// EXPORTS
//   boatModel(n, opts = {})  n = 1..7 -> { height, parts }. opts.hull = hull colour name (override),
//                            opts.cargo = 'teal'|'mustard'|'navy'|'oxblood'|'orange'|'cream' adds the part 'cargo'.
//   BOATS                    [boatModel(1) .. boatModel(7)] (no cargo)
//   BOAT_BELL                { height, parts: { bell } } the brass bell on its own; pivot = hanging point (top of the cap)
//   digitBoxes(n, opts)      the numeral n (1..7) as boxes, 3 x 5 pixels of 0.1 m (0.3 m wide x 0.5 m tall).
//                            Default frame: digit faces +z, viewed from +z, reads left to right along +x; box min corner
//                            of the digit = [0, 0, 0], thickness 0.05 in z, colour 'ink'.
//                            opts = { face: '+z'|'-z'|'+x'|'-x', origin: [x, y, z] (min corner of the digit's bounding
//                            box), colour, px (0.1), depth (0.05) }; the digit always reads correctly seen from the
//                            side its face names.
//   build(kit, at, opts)     picture: water strip + all seven boats at rest. opts.single = n draws one boat alone,
//                            opts.cargoHue (hue name) its cargo, opts.parts === false draws only the water.
//
// PARTS PER BOAT (names exact). Pivots in model metres (x, y, z); boxes are relative to the pivot.
//   hull       pivot [0, 0, 0]            whole body, deck, gunwale, fender, stripe, bollards, bow-lantern post and cap
//   deckhouse  pivot [0, 0, 0]            W boats 1, 3, 5: wheelhouse (lit windows). C boats 2, 4, 6: cargo well with hatch.
//                                         boat 7: thwarts and shipped oars
//   mast       pivot [0, footY, zm]       foot of the mast: boats 1, 3, 5 [0, 0.20, -0.20]; boats 2, 4, 6 [0, 0.20, 0.35];
//                                         boat 7 [0, 0.10, 0.10]. Carries collar, brass tip, bell arm, pennant; boat 7 also
//                                         the boom and the SAIL (the sail is inside the mast part; no extra part)
//   flag       pivot [0, 0.70, zm-0.05]   boats 1..6 (boat 7: [0, 0.80, 0.05]); the mast's aft edge, flag trails to -z.
//                                         Cloth 0.5 m long x 0.7 m tall, 0.05 thick, white, accent stripe at the foot,
//                                         digit n in ink on BOTH faces (+x and -x); so it reads from rot 0 and rot 3
//   lantern    pivot [0, 0.45, 0.65]      emissive 'lantern' cube 0.1 x 0.2 x 0.1 at the bow
//   bell       pivot [0.2, bellY, zm]     bellY 0.50 (boats 1..6) / 0.55 (boat 7). Rings by swinging about x or z.
//   cargo      pivot [0, deckY, cz]       only with opts.cargo. 0.3 m cube, pivot at the centre of its base on the deck:
//                                         boats 1..6 [0, 0.20, -0.55] (aft deck);
//                                         boat 7 [0, 0.10, -0.20] (cockpit floor)
// Flag size deviation: the job says 1 x 0.75 BLOCKS (0.5 x 0.375 m) but also a digit 0.5 m tall; the cloth is therefore
// 0.5 m long x 0.7 m tall.
//
// Boats: 1 teal W (wheelhouse, life ring) | 2 orange C (blue tarp over the hatch) | 3 navy W (funnel) |
//        4 mustard C (plank hatch, boat hook) | 5 oxblood W (radar) | 6 cream C (red tarp, winch) |
//        7 teal dinghy with a cream band and a sail.

import { PALETTE } from '../../../grid.mjs';

const S = 0.05;
const r4 = (v) => Math.round(v * 1e4) / 1e4;

// ------------------------------------------------------------------ voxel painter -> merged boxes
class Vox {
  constructor() {
    this.m = new Map();
  }
  box(x0, y0, z0, x1, y1, z1, c) {
    const a = (v) => Math.round(v / S);
    for (let i = a(x0); i < a(x1); i++) for (let j = a(y0); j < a(y1); j++) for (let k = a(z0); k < a(z1); k++) this.m.set(`${i},${j},${k}`, c);
  }
  clear(x0, y0, z0, x1, y1, z1) {
    const a = (v) => Math.round(v / S);
    for (let i = a(x0); i < a(x1); i++) for (let j = a(y0); j < a(y1); j++) for (let k = a(z0); k < a(z1); k++) this.m.delete(`${i},${j},${k}`);
  }
  set(i, j, k, c) {
    if (c === null) this.m.delete(`${i},${j},${k}`);
    else this.m.set(`${i},${j},${k}`, c);
  }
  boxes() {
    const cells = [...this.m].map(([key, c]) => [...key.split(',').map(Number), c]);
    cells.sort((p, q) => p[1] - q[1] || p[2] - q[2] || p[0] - q[0]);
    const used = new Set();
    const at = (i, j, k) => this.m.get(`${i},${j},${k}`);
    const free = (i, j, k, c) => at(i, j, k) === c && !used.has(`${i},${j},${k}`);
    const out = [];
    for (const [i, j, k, c] of cells) {
      if (used.has(`${i},${j},${k}`)) continue;
      let i1 = i;
      while (free(i1 + 1, j, k, c)) i1++;
      let k1 = k;
      const rowOk = (kk, jj) => {
        for (let ii = i; ii <= i1; ii++) if (!free(ii, jj, kk, c)) return false;
        return true;
      };
      while (rowOk(k1 + 1, j)) k1++;
      let j1 = j;
      const layerOk = (jj) => {
        for (let kk = k; kk <= k1; kk++) if (!rowOk(kk, jj)) return false;
        return true;
      };
      while (layerOk(j1 + 1)) j1++;
      for (let jj = j; jj <= j1; jj++) for (let kk = k; kk <= k1; kk++) for (let ii = i; ii <= i1; ii++) used.add(`${ii},${jj},${kk}`);
      const emissive = c.endsWith('!');
      const name = emissive ? c.slice(0, -1) : c;
      if (!PALETTE[name]) throw new Error(`unknown colour "${name}"`);
      const b = [r4(i * S), r4(j * S), r4(k * S), r4((i1 + 1) * S), r4((j1 + 1) * S), r4((k1 + 1) * S), name];
      if (emissive) b.push(1);
      out.push(b);
    }
    return out;
  }
}

// ------------------------------------------------------------------ numerals (3 x 5 font, pixel 0.1 m)
const FONT = {
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'],
  7: ['111', '001', '010', '010', '010'],
};

export function digitBoxes(n, opts = {}) {
  const rows = FONT[n];
  if (!rows) throw new Error(`digit ${n} is not 1..7`);
  const { face = '+z', origin = [0, 0, 0], colour = 'ink', px = 0.1, depth = 0.05 } = opts;
  const [ox, oy, oz] = origin;
  // rectangles in pixel units: [u0, u1, v0, v1], u to the right as seen, v up
  const open = new Map();
  const rects = [];
  rows.forEach((row, r) => {
    const runs = [...row.matchAll(/1+/g)].map((m) => [m.index, m.index + m[0].length]);
    const seen = new Set();
    for (const [u0, u1] of runs) {
      const key = `${u0}-${u1}`;
      seen.add(key);
      const o = open.get(key);
      if (o && o.last === r - 1) {
        o.v0 = 4 - r;
        o.last = r;
      } else {
        const rect = { u0, u1, v0: 4 - r, v1: 5 - r, last: r };
        open.set(key, rect);
        rects.push(rect);
      }
    }
    for (const key of [...open.keys()]) if (!seen.has(key)) open.delete(key);
  });
  const W = 3;
  return rects.map(({ u0, u1, v0, v1 }) => {
    const y0 = oy + v0 * px;
    const y1 = oy + v1 * px;
    let b;
    if (face === '+z') b = [ox + u0 * px, y0, oz, ox + u1 * px, y1, oz + depth];
    else if (face === '-z') b = [ox + (W - u1) * px, y0, oz, ox + (W - u0) * px, y1, oz + depth];
    else if (face === '+x') b = [ox, y0, oz + (W - u1) * px, ox + depth, y1, oz + (W - u0) * px];
    else if (face === '-x') b = [ox, y0, oz + u0 * px, ox + depth, y1, oz + u1 * px];
    else throw new Error(`face ${face}`);
    return [...b.map(r4), colour];
  });
}

// ------------------------------------------------------------------ the bell
const BELL_BOXES = [
  [-0.05, -0.05, -0.05, 0.05, 0, 0.05, 'brass'],
  [-0.1, -0.15, -0.1, 0.1, -0.05, 0.1, 'brass'],
  [-0.05, -0.2, -0.05, 0.05, -0.15, 0.05, 'iron'],
];
export const BOAT_BELL = { height: 0.2, parts: { bell: { pivot: [0, 0, 0], boxes: BELL_BOXES.map((b) => [...b]) } } };

// ------------------------------------------------------------------ configuration
const CFG = {
  1: { hull: 'container_teal', stripe: 'white', kind: 'W', wall: 'plaster', roof: 'roof_slate', cap: 'container_teal', extra: 'buoy', pennant: 'egg_yolk' },
  2: { hull: 'crane_orange', stripe: 'pier_stone', kind: 'C', cover: 'cloth_blue', extra: 'coil', pennant: 'ramp_red' },
  3: { hull: 'container_navy', stripe: 'white', kind: 'W', wall: 'plaster_blue', roof: 'crane_orange', cap: 'container_navy', extra: 'funnel', pennant: 'crane_orange' },
  4: { hull: 'container_mustard', stripe: 'pier_stone', kind: 'C', cover: 'plank', extra: 'hook', pennant: 'container_teal' },
  5: { hull: 'container_oxblood', stripe: 'white', kind: 'W', wall: 'plaster', roof: 'roof_slate', cap: 'container_oxblood', extra: 'radar', pennant: 'egg_yolk' },
  6: { hull: 'plaster', stripe: 'pier_stone', kind: 'C', cover: 'cloth_red', extra: 'winch', pennant: 'ramp_red' },
  7: { hull: 'container_teal', stripe: 'white', kind: 'D', band: 'cream', pennant: 'crane_orange' },
};
const CARGO = { teal: 'container_teal', mustard: 'container_mustard', navy: 'container_navy', oxblood: 'container_oxblood', orange: 'crane_orange', cream: 'cream' };

// ------------------------------------------------------------------ hull
// half-width of the topsides by z slice (metres), stern to bow
const HW = [
  [-0.75, -0.7, 0.35],
  [-0.7, -0.6, 0.45],
  [-0.6, 0.1, 0.5],
  [0.1, 0.25, 0.45],
  [0.25, 0.4, 0.4],
  [0.4, 0.5, 0.3],
  [0.5, 0.6, 0.2],
  [0.6, 0.7, 0.1],
  [0.7, 0.75, 0.05],
];
const hwAt = (zc, f = 1) => {
  if (zc > 0.75) return 0;
  const s = HW.find(([a, b]) => zc >= a && zc < b);
  return Math.max(S, Math.round((s[2] * f) / S) * S);
};

function hullBoxes(c, hullColour) {
  const V = new Vox();
  const dinghy = c.kind === 'D';
  for (let k = -15; k < 15; k++) {
    const zc = (k + 0.5) * S;
    const hwTop = hwAt(zc);
    const hwNext = hwAt(zc + S);
    const innerHW = Math.min(hwTop, hwNext) - S;
    for (let j = -4; j < 6; j++) {
      const yc = (j + 0.5) * S;
      let f = 1;
      let col = hullColour;
      if (yc < -0.1) {
        f = 0.5;
        col = 'plank_dark';
      } else if (yc < -0.05) f = 0.8;
      else if (yc < 0.05) {
        f = 0.92;
        col = c.stripe;
      }
      const hw = yc < 0.2 ? hwAt(zc, f) : hwTop;
      for (let i = -10; i < 10; i++) {
        const xc = (i + 0.5) * S;
        const ax = Math.abs(xc);
        if (ax > hw) continue;
        let cc = col;
        const interior = k > -15 && ax < innerHW;
        if (yc >= 0.05 && yc < 0.2) {
          if (!dinghy && interior && yc >= 0.15) cc = 'wet_plank'; // deck, top at 0.20
          else if (dinghy && interior && yc >= 0.1) continue; // open cockpit
          if (dinghy && interior && yc < 0.1) cc = 'wet_plank'; // floor
          else if (ax >= hwTop - S && yc >= 0.1 && yc < 0.15 && zc >= -0.6 && zc < 0.1) cc = 'rope'; // fender strip
          else if (dinghy && yc >= 0.15 && c.band) cc = c.band; // cream stripe
          if (ax < 0.05 && zc > 0.7 && yc > 0.05) cc = 'plank_dark'; // stem
        } else if (yc >= 0.2 && yc < 0.25) {
          if (interior) continue;
          else cc = hullColour;
          if (dinghy && !interior && k > -15) cc = hullColour;
          if (dinghy && k === -15) cc = hullColour;
        } else if (yc >= 0.25) {
          if (interior) continue;
          cc = 'plank_dark'; // gunwale rim
        }
        V.set(i, j, k, cc);
      }
    }
  }
  // bow lantern post and cap (the lantern itself is its own part)
  V.box(-0.05, 0.3, 0.6, 0.05, 0.35, 0.7, 'iron');
  V.box(-0.1, 0.55, 0.55, 0.1, 0.6, 0.75, 'iron');
  // stern bollards on the working boats
  if (!dinghy) {
    V.box(0.3, 0.2, -0.65, 0.4, 0.3, -0.55, 'iron');
    V.box(-0.4, 0.2, -0.65, -0.3, 0.3, -0.55, 'iron');
    V.box(0.3, 0.3, -0.65, 0.4, 0.35, -0.55, 'brass');
    V.box(-0.4, 0.3, -0.65, -0.3, 0.35, -0.55, 'brass');
  } else {
    for (const z of [-0.2, 0.15]) {
      V.box(0.45, 0.3, z, 0.5, 0.4, z + 0.05, 'iron'); // rowlocks
      V.box(-0.5, 0.3, z, -0.45, 0.4, z + 0.05, 'iron');
    }
  }
  return V.boxes();
}

// ------------------------------------------------------------------ deckhouses
function wheelhouse(c) {
  const V = new Vox();
  V.box(-0.25, 0.2, -0.1, 0.25, 0.55, 0.35, c.wall);
  V.box(-0.25, 0.2, -0.1, 0.25, 0.3, 0.35, 'plank_dark'); // sill band
  for (const [x0, x1] of [[-0.25, -0.2], [0.2, 0.25]])
    for (const [z0, z1] of [[-0.1, -0.05], [0.3, 0.35]]) V.box(x0, 0.3, z0, x1, 0.55, z1, 'plank_dark'); // corner posts
  for (const [x0, x1] of [[-0.2, -0.05], [0.05, 0.2]]) {
    V.clear(x0, 0.35, 0.3, x1, 0.5, 0.35); // front windows, recessed, lit
    V.box(x0, 0.35, 0.25, x1, 0.5, 0.3, 'lantern!');
    V.box(x0, 0.5, 0.3, x1, 0.55, 0.35, 'plank_dark'); // lintel
  }
  for (const s of [1, -1]) {
    const a = s > 0 ? 0.2 : -0.25;
    const b = s > 0 ? 0.25 : -0.2;
    V.clear(a, 0.35, 0.15, b, 0.5, 0.3); // side windows
    V.box(s > 0 ? 0.15 : -0.2, 0.35, 0.15, s > 0 ? 0.2 : -0.15, 0.5, 0.3, 'lantern!');
  }
  V.box(-0.1, 0.2, -0.1, 0.1, 0.45, -0.05, 'timber'); // back door
  V.box(0.05, 0.3, -0.15, 0.1, 0.35, -0.1, 'brass'); // handle
  V.box(-0.3, 0.55, -0.15, 0.3, 0.6, 0.4, c.roof); // roof with overhang
  V.box(-0.15, 0.6, 0, 0.15, 0.65, 0.3, c.cap); // raised roof panel
  V.box(-0.3, 0.55, 0.4, 0.3, 0.6, 0.45, 'plank_dark'); // front gutter board
  V.clear(-0.3, 0.55, 0.4, -0.25, 0.6, 0.45);
  V.clear(0.25, 0.55, 0.4, 0.3, 0.6, 0.45);
  if (c.extra === 'buoy') {
    for (const [x0, x1] of [[0.25, 0.3, 1], [-0.3, -0.25, -1]]) {
      for (let r = 0; r < 4; r++)
        for (let q = 0; q < 4; q++) {
          if ((r === 1 || r === 2) && (q === 1 || q === 2)) continue;
          const white = (r + q) % 2 === 1;
          V.box(x0, 0.35 + r * S, -0.1 + q * S, x1, 0.4 + r * S, -0.05 + q * S, white ? 'white' : 'ramp_red');
        }
    }
  }
  if (c.extra === 'funnel') {
    V.box(-0.1, 0.65, 0.0, 0.1, 0.75, 0.2, 'iron');
    V.box(-0.1, 0.75, 0.0, 0.1, 0.8, 0.2, 'egg_yolk');
    V.box(-0.1, 0.8, 0.0, 0.1, 0.85, 0.2, 'ink');
  }
  if (c.extra === 'radar') {
    V.box(-0.05, 0.65, 0.1, 0.05, 0.75, 0.2, 'metal');
    V.box(-0.2, 0.75, 0.1, 0.2, 0.8, 0.15, 'metal');
    V.box(-0.2, 0.8, 0.1, -0.15, 0.85, 0.15, 'metal');
    V.box(0.15, 0.8, 0.1, 0.2, 0.85, 0.15, 'metal');
  }
  return V.boxes();
}

function hatch(c) {
  const V = new Vox();
  V.box(-0.25, 0.2, -0.3, 0.25, 0.4, 0.2, 'plank_dark'); // coaming
  V.clear(-0.2, 0.25, -0.25, 0.2, 0.4, 0.15);
  V.box(-0.2, 0.2, -0.25, 0.2, 0.25, 0.15, 'ink'); // dark hold
  V.box(-0.15, 0.25, -0.2, -0.05, 0.35, -0.1, 'crate'); // two crates seen in the open half
  V.box(0.05, 0.25, -0.25, 0.15, 0.3, -0.15, 'crate_dark');
  V.box(-0.25, 0.4, -0.05, 0.25, 0.45, 0.2, c.cover); // hatch cover over the forward half
  V.box(-0.25, 0.4, 0.05, 0.25, 0.45, 0.1, 'rope'); // lashings
  V.box(-0.25, 0.4, 0.15, 0.25, 0.45, 0.2, 'rope');
  V.box(-0.25, 0.4, -0.3, -0.2, 0.45, -0.25, 'brass'); // corner cleats
  V.box(0.2, 0.4, -0.3, 0.25, 0.45, -0.25, 'brass');
  V.box(-0.25, 0.4, -0.05, 0.25, 0.45, 0, 'plank_dark'); // hatch edge batten
  if (c.extra === 'coil') V.box(-0.1, 0.2, 0.45, 0.1, 0.25, 0.55, 'rope');
  if (c.extra === 'coil') V.box(-0.05, 0.25, 0.45, 0.05, 0.3, 0.5, 'rope');
  if (c.extra === 'hook') {
    V.box(0.35, 0.2, -0.5, 0.4, 0.25, 0.3, 'timber');
    V.box(-0.4, 0.2, -0.5, -0.35, 0.25, 0.3, 'timber');
    V.box(0.35, 0.25, 0.3, 0.4, 0.3, 0.35, 'metal');
  }
  if (c.extra === 'winch') {
    V.box(-0.1, 0.2, 0.4, 0.1, 0.35, 0.5, 'iron');
    V.box(-0.15, 0.25, 0.4, -0.1, 0.3, 0.5, 'brass');
    V.box(0.1, 0.25, 0.4, 0.15, 0.3, 0.5, 'brass');
    V.box(-0.1, 0.35, 0.4, 0.1, 0.4, 0.5, 'plank_dark');
  }
  return V.boxes();
}

function dinghyFittings() {
  const V = new Vox();
  V.box(-0.45, 0.15, -0.5, 0.45, 0.2, -0.4, 'plank'); // aft thwart
  V.box(-0.4, 0.15, 0, 0.4, 0.2, 0.2, 'plank'); // mast thwart
  V.box(-0.25, 0.15, 0.35, 0.25, 0.2, 0.45, 'plank'); // bow seat
  V.box(-0.4, 0.15, -0.7, 0.4, 0.2, -0.6, 'plank'); // stern sheets
  V.box(-0.4, 0.1, -0.6, 0.4, 0.15, -0.55, 'plank_dark'); // knee under the stern sheets
  for (const s of [1, -1]) {
    const a = s > 0 ? 0.3 : -0.35;
    V.box(a, 0.2, -0.5, a + 0.05, 0.25, 0.3, 'timber'); // oar shaft along the thwarts
    V.box(a - 0.05, 0.2, -0.65, a + 0.1, 0.25, -0.5, 'plaster'); // oar blade
  }
  return V.boxes();
}

// ------------------------------------------------------------------ mast, flag, lantern, cargo
function mastBoxes(n, c, footY, zm, bellY) {
  const top = r4(1.5 - footY);
  const V = new Vox();
  V.box(-0.05, 0, -0.05, 0.05, top, 0.05, 'timber');
  if (c.kind !== 'D') V.box(-0.1, 0, -0.1, 0.1, 0.05, 0.1, 'plank_dark');
  V.box(-0.05, top - 0.05, -0.05, 0.05, top, 0.05, 'brass');
  const armY = r4(bellY - footY);
  V.box(0.05, armY, -0.05, 0.25, armY + 0.05, 0.05, 'iron');
  if (c.kind !== 'D') {
    V.box(-0.05, top - 0.1, -0.3, 0, top - 0.05, -0.05, c.pennant);
    V.box(-0.05, top - 0.05, -0.15, 0, top, -0.05, c.pennant);
  } else {
    // boom and a triangular sail of cloth, stepped
    V.box(-0.05, 0.2, -0.6, 0, 0.25, -0.05, 'timber');
    const lens = [0.5, 0.5, 0.45, 0.4, 0.35, 0.3, 0.25, 0.15, 0.1];
    lens.forEach((len, row) => V.box(-0.05, 0.25 + row * S, -0.05 - len, 0, 0.3 + row * S, -0.05, 'cloth'));
    V.box(-0.05, 0.3, -0.5, 0, 0.35, -0.05, 'crane_orange'); // an orange band low on the sail
  }
  return V.boxes();
}

function flagBoxes(n, c) {
  const V = new Vox();
  V.box(-0.05, 0, -0.5, 0, 0.7, 0, 'white');
  V.box(-0.05, 0, -0.5, 0, 0.05, 0, c.pennant);
  V.box(-0.05, 0.65, -0.5, 0, 0.7, 0, c.pennant);
  const cloth = V.boxes();
  // digit 0.3 x 0.5 on both faces, centred on the cloth: z -0.4..-0.1, y 0.1..0.6
  const front = digitBoxes(n, { face: '+x', origin: [0, 0.1, -0.4], colour: 'ink' });
  const back = digitBoxes(n, { face: '-x', origin: [-0.1, 0.1, -0.4], colour: 'ink' });
  return [...cloth, ...front, ...back];
}

function cargoBoxes(hue) {
  const body = CARGO[hue];
  if (!body) throw new Error(`unknown cargo hue "${hue}"`);
  const V = new Vox();
  V.box(-0.15, 0, -0.15, 0.15, 0.05, 0.15, 'plank_dark');
  V.box(-0.15, 0.05, -0.15, 0.15, 0.25, 0.15, body);
  for (const x of [-0.15, 0.1]) for (const z of [-0.15, 0.1]) V.box(x, 0.05, z, x + 0.05, 0.25, z + 0.05, 'plank_dark');
  V.box(-0.15, 0.25, -0.15, 0.15, 0.3, 0.15, 'plank');
  // white stencil on all four faces
  V.box(0.1, 0.1, -0.05, 0.15, 0.2, 0.05, 'white');
  V.box(-0.15, 0.1, -0.05, -0.1, 0.2, 0.05, 'white');
  V.box(-0.05, 0.1, 0.1, 0.05, 0.2, 0.15, 'white');
  V.box(-0.05, 0.1, -0.15, 0.05, 0.2, -0.1, 'white');
  return V.boxes();
}

// ------------------------------------------------------------------ the model
export function boatModel(n, opts = {}) {
  const c = CFG[n];
  if (!c) throw new Error(`boat ${n} is not 1..7`);
  const hullColour = opts.hull || c.hull;
  const dinghy = c.kind === 'D';
  const footY = dinghy ? 0.1 : 0.2;
  const zm = c.kind === 'W' ? -0.2 : c.kind === 'C' ? 0.35 : 0.1;
  const bellY = dinghy ? 0.55 : 0.5;
  const flagY = dinghy ? 0.8 : 0.7;
  const parts = {
    hull: { pivot: [0, 0, 0], boxes: hullBoxes(c, hullColour) },
    deckhouse: { pivot: [0, 0, 0], boxes: c.kind === 'W' ? wheelhouse(c) : c.kind === 'C' ? hatch(c) : dinghyFittings() },
    mast: { pivot: [0, footY, zm], boxes: mastBoxes(n, c, footY, zm, bellY) },
    flag: { pivot: [0, flagY, r4(zm - 0.05)], boxes: flagBoxes(n, c) },
    lantern: { pivot: [0, 0.45, 0.65], boxes: [[-0.05, -0.1, -0.05, 0.05, 0.1, 0.05, 'lantern', 1]] },
    bell: { pivot: [0.2, bellY, zm], boxes: BELL_BOXES.map((b) => [...b]) },
  };
  if (opts.cargo) parts.cargo = { pivot: [0, dinghy ? 0.1 : 0.2, dinghy ? -0.2 : -0.55], boxes: cargoBoxes(opts.cargo) };
  return { height: 1.5, parts };
}

export const BOATS = [1, 2, 3, 4, 5, 6, 7].map((n) => boatModel(n));

// ------------------------------------------------------------------ picture: draw parts at rest (cells 0.05 m)
function drawBoats(kit, at, items) {
  const ax = Math.round(at.x);
  const az = Math.round(at.z);
  const cells = new Map();
  const key = (i, j, k) => ((i + 512) * 1024 + (j + 512)) * 1024 + (k + 512);
  const snap = (v) => Math.round(v / S + 1e-6);
  for (const it of items) {
    for (const part of Object.values(it.model.parts)) {
      const [px, py, pz] = part.pivot;
      for (const b of part.boxes) {
        const [x0, y0, z0, x1, y1, z1, colour, em] = b;
        if (!PALETTE[colour]) throw new Error(`unknown colour "${colour}"`);
        const i0 = snap(it.x + px + x0);
        const i1 = snap(it.x + px + x1);
        const j0 = snap(py + y0);
        const j1 = snap(py + y1);
        const k0 = snap(it.z + pz + z0);
        const k1 = snap(it.z + pz + z1);
        for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) for (let k = k0; k < k1; k++) cells.set(key(i, j, k), [i, j, k, colour, em]);
      }
    }
  }
  const cs = S * 2; // cell size in blocks
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const [i, j, k, colour, em] of cells.values()) {
    if (j < 0) continue; // below the water surface
    if (!dirs.some(([a, b, c]) => !cells.has(key(i + a, j + b, k + c)))) continue;
    kit.detail(ax + i * cs, j * cs, az + k * cs, ax + (i + 1) * cs, (j + 1) * cs, az + (k + 1) * cs, colour, em ? { emissive: 1 } : {});
  }
}

const PREVIEW_CARGO = ['mustard', 'oxblood', 'orange', 'teal', 'cream', 'navy'];

export function build(kit, at, opts = {}) {
  const single = opts.single;
  const nBoats = single ? 1 : 7;
  const z0 = single ? at.z - 3 : at.z - 14;
  const z1 = single ? at.z + 3 : at.z + 13;
  const x0 = at.x - 1;
  const x1 = at.x + 1;
  kit.fill(x0 - 1, -1, z0 - 1, x1 + 1, -1, z1 + 1, 'pier_stone');
  kit.fill(x0, -1, z0, x1, -1, z1, 'water');
  if (opts.lamps !== false) {
    for (const [lx, lz] of [[x0 - 1, z0 - 1], [x1 + 1, z0 - 1], [x0 - 1, z1 + 1], [x1 + 1, z1 + 1]]) {
      kit.fill(lx, 0, lz, lx, 0, lz, 'iron');
      kit.lantern(lx + 0.5, 1.7, lz + 0.5);
    }
  }
  if (opts.parts === false) return;
  const items = [];
  for (let b = 0; b < nBoats; b++) {
    const n = single || b + 1;
    const hue = opts.cargoHue || (n <= 6 ? PREVIEW_CARGO[n - 1] : undefined);
    const model = boatModel(n, { cargo: opts.noCargo ? undefined : hue });
    const cell = single ? 0 : (n - 4) * 4; // block offset of the boat's centre cell from at.z
    items.push({ model, x: 0.25, z: (cell + 0.5) * 0.5 });
  }
  drawBoats(kit, at, items);
  kit.count('boats', nBoats);
}
