// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/buildings/crane.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// HARBOR WAREHOUSE: the orange Gantry Crane, the island's one hard vertical line.
// One block = 0.5 m. +z is SOUTH, +x EAST, y = 0 is the first course above the ground (the top of the plinth ground is y = -1).
// build(kit, at, opts): at = { x, z } is the block the footprint is centred on; the 8 x 8 footprint covers cells at.x-4 .. at.x+3
// (and the same in z), i.e. the continuous range at.x-4 .. at.x+4. opts.parts === false leaves out the movable parts.
//
// MEASURED (script blocky/islands/harbor/craneCheck.mjs): static crane incl. details and bits = 8 x 8 blocks (4 x 4 m), 26 blocks (13 m)
// tall, exactly. The jib, trolley, cable, hook and crate are NOT inside the footprint (the jib runs 14 blocks SE of the axis);
// everything, parts included, stays at or below y 26 (13 m).
//
// STATIC (blocks): pier_stone plinth y 0..1 (teal panels low, white/orange hazard ring on top), 8 x 8 base y 2..5, 6 x 6 shaft y 6..20
// with tie rings at y 5, 9, 13, 17 and single steel diagonals, ladder (south face, landing at y 5, hatch in the deck), deck y 21
// (8 x 8, round steel turntable), rails and bunting, cab 3 x 3 x 3 at x 0..2 z -4..-2 y 22..24 (teal, ONE lit window on the
// south-east corner cell, door and stove pipe), counter-jib (7 stepped cells, NW) with counterweight at x -4..-3 z -4..-3 y 22..24,
// A-frame apex over cell (-2,-2) up to y 24, the lamp sits on it (y 25).
//
// ANCHORS, ABSOLUTE block coordinates (kit.anchor). Relative to at they are exactly the numbers below (add at.x, at.z):
//   swingPivot (0, 22, 0)      centre of the turntable top = the swing axis
//   jibTip     (14, 23.5, 14)  jib tip in the rest pose (mid-height of the tip post)
//   hookRest   (11.4, 11.8, 11.3)  hook point at rest (= crate pivot)
//   lampTop    (-1.5, 25.5, -1.5)  centre of the red lamp (its top face is y 26)
//   cabWindow  (2, 23.5, -1)   outside face of the lit window (south face of the cab, glass also shows on the east face)
//   ladderBase (0.5, 2, 3.9)   foot of the ladder, on the plinth top
//   lantern0   (-0.5, 2.45, 3.5)  lit lantern, south side;  lantern1 (3.5, 2.45, -0.5)  lit lantern, east side
//
// MOVABLE PARTS: CRANE_PARTS = { height: 13, parts }, METRES, model origin = the centre of the footprint on the ground (so the swing
// axis is the vertical line through the origin). Boxes [x0,y0,z0,x1,y1,z1,colour,emissive?] are relative to the part pivot; every edge
// is on the 0.05 m lattice; boxes within a part never overlap (checked).
//   jib      pivot [0, 11, 0]       the swing axis at 11 m. 14 stepped diagonal steps (1 east + 1 south each), about 20 blocks = 10 m
//                                   along the diagonal; top chord + two lower chords + zig-zag braces, iron joints, tip post,
//                                   red pennant and a lit lantern under the tip. Swing the jib AND trolley, cable, hook, crate together
//                                   +-12 degrees about the vertical axis through the origin: checked, no collision with the static crane.
//   trolley  pivot [5.65, 11, 5.65]  centre of the trolley at the jib's lower-chord level, 8 m along the jib (rest); slides along the
//                                   diagonal. Mustard housing, iron carriage, a little lit work lamp (emissive).
//   cable    pivot [5.65, 10.4, 5.65] where the cable leaves the trolley; box runs 4 m DOWN from the pivot; scale y to lengthen.
//   hook     pivot [5.65, 6.4, 5.65]  the cable's bottom end; brass and iron block hook below it.
//   crate    pivot [5.7, 5.9, 5.65]   the hook point; 1 m cube hanging 0.7..1.7 m BELOW the pivot (teal, iron corner posts and strap,
//                                   pale lid, label plates, four iron slings up to a shackle at the pivot): pendulum about the pivot.
//   lamp     pivot [-0.75, 12.75, -0.75]  centre of the 0.5 m red warning lamp (iron cage), emissive (ON). It does not swing.
// LAMP_OFF: the boxes of the dark lamp (same pivot and layout as parts.lamp, ramp_red not emissive).
// craneModel() returns a fresh deep copy of CRANE_PARTS.
//
// Not met: the counter-jib is 7 stepped cells (about 5.7 blocks along the diagonal), not 8, because an 8 x 8 footprint ends at the
// corner cell (-4,-4) and an 8th cell next to the axis would be hit by the swinging jib.

// ---------------------------------------------------------------- a tiny voxel rasteriser for the movable parts
// Movable parts are plain boxes in METRES. They are drawn here on a 0.05 m lattice (first put wins, so nothing overlaps),
// then merged greedily into as few boxes as possible.
const L = 0.05;
class Raster {
  constructor() {
    this.cells = new Map();
  }
  put(i, j, k, c, e) {
    const key = `${i},${j},${k}`;
    if (!this.cells.has(key)) this.cells.set(key, [i, j, k, c, e ? 1 : 0]);
  }
  box(x0, y0, z0, x1, y1, z1, c, e) {
    const a = [x0, y0, z0].map((v) => Math.round(v / L));
    const b = [x1, y1, z1].map((v) => Math.round(v / L));
    for (let i = a[0]; i < b[0]; i++) for (let j = a[1]; j < b[1]; j++) for (let k = a[2]; k < b[2]; k++) this.put(i, j, k, c, e);
  }
  // a cube of side t (a multiple of 0.05) centred on (x, y, z)
  cube(x, y, z, t, c, e) {
    const n = Math.max(1, Math.round(t / L));
    const i0 = Math.round(x / L - n / 2);
    const j0 = Math.round(y / L - n / 2);
    const k0 = Math.round(z / L - n / 2);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) this.put(i0 + i, j0 + j, k0 + k, c, e);
  }
  // a stepped diagonal of cubes from p to q
  strut(p, q, t, c, e) {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const n = Math.max(1, Math.ceil(d / L));
    for (let s = 0; s <= n; s++) this.cube(p[0] + ((q[0] - p[0]) * s) / n, p[1] + ((q[1] - p[1]) * s) / n, p[2] + ((q[2] - p[2]) * s) / n, t, c, e);
  }
  // greedy merge into boxes, relative to a pivot (metres)
  boxes(pivot) {
    const groups = new Map();
    for (const [i, j, k, c, e] of this.cells.values()) {
      const key = `${c}|${e}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push([i, j, k]);
    }
    const out = [];
    const r = (v) => Math.round(v * 1000) / 1000;
    for (const [key, list] of groups) {
      const [c, e] = key.split('|');
      const has = new Set(list.map(([i, j, k]) => `${i},${j},${k}`));
      const used = new Set();
      list.sort((p, q) => p[1] - q[1] || p[2] - q[2] || p[0] - q[0]);
      const free = (i, j, k) => has.has(`${i},${j},${k}`) && !used.has(`${i},${j},${k}`);
      for (const [i, j, k] of list) {
        if (used.has(`${i},${j},${k}`)) continue;
        let i1 = i;
        while (free(i1 + 1, j, k)) i1++;
        let k1 = k;
        const rowFree = (kk, jj) => {
          for (let ii = i; ii <= i1; ii++) if (!free(ii, jj, kk)) return false;
          return true;
        };
        while (rowFree(k1 + 1, j)) k1++;
        let j1 = j;
        const slabFree = (jj) => {
          for (let kk = k; kk <= k1; kk++) if (!rowFree(kk, jj)) return false;
          return true;
        };
        while (slabFree(j1 + 1)) j1++;
        for (let jj = j; jj <= j1; jj++) for (let kk = k; kk <= k1; kk++) for (let ii = i; ii <= i1; ii++) used.add(`${ii},${jj},${kk}`);
        const box = [r(i * L - pivot[0]), r(j * L - pivot[1]), r(k * L - pivot[2]), r((i1 + 1) * L - pivot[0]), r((j1 + 1) * L - pivot[1]), r((k1 + 1) * L - pivot[2]), c];
        if (e === '1') box.push(1);
        out.push(box);
      }
    }
    return out;
  }
}

// ---------------------------------------------------------------- the movable parts (METRES; origin = centre of the 8 x 8 footprint on the ground)
const PIVOTS = {
  jib: [0, 11, 0],
  trolley: [5.65, 11, 5.65],
  cable: [5.65, 10.4, 5.65],
  hook: [5.65, 6.4, 5.65],
  crate: [5.7, 5.9, 5.65],
  lamp: [-0.75, 12.75, -0.75],
};

// The jib: written in BLOCKS relative to the swing axis (x east, z south, y up from the turntable top = block y 22).
function makeJib() {
  const r = new Raster();
  const B = (x0, y0, z0, x1, y1, z1, c, e) => r.box(x0 / 2, (y0 + 22) / 2, z0 / 2, x1 / 2, (y1 + 22) / 2, z1 / 2, c, e);
  const P = (x, y, z) => [x / 2, (y + 22) / 2, z / 2];
  const J = (x, y, z, s = 0.75) => B(x - s / 2, y - s / 2, z - s / 2, x + s / 2, y + s / 2, z + s / 2, 'iron'); // iron joint
  // iron joints first (they win where they overlap a chord)
  for (let i = 0; i <= 12; i++) J(i + 1, 2.5, i + 1); // top chord corners
  for (let i = 0; i <= 11; i += 2) {
    J(i + 2, 0.5, i + 1); // lower chord A corners (the brace feet)
    J(i + 1, 0.5, i + 2); // lower chord B corners
  }
  J(0.5, 0.5, 0.5, 1.0);
  // chords
  // each chord piece is 0.8 block square, so a gap of 0.2 shows between steps and the iron joint couples them
  for (let i = 0; i <= 13; i++) B(i + 0.1, 2.2, i + 0.1, i + 0.9, 3, i + 0.9, 'crane_orange'); // top chord (stepped diagonal)
  for (let i = 0; i <= 12; i++) {
    B(i + 1.1, 0, i + 0.1, i + 1.9, 0.8, i + 0.9, 'crane_orange'); // lower chord A (south-west side)
    B(i + 0.1, 0, i + 1.1, i + 0.9, 0.8, i + 1.9, 'crane_orange'); // lower chord B (north-east side)
  }
  B(13, 0, 13, 14, 2, 14, 'crane_orange'); // tip post
  B(0, 0, 0, 1, 2, 1, 'iron'); // root hinge block
  // zig-zag braces (two steps per panel, the two sides in opposite phase)
  const T = (i) => P(i + 0.5, 2.5, i + 0.5);
  const A = (i) => P(i + 1.5, 0.5, i + 0.5);
  const Bn = (i) => P(i + 0.5, 0.5, i + 1.5);
  const brace = (p, q) => r.strut(p, q, 0.15, 'crane_orange');
  for (let k = 0; k <= 5; k++) {
    brace(T(2 * k), A(2 * k + 1));
    brace(A(2 * k + 1), T(2 * k + 2));
  }
  brace(T(12), P(13.5, 0.5, 13.5));
  for (let k = 0; k <= 5; k++) {
    brace(Bn(2 * k), T(2 * k + 1));
    brace(T(2 * k + 1), Bn(2 * k + 2));
  }
  brace(Bn(12), T(13));
  // a few cross ties along the top chord so the boom reads as a box, not a ribbon
  for (let i = 1; i <= 12; i += 3) {
    r.strut(P(i + 1.5, 0.5, i + 0.5), P(i + 0.5, 0.5, i + 1.5), 0.2, 'iron');
  }
  // tip: pennant pole and flag, lantern under the tip
  B(13.45, 3, 13.45, 13.55, 4, 13.55, 'iron');
  B(13.55, 3.4, 13.45, 14, 3.9, 13.55, 'cloth_red');
  B(13.3, -0.6, 13.3, 13.7, 0, 13.7, 'lantern', 1);
  return r.boxes(PIVOTS.jib);
}

function makeTrolley() {
  const r = new Raster();
  const [px, py, pz] = PIVOTS.trolley;
  const B = (x0, y0, z0, x1, y1, z1, c, e) => r.box(px + x0, py + y0, pz + z0, px + x1, py + y1, pz + z1, c, e);
  B(-0.4, -0.1, -0.4, 0.4, 0, 0.4, 'iron'); // carriage plate hugging the underside of the lower chords
  B(-0.1, -0.1, -0.5, 0.1, 0.1, 0.5, 'iron'); // two wheel axles (one each way) poking out
  B(-0.5, -0.1, -0.1, 0.5, 0.1, 0.1, 'iron');
  B(-0.35, -0.5, -0.35, 0.35, -0.1, 0.35, 'container_mustard'); // winch housing
  B(-0.15, -0.6, -0.15, 0.15, -0.5, 0.15, 'iron'); // sheave block the cable leaves from
  B(-0.1, -0.45, 0.35, 0.1, -0.2, 0.4, 'ink'); // vent slit on the south-east face
  B(0.25, -0.55, -0.45, 0.4, -0.4, -0.3, 'lantern', 1); // little work lamp
  return r.boxes(PIVOTS.trolley);
}

function makeCable() {
  return [[-0.05, -4, -0.05, 0.05, 0, 0.05, 'iron']];
}

function makeHook() {
  const r = new Raster();
  const B = (x0, y0, z0, x1, y1, z1, c, e) => r.box(x0, y0, z0, x1, y1, z1, c, e);
  B(-0.1, 0, -0.05, 0.1, 0.1, 0.05, 'iron'); // eye
  B(-0.15, -0.2, -0.1, 0.15, 0, 0.1, 'brass'); // swivel
  B(-0.05, -0.4, -0.05, 0.05, -0.2, 0.05, 'iron'); // shank
  B(-0.1, -0.5, -0.1, 0.25, -0.4, 0.1, 'brass'); // the bend
  B(0.15, -0.4, -0.1, 0.25, -0.3, 0.1, 'brass'); // the tip
  return r.boxes([0, 0, 0]);
}

function makeCrate() {
  const r = new Raster();
  const B = (x0, y0, z0, x1, y1, z1, c, e) => r.box(x0, y0, z0, x1, y1, z1, c, e);
  B(-0.1, -0.1, -0.05, 0.1, 0, 0.05, 'iron'); // shackle under the hook
  // four slings from the shackle to the top corners
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) r.strut([0, -0.1, 0], [0.4 * sx, -0.7, 0.4 * sz], 0.1, 'iron');
  // iron corner posts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(sx > 0 ? 0.4 : -0.5, -1.7, sz > 0 ? 0.4 : -0.5, sx > 0 ? 0.5 : -0.4, -0.8, sz > 0 ? 0.5 : -0.4, 'iron');
  // iron straps: a band round the middle and two on the top and bottom edges
  for (const [y0, y1] of [[-1.3, -1.2]]) {
    B(-0.5, y0, -0.5, 0.5, y1, -0.45, 'iron');
    B(-0.5, y0, 0.45, 0.5, y1, 0.5, 'iron');
    B(-0.5, y0, -0.45, -0.45, y1, 0.45, 'iron');
    B(0.45, y0, -0.45, 0.5, y1, 0.45, 'iron');
  }
  // pale lid
  B(-0.5, -0.8, -0.5, 0.5, -0.7, 0.5, 'cream');
  // pale label plates on the +z and -z faces, and a smaller one on each side face
  B(-0.2, -1.5, 0.45, 0.2, -1.35, 0.5, 'cream');
  B(-0.2, -1.5, -0.5, 0.2, -1.35, -0.45, 'cream');
  B(0.45, -1.5, -0.15, 0.5, -1.35, 0.15, 'cream');
  B(-0.5, -1.5, -0.15, -0.45, -1.35, 0.15, 'cream');
  // teal body fills the rest
  B(-0.5, -1.7, -0.5, 0.5, -0.8, 0.5, 'container_teal');
  return r.boxes([0, 0, 0]);
}

// The red warning lamp: a 0.5 m cube (core 0.4 m) in an iron cage. ON is emissive; OFF is the same lamp dark.
function makeLamp(on) {
  const r = new Raster();
  const B = (x0, y0, z0, x1, y1, z1, c, e) => r.box(x0, y0, z0, x1, y1, z1, c, e);
  B(-0.25, -0.25, -0.25, 0.25, -0.2, 0.25, 'iron'); // base plate
  B(-0.25, 0.2, -0.25, 0.25, 0.25, 0.25, 'iron'); // cap
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(sx > 0 ? 0.2 : -0.25, -0.2, sz > 0 ? 0.2 : -0.25, sx > 0 ? 0.25 : -0.2, 0.2, sz > 0 ? 0.25 : -0.2, 'iron'); // cage posts
  B(-0.2, -0.025, -0.2, 0.2, 0.025, 0.2, 'iron'); // lens band
  B(-0.2, -0.2, -0.2, 0.2, 0.2, 0.2, 'ramp_red', on);
  return r.boxes([0, 0, 0]);
}

export const LAMP_OFF = makeLamp(false); // boxes relative to the lamp pivot, same as CRANE_PARTS.parts.lamp.boxes
export const CRANE_PARTS = {
  height: 13,
  parts: {
    jib: { pivot: PIVOTS.jib, boxes: makeJib() },
    trolley: { pivot: PIVOTS.trolley, boxes: makeTrolley() },
    cable: { pivot: PIVOTS.cable, boxes: makeCable() },
    hook: { pivot: PIVOTS.hook, boxes: makeHook() },
    crate: { pivot: PIVOTS.crate, boxes: makeCrate() },
    lamp: { pivot: PIVOTS.lamp, boxes: makeLamp(true) },
  },
};
export function craneModel() {
  return JSON.parse(JSON.stringify(CRANE_PARTS));
}

// ---------------------------------------------------------------- drawing helpers
// The picture tool sorts boxes by their near corner, so every detail is cut into pieces of at most one block per side.
function splitDetails(rawKit) {
  const kit = Object.create(rawKit);
  kit.detail = (x0, y0, z0, x1, y1, z1, color, opts = {}) => {
    const lo = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)];
    const hi = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
    const n = [0, 1, 2].map((a) => Math.max(1, Math.ceil(hi[a] - lo[a] - 1e-9)));
    for (let i = 0; i < n[0]; i++)
      for (let j = 0; j < n[1]; j++)
        for (let k = 0; k < n[2]; k++) {
          const a = [i, j, k];
          const p = [0, 1, 2].map((q) => lo[q] + ((hi[q] - lo[q]) * a[q]) / n[q]);
          const s = [0, 1, 2].map((q) => lo[q] + ((hi[q] - lo[q]) * (a[q] + 1)) / n[q]);
          rawKit.detail(p[0], p[1], p[2], s[0], s[1], s[2], color, opts);
        }
  };
  return kit;
}

// Draws every movable part in its rest pose (metres -> blocks x 2).
function drawParts(kit, at, model) {
  for (const part of Object.values(model.parts)) {
    const [px, py, pz] = part.pivot;
    for (const [x0, y0, z0, x1, y1, z1, c, e] of part.boxes) {
      kit.detail(at.x + 2 * (px + x0), 2 * (py + y0), at.z + 2 * (pz + z0), at.x + 2 * (px + x1), 2 * (py + y1), at.z + 2 * (pz + z1), c, e ? { emissive: 1 } : {});
    }
  }
}

// ---------------------------------------------------------------- the static tower
export function build(rawKit, at, opts = {}) {
  const kit = splitDetails(rawKit);
  const ax = at.x;
  const az = at.z;
  const F = (x0, y0, z0, x1, y1, z1, c) => kit.fill(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c);
  const S = (x, y, z, c) => kit.set(ax + x, y, az + z, c);
  const D = (x0, y0, z0, x1, y1, z1, c, o) => kit.detail(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c, o);
  const ring = (y, lo, hi, c) => {
    for (let x = lo; x <= hi; x++) for (let z = lo; z <= hi; z++) if (x === lo || x === hi || z === lo || z === hi) S(x, y, z, c);
  };

  // ---- plinth: 8 x 8 x 2 pier stone, teal panels low, hazard ring on top
  F(-4, 0, -4, 3, 1, 3, 'pier_stone');
  for (let x = -4; x <= 3; x++)
    for (let z = -4; z <= 3; z++) if (x === -4 || x === 3 || z === -4 || z === 3) S(x, 1, z, (x + z) & 1 ? 'white' : 'crane_orange');
  for (let t = -2; t <= 1; t++) {
    S(t, 0, 3, 'container_teal');
    S(t, 0, -4, 'container_teal');
    S(3, 0, t, 'container_teal');
    S(-4, 0, t, 'container_teal');
  }

  // ---- legs, tie rings, braces: a broad 8 x 8 base (y 2..5), then a 6 x 6 shaft (y 6..20) under the overhanging deck
  for (const cx of [-4, 3]) for (const cz of [-4, 3]) F(cx, 2, cz, cx, 5, cz, 'crane_orange');
  ring(5, -4, 3, 'crane_orange');
  for (const cx of [-4, 2]) for (const cz of [-4, 2]) F(cx, 5, cz, cx + 1, 5, cz + 1, 'crane_orange'); // gussets under the inset legs
  for (const cx of [-3, 2]) for (const cz of [-3, 2]) F(cx, 6, cz, cx, 20, cz, 'crane_orange');
  for (const y of [9, 13, 17]) ring(y, -3, 2, 'crane_orange');
  for (let t = -2; t <= 1; t++) {
    // teal name band on every side of the base ring
    S(t, 5, 3, 'container_teal');
    S(t, 5, -4, 'container_teal');
    S(3, 5, t, 'container_teal');
    S(-4, 5, t, 'container_teal');
  }
  const braces = (y0, lo, hi, flip) => {
    const n = hi - lo - 1;
    for (let t = lo + 1; t < hi; t++) {
      const r1 = Math.floor(((t - lo - 1) * 3) / n);
      const row = flip ? 2 - r1 : r1;
      S(t, y0 + row, lo, 'metal');
      S(t, y0 + row, hi, 'metal');
      S(lo, y0 + row, t, 'metal');
      S(hi, y0 + row, t, 'metal');
    }
  };
  braces(2, -4, 3, 0);
  [6, 10, 14, 18].forEach((y0, k) => braces(y0, -3, 2, (k + 1) & 1));

  // ---- ladder on the south face, with a landing at y 5
  F(-1, 5, 2, 0, 5, 3, 'wet_plank');
  const ladder = (zf, y0, y1, grabY = y1) => {
    D(0.1, y0, zf, 0.22, grabY, zf + 0.2, 'metal'); // west rail (the east rail stops at the deck so the swinging jib clears it)
    D(0.78, y0, zf, 0.9, y1, zf + 0.2, 'metal');
    for (let y = y0 + 0.5; y < y1 - 0.4; y += 1) D(0.22, y - 0.06, zf + 0.04, 0.78, y + 0.06, zf + 0.16, 'metal');
  };
  ladder(3.78, 2, 6.9);
  kit.clear(ax + 0, 21, az + 2, ax + 0, 21, az + 2);
  ladder(2.78, 6, 22, 23);

  // ---- two lit lanterns on the plinth
  kit.lantern(ax - 0.5, 2.45, az + 3.5);
  kit.lantern(ax + 3.5, 2.45, az - 0.5);

  // ---- turntable platform: iron deck, orange rim, round steel turntable, corner kickers underneath
  F(-4, 21, -4, 3, 21, 3, 'iron');
  ring(21, -4, 3, 'crane_orange');
  kit.cyl(ax, az, 21, 21, 2.6, 'metal');
  for (const [cx, cz, sx, sz] of [[-3, -3, -1, -1], [2, -3, 1, -1], [-3, 2, -1, 1], [2, 2, 1, 1]]) {
    S(cx + sx, 20, cz, 'crane_orange');
    S(cx, 20, cz + sz, 'crane_orange');
    S(cx + sx, 20, cz + sz, 'crane_orange');
  }
  // rails: orange posts, white bars
  const rail = (x0, z0, x1, z1) => {
    const alongX = z0 === z1;
    const a = alongX ? x0 : z0;
    const b = alongX ? x1 : z1;
    for (let v = a; v <= b + 1e-9; v += 1) {
      const px = alongX ? v : x0;
      const pz = alongX ? z0 : v;
      D(px - 0.06, 22, pz - 0.06, px + 0.06, 23, pz + 0.06, 'crane_orange');
    }
    if (alongX) {
      D(x0, 22.85, z0 - 0.05, x1, 22.97, z0 + 0.05, 'white');
      D(x0, 22.4, z0 - 0.04, x1, 22.5, z0 + 0.04, 'white');
    } else {
      D(x0 - 0.05, 22.85, z0, x0 + 0.05, 22.97, z1, 'white');
      D(x0 - 0.04, 22.4, z0, x0 + 0.04, 22.5, z1, 'white');
    }
  };
  rail(-3.9, -3.9, -3.9, 3.9); // west
  rail(-3.9, -3.9, 0, -3.9); // north (the cab fills the rest)
  rail(3.9, -3.9, 3.9, 2); // east (open toward the jib)
  rail(-3.9, 3.9, 0, 3.9); // south (open at the hatch and the jib)

  // bunting pennants hung from the south and west rails (wind-swayed bits; x/z are centres, y is the bottom)
  const flagColours = ['cloth_red', 'container_mustard', 'white', 'cloth_blue'];
  for (let n = 0; n < 7; n++) kit.bit(ax - 3.5 + n * 0.5, 22.45, az + 3.82, 0.3, 0.4, 0.06, flagColours[n & 3], 1);
  for (let n = 0; n < 8; n++) kit.bit(ax - 3.82, 22.45, az - 3.5 + n * 1, 0.06, 0.4, 0.3, flagColours[(n + 1) & 3], 1);

  // ---- cab: 3 x 3 x 3 at x 0..2, z -4..-2, teal with orange corner posts, ONE lit window on the SE corner
  F(0, 22, -4, 2, 23, -2, 'container_teal');
  for (const [x, z] of [[0, -4], [2, -4], [0, -2], [2, -2]]) F(x, 22, z, x, 23, z, 'crane_orange');
  S(1, 23, -2, 'window');
  S(2, 23, -2, 'window');
  F(0, 24, -4, 2, 24, -2, 'crane_orange');
  S(1, 24, -3, 'iron');
  S(2, 22, -3, 'plank_dark'); // door on the east face
  S(2, 23, -3, 'plank_dark');
  D(3.0, 22.5, -3.4, 3.08, 23.1, -3.3, 'brass'); // door handle (on the east face plane)
  for (const y of [22.45, 22.95, 23.45]) {
    D(0.4, y, -4.0, 2.6, y + 0.12, -3.9, 'iron'); // vent slats on the north face
    D(0.0, y, -3.6, 0.1, y + 0.12, -2.4, 'iron'); // and on the west face
  }
  D(-0.25, 25.0, -4.0, 3.25, 25.2, -1.75, 'iron'); // roof cap with an overhang to the south, east and west
  D(0.15, 25.2, -3.85, 0.65, 25.9, -3.35, 'iron'); // stove pipe
  D(0.1, 25.9, -3.9, 0.7, 26.0, -3.3, 'ramp_red');
  D(-0.1, 22.9, -1.0, 2.9, 23.0, -0.9, 'white'); // window sill
  D(1.0, 23.0, -2.05, 3.0, 24.0, -2.0, 'iron'); // window hood frame over the lit glass

  // ---- counter-jib (stepped, 8 blocks long) pointing north-west, with the counterweight stack
  for (const [x, z] of [[-1, -1], [-2, -1], [-2, -2], [-3, -2], [-3, -3], [-4, -3], [-4, -4]]) S(x, 22, z, 'crane_orange');
  S(-1, 23, -1, 'iron');
  S(-1, 24, -1, 'crane_orange');
  S(-2, 24, -2, 'crane_orange');
  F(-4, 22, -4, -3, 22, -3, 'iron');
  F(-4, 23, -4, -3, 23, -3, 'pier_stone');
  F(-4, 24, -4, -3, 24, -3, 'iron');
  // ---- A-frame apex
  for (const [x, z] of [[-1, -3], [-3, -1]]) F(x, 22, z, x, 23, z, 'crane_orange');
  S(-2, 23, -2, 'crane_orange');
  S(-2, 24, -2, 'crane_orange');

  // ---- anchors (absolute block coordinates)
  kit.anchor('swingPivot', ax, 22, az);
  kit.anchor('jibTip', ax + 14, 23.5, az + 14);
  kit.anchor('hookRest', ax + 11.4, 11.8, az + 11.3);
  kit.anchor('lampTop', ax - 1.5, 25.5, az - 1.5);
  kit.anchor('cabWindow', ax + 2.0, 23.5, az - 1.0);
  kit.anchor('ladderBase', ax + 0.5, 2.0, az + 3.9);
  kit.anchor('lantern0', ax - 0.5, 2.45, az + 3.5);
  kit.anchor('lantern1', ax + 3.5, 2.45, az - 0.5);

  if (opts.parts !== false) drawParts(kit, at, CRANE_PARTS);
}
