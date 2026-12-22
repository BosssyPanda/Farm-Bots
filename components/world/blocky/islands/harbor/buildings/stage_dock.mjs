// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/buildings/stage_dock.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// HARBOR WAREHOUSE, island 3: the LOADING DOCK stage (12 x 8 tiles of 1 m). Blue hour, original art, plain colours only.
// build(kit, at, opts) draws the static dock (+ every movable part in its REST POSE unless opts.parts === false).
//   opts.parts === false      static dock only (how the island plan calls it)
//   opts.shuttersOpen         ledger shutters rolled up (only the roller drums stay)
//   opts.demo                 undefined: 3 crates in the well when parts are drawn; true: a 6-high stack; false/0: none
//   opts.zones                picture helper: array of 'deck' 'channel' 'well' 'rail' 'ledger' 'pallet' 'lamps'
// at = { x, z } is the cell the footprint is centred on; everything below is RELATIVE to at unless it says ABSOLUTE.
//
// FOOTPRINT (cells, relative to at): x -12..11 (24), z -8..7 (16), y 0..11 (blocks) + ADT plate and ruler post to y = 12.
//   MEASURED by script (solid blocks, y >= 0): x -12..12, y 0..12, z -8..7. The 25th column x = 12 is the channel's east kerb
//   and the south lamp post on it (the job allows the kerb beyond the footprint). Details reach x 13 (lamp 1 base), z 8.15
//   (brass plate screws on the pallet face, standing on the ring), y 12.0 (ruler post top = ADT plate top = 6 m).
//   Ring (pier_stone, y = -1) is at x -13..12 / z -9 and 8 and x = -13, outside the footprint, as the job allows.
// BLOCK UNITS: 1 block = 0.5 m. y = 0 is the first course above the deck. +z south, +x east.
// CELL TABLE (x cells, z cells, relative to at; island x = x / 2, island z = (z + 10) / 2 in metres):
//   deck wet_plank           x -12..6   z -8..7   (y -1)       west kerb of the channel (stone, y -1..0): x 7, z -8..7
//   channel water            x 8..11    z -8..7   (y -1; bed y -2)   east kerb x 12, z -4..7 (open for z -8..-5)
//   stack well (pit)         x -10..-7  z 0..3    walls x -11 / x -6 (z -1..3), north wall z -1; open to the SOUTH, 6 blocks tall
//   hook rail                x -5..8    z -1.3..-0.7  at y 9.0..9.6; posts at x -5 and x 7, z -3
//   ledger wall              x -3..4    z -8..-7  (10 tall), cheeks x -4 and x 5 (z -8..-5), canopy y 10, shutters z -4.8..-4.5
//   inbound pallet           x -4..7    z 4..7    (base y 0, top at y 1), slots 2 x 4 blocks
//   bossy start (tile 0,0)   x -12..-11 z -8..-7  (centre -11, -7)
// ANCHORS (ABSOLUTE in the picture/world = at + the numbers below; y absolute):
//   stageCentre (0,0,0)  wellFloor (-8,0,2)  wellTop (-8,6,2)  rulerBase (-10.5,0,3.5)  railLeft (-5,9,-1)  railRight (8,9,-1)
//   hook0..5 (-3,-1,1,3,5,7 ; 9 ; -1)  wallFront (1,0,-6)  pegRoot (1,9,-6)  queueEntrance (10,0,-7)  queueExit (10,0,9)
//   slot0..5 (-3,-1,1,3,5,7 ; 1.15 ; 6)  bossyStart (-11,0,-7)  lantern0 (-11.5,6.1,7.5)  lantern1 (12.5,6.1,7.5)
//   (water level = y 0; the queue anchors are at the water surface. In island metres: entrance (5, 1.5), exit (5, 9.5).)
// MOVABLE PARTS: data in METRES, origin = centre of the footprint at deck level (cell edge between at.x-1 and at.x, at.z-1 and at.z).
//   format { height, parts: { name: { pivot: [x,y,z], boxes: [[x0,y0,z0,x1,y1,z1,colour,emissive?]] } } }, boxes relative to the pivot.
//   Edges on a 0.025 m lattice; the peg dowel (0.25 m) is the only thing off the 0.05 m lattice.
//   ruler0..5   pivot (-5.25, i+0.875, 2.0)   mark at (i + 1) m on the west wall's inner face and the post; RULER_LIT(i)
//   hook0..5    pivot on the rail (x = -1.5 + i, 4.5, -0.5)                    iron hook hardware
//   hcrate0..5  pivot at the hook point, as hook i. Ring + chain + 0.7 m crate (hue i of HUES), top 1 m under the rail (3.5 m)
//   rope0..4    pivot at the left end of the link (x = -1.5 + i + 0.075, 3.9, -0.5): sagging rope with knots, between chains i and i+1
//   hole0..7    pivot at the plate centre; brass label plate; hole0..3 top row, hole4..7 bottom row, left to right
//   peg0..6     pivot at the peg root on the wall face (z = -3.0 m); peg0 root, peg1..2 level 2, peg3..6 level 3; PEG_LIT
//   shutterLow  pivot at its top edge (0.5, 2.0, -2.325 m), covers y 0..2 m;  shutterHigh pivot (0.5, 5.0, -2.325), covers 2..5 m
//   adtPlate    pivot (0.5, 5.5, -2.3) brass frame, blank cream face, 1 m wide, stands on the canopy
//   plate0..5   pivot (centre of slot, 0.25 m, 4.0 m) brass plate on the pallet's south face (screws stand 0.075 m south of it)
//   STAGE_CRATE(hue) 1 m cube, one part 'body', pivot at the base centre. HUES = teal, mustard, navy, oxblood, orange, cream.
//   QUEUE_SLOTS / QUEUE_ENTRANCE / QUEUE_EXIT in island metres. RULER_LIT(i), PEG_LIT as boxes relative to the part pivot.
// SIGHT LINES (50 degree camera): the well's south face is open at full height, so the stack's south face is clear at any
//   elevation; the stack stands 1 block behind the opening and 1 block from each side wall. From the south-east (45 degrees) the
//   east wall (top y 6) hides the stack's east face below 6 - 1.414 x tan 50 = 4.3 blocks (2.15 m); south faces stay visible.
//   The wall behind the hook rail: a hanging crate 4.3 blocks in front of the wall hides wall height y 0.5..1.9 (arithmetic:
//   crate 5.6..7.0, ray rises 4.3 x tan 50 = 5.1), i.e. parts of the lower pigeonhole row, only where a crate hangs (gaps of
//   0.6 block between crates remain open). Pegs (y 4.5 and up) and the upper hole row are clear. The pallet plates and
//   the ruler marks on the post face south and are unobstructed.
import { PALETTE } from '../../../grid.mjs';

// ------------------------------------------------------------------ constants and exports
export const HUES = ['container_teal', 'container_mustard', 'container_navy', 'container_oxblood', 'crane_orange', 'cream'];

// Boat slots of the Dock Queue in ISLAND metres (x east, z south). n = 1 is the FRONT of the line = the SOUTH end.
export const QUEUE_SLOTS = [
  { n: 1, x: 5, z: 8.25 },
  { n: 2, x: 5, z: 6.75 },
  { n: 3, x: 5, z: 5.25 },
  { n: 4, x: 5, z: 3.75 },
];
export const QUEUE_ENTRANCE = { x: 5, z: 1.5 }; // island metres, north end of the channel
export const QUEUE_EXIT = { x: 5, z: 9.5 }; // island metres, south end

// ------------------------------------------------------------------ part-data helpers (blocks in, metres out)
const q = (v) => Math.round(v * 20) / 20; // 0.05 block = 0.025 m lattice
const mt = (v) => Math.round(v * 500) / 1000; // blocks -> metres

// pivot [X, Y, Z] and boxes in BLOCKS relative to the stage centre (absolute within the stage) -> a part in METRES
function part(pivot, boxes) {
  const P = pivot.map(q);
  return {
    pivot: P.map(mt),
    boxes: boxes.map(([x0, y0, z0, x1, y1, z1, c, e]) => {
      if (!PALETTE[c]) throw new Error(`unknown colour "${c}"`);
      const a = [x0 - P[0], y0 - P[1], z0 - P[2]].map(q);
      const b = [x1 - P[0], y1 - P[1], z1 - P[2]].map(q);
      const o = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])].map(mt);
      o.push(c);
      if (e) o.push(1);
      return o;
    }),
  };
}

// a shipping crate of side s blocks, base centre (cx, y0, cz): iron corner posts, hue body, one iron rib band.
// Nine non-overlapping columns (4 posts, 4 rim slabs, 1 core); the slabs are cut in three at the rib.
function crateBoxes(cx, y0, cz, s, hue) {
  const h = s / 2;
  const c = 0.2;
  const mid = y0 + s / 2;
  const out = [];
  const post = (x0, x1, z0, z1) => out.push([cx + x0, y0, cz + z0, cx + x1, y0 + s, cz + z1, 'iron']);
  post(-h, -h + c, -h, -h + c);
  post(h - c, h, -h, -h + c);
  post(-h, -h + c, h - c, h);
  post(h - c, h, h - c, h);
  out.push([cx - h + c, y0, cz - h + c, cx + h - c, y0 + s, cz + h - c, hue]);
  const slab = (x0, x1, z0, z1) => {
    out.push([cx + x0, y0, cz + z0, cx + x1, mid - 0.1, cz + z1, hue]);
    out.push([cx + x0, mid - 0.1, cz + z0, cx + x1, mid, cz + z1, 'iron']);
    out.push([cx + x0, mid, cz + z0, cx + x1, y0 + s, cz + z1, hue]);
  };
  slab(-h + c, h - c, -h, -h + c);
  slab(-h + c, h - c, h - c, h);
  slab(-h, -h + c, -h + c, h - c);
  slab(h - c, h, -h + c, h - c);
  return out;
}
const hueName = (hue) => (typeof hue === 'number' ? HUES[hue] : hue);

// A 1 m crate model, one part 'body', pivot at the base centre (metres). Origin of the model = the base centre.
export function STAGE_CRATE(hue) {
  const name = hueName(hue);
  if (!HUES.includes(name)) throw new Error(`unknown crate hue "${hue}"`);
  return { height: 1, parts: { body: part([0, 0, 0], crateBoxes(0, 0, 0, 2, name)) } };
}

// ------------------------------------------------------------------ the movable parts (all coordinates below are blocks, relative to at)
// Height ruler (west wall of the well): mark i sits at (i + 1) m, bar top edge on the line.
const rulerPivot = (i) => [-10.5, 2 * (i + 1) - 0.25, 4];
function rulerBoxes(i, lit) {
  const T = 2 * (i + 1);
  const za0 = i < 3 ? 0.3 : 3.1;
  const za1 = i < 3 ? 3.7 : 3.9;
  if (lit) {
    return [
      [-10, T - 0.5, za0, -9.8, T, za1, 'crane_orange', 1],
      [-10.9, T - 0.5, 4, -10.1, T, 4.2, 'crane_orange', 1],
    ];
  }
  return [
    [-10, T - 0.5, za0, -9.9, T - 0.4, za1, 'white'],
    [-10, T - 0.4, za0, -9.85, T - 0.1, za1, 'iron'],
    [-10, T - 0.1, za0, -9.9, T, za1, 'white'],
    [-10.9, T - 0.5, 4, -10.1, T - 0.4, 4.1, 'white'],
    [-10.9, T - 0.4, 4, -10.1, T - 0.1, 4.15, 'iron'],
    [-10.9, T - 0.1, 4, -10.1, T, 4.1, 'white'],
  ];
}
// the lit state of ruler mark i: boxes relative to the ruler part's pivot, metres (rest colour iron, lit crane_orange emissive)
export function RULER_LIT(i) {
  return part(rulerPivot(i), rulerBoxes(i, true)).boxes;
}

// Hooks and their hanging crates. Hook i is at x = -3 + 2i blocks (-1.5 + i m), on the rail at z = -1, y = 9.
const HOOK_X = [-3, -1, 1, 3, 5, 7];
const RAIL_Y = 9;
const RAIL_Z = -1;
function hookBoxes(x) {
  return [
    [x - 0.3, RAIL_Y - 0.15, RAIL_Z - 0.3, x + 0.3, RAIL_Y, RAIL_Z + 0.3, 'iron'], // eye plate under the rail
    [x - 0.15, RAIL_Y - 0.5, RAIL_Z - 0.15, x + 0.15, RAIL_Y - 0.15, RAIL_Z + 0.15, 'iron'], // stem
    [x - 0.3, RAIL_Y - 0.65, RAIL_Z - 0.15, x + 0.3, RAIL_Y - 0.5, RAIL_Z + 0.15, 'iron'], // hook bowl
    [x + 0.15, RAIL_Y - 0.5, RAIL_Z - 0.15, x + 0.3, RAIL_Y - 0.3, RAIL_Z + 0.15, 'brass'], // hook tip, bright
  ];
}
// the hanging crate: chain ring + chain + a 0.7 m crate whose top is 1 m under the rail (3.5 m above the deck)
function hcrateBoxes(x, hue) {
  return [
    [x - 0.25, RAIL_Y - 1, RAIL_Z - 0.15, x + 0.25, RAIL_Y - 0.7, RAIL_Z + 0.15, 'iron'], // ring that the hook holds
    [x - 0.15, RAIL_Y - 2, RAIL_Z - 0.15, x + 0.15, RAIL_Y - 1, RAIL_Z + 0.15, 'iron'], // chain
    ...crateBoxes(x, RAIL_Y - 2 - 1.4, RAIL_Z, 1.4, hue),
  ];
}
// the rope link between hook i and hook i+1: a short sagging rope with knots at both ends; pivot at the left end
function ropeBoxes(i) {
  const x0 = HOOK_X[i] + 0.15;
  const y = 7.8;
  const z = RAIL_Z;
  const xs = [0.4, 0.8, 1.2, 1.6];
  const out = [[x0, y - 0.2, z - 0.25, x0 + 0.2, y + 0.2, z + 0.25, 'rope']];
  const sag = [0, -0.15, -0.15, 0];
  for (let k = 0; k < 3; k++) out.push([x0 + 0.2 + k * 0.5, y - 0.1 + sag[k + 0], z - 0.1, x0 + 0.2 + (k + 1) * 0.5, y + 0.1 + sag[k + 0], z + 0.1, 'rope']);
  out.push([x0 + 1.7, y - 0.2, z - 0.25, x0 + 1.7 + 0.2, y + 0.2, z + 0.25, 'rope']);
  void xs;
  return out;
}

// Ledger wall: 8 pigeonholes (hole0..3 top row, hole4..7 bottom row, left to right) and 7 pegs (peg0 root, peg1..2, peg3..6 left to right).
const HOLE = [];
for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) HOLE.push({ cx: -2 + 2 * c, y0: r === 0 ? 2 : 0 });
const PEG = [
  [1, 9],
  [-1, 7],
  [3, 7],
  [-2, 5],
  [0, 5],
  [2, 5],
  [4, 5],
];
const WALL_FRONT = -6;
function pegBoxes(px, py) {
  return [
    [px - 0.25, py - 0.25, WALL_FRONT, px + 0.25, py + 0.25, WALL_FRONT + 0.9, 'plank'], // dowel
    [px - 0.3, py - 0.3, WALL_FRONT + 0.9, px + 0.3, py + 0.3, WALL_FRONT + 1, 'iron'], // iron cap
  ];
}
// lit peg: boxes relative to the peg part's pivot, metres (dowel and cap in egg_yolk, emissive)
export const PEG_LIT = part([0, 0, WALL_FRONT], [
  [-0.25, -0.25, WALL_FRONT, 0.25, 0.25, WALL_FRONT + 0.9, 'egg_yolk', 1],
  [-0.3, -0.3, WALL_FRONT + 0.9, 0.3, 0.3, WALL_FRONT + 1, 'egg_yolk', 1],
]).boxes;

// Roller shutters: plane z -4.8..-4.5, between the alcove tracks (x -2.9..4.9); pivot at the top edge.
const SH_Z0 = -4.8;
const SH_Z1 = -4.5;
function shutterParts(low) {
  const top = low ? 4 : 10;
  const hgt = low ? 4 : 6;
  const pivot = [1, top, -4.65];
  const drum = [
    [-2.9, top - 0.5, SH_Z0 - 0.2, 4.9, top, SH_Z1 + 0.2, 'iron'], // roller drum
    [-3.05, top - 0.5, SH_Z0 - 0.2, -2.9, top, SH_Z1 + 0.2, 'metal'], // end caps
    [4.9, top - 0.5, SH_Z0 - 0.2, 5.05, top, SH_Z1 + 0.2, 'metal'],
  ];
  const slats = [];
  const n = (hgt - 0.5) * 2; // 0.5-block modules: 0.4 slat + 0.1 gap
  for (let k = 0; k < n; k++) {
    const t = top - 0.5 - 0.5 * k;
    slats.push([-2.9, t - 0.4, SH_Z0, 4.9, t, SH_Z1, k === n - 1 ? 'crane_orange' : 'container_teal']);
    slats.push([-2.9, t - 0.5, SH_Z0, 4.9, t - 0.4, SH_Z1, 'iron']);
  }
  const grips = [[0.6, top - hgt + 0.15, SH_Z0 - 0.1, 1.4, top - hgt + 0.45, SH_Z0, 'brass']]; // pull plate
  return { all: part(pivot, [...drum, ...slats, ...grips]), drumOnly: part(pivot, drum) };
}

// ADT label plate: brass frame, blank cream face; stands on the ledger canopy, 1 m wide
function adtBoxes() {
  const x0 = 0;
  const x1 = 2;
  const y0 = 11;
  const y1 = 12;
  const z0 = -4.7;
  const z1 = -4.5;
  return [
    [x0, y0, z0, x1, y0 + 0.15, z1, 'brass'],
    [x0, y1 - 0.15, z0, x1, y1, z1, 'brass'],
    [x0, y0 + 0.15, z0, x0 + 0.15, y1 - 0.15, z1, 'brass'],
    [x1 - 0.15, y0 + 0.15, z0, x1, y1 - 0.15, z1, 'brass'],
    [x0 + 0.15, y0 + 0.15, z0 + 0.05, x1 - 0.15, y1 - 0.15, z1 - 0.05, 'cream'],
  ];
}

// Inbound pallet plates: slot i is 2 blocks wide at x -4 + 2i .. -2 + 2i
const slotCx = (i) => -3 + 2 * i;
function plateBoxes(i) {
  const cx = slotCx(i);
  return [
    [cx - 0.6, 0.2, 8, cx + 0.6, 0.8, 8.1, 'brass'],
    [cx - 0.55, 0.25, 8.1, cx - 0.45, 0.35, 8.15, 'iron'], // four screws
    [cx + 0.45, 0.25, 8.1, cx + 0.55, 0.35, 8.15, 'iron'],
    [cx - 0.55, 0.65, 8.1, cx - 0.45, 0.75, 8.15, 'iron'],
    [cx + 0.45, 0.65, 8.1, cx + 0.55, 0.75, 8.15, 'iron'],
  ];
}

function makeParts() {
  const parts = {};
  for (let i = 0; i < 6; i++) parts[`ruler${i}`] = part(rulerPivot(i), rulerBoxes(i, false));
  for (let i = 0; i < 6; i++) parts[`hook${i}`] = part([HOOK_X[i], RAIL_Y, RAIL_Z], hookBoxes(HOOK_X[i]));
  for (let i = 0; i < 5; i++) parts[`rope${i}`] = part([HOOK_X[i] + 0.15, 7.8, RAIL_Z], ropeBoxes(i));
  for (let i = 0; i < 6; i++) parts[`hcrate${i}`] = part([HOOK_X[i], RAIL_Y, RAIL_Z], hcrateBoxes(HOOK_X[i], HUES[i]));
  HOLE.forEach((h, i) => {
    parts[`hole${i}`] = part([h.cx, h.y0 + 0.2, WALL_FRONT], [[h.cx - 0.6, h.y0 + 0.05, WALL_FRONT, h.cx + 0.6, h.y0 + 0.4, WALL_FRONT + 0.1, 'brass']]);
  });
  PEG.forEach(([px, py], i) => {
    parts[`peg${i}`] = part([px, py, WALL_FRONT], pegBoxes(px, py));
  });
  parts.shutterLow = shutterParts(true).all;
  parts.shutterHigh = shutterParts(false).all;
  parts.adtPlate = part([1, 11, -4.6], adtBoxes());
  for (let i = 0; i < 6; i++) parts[`plate${i}`] = part([slotCx(i), 0.5, 8], plateBoxes(i));
  return parts;
}

// Everything the scene animates, in METRES relative to the centre of the stage footprint at deck level (+x east, +z south, +y up).
// Origin = the centre of the 24 x 16 block footprint (cell edge between at.x-1 and at.x, and at.z-1 and at.z).
export const STAGE_PARTS = { height: 6, parts: makeParts() };

// ------------------------------------------------------------------ drawing helpers
const BLOCKS_PER_M = 2;
function wrapKit(raw, at) {
  const ax = at.x;
  const az = at.z;
  const splitDet = (x0, y0, z0, x1, y1, z1, color, opts = {}) => {
    const ex = Math.abs(x1 - x0);
    const ey = Math.abs(y1 - y0);
    const ez = Math.abs(z1 - z0);
    const m = Math.max(ex, ey, ez);
    if (m <= 1.2) return raw.detail(x0, y0, z0, x1, y1, z1, color, opts);
    const lo = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)];
    const hi = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
    const axis = m === ex ? 0 : m === ey ? 1 : 2;
    const n = Math.ceil(m - 1e-9);
    for (let i = 0; i < n; i++) {
      const a = lo.slice();
      const b = hi.slice();
      a[axis] = lo[axis] + (m * i) / n;
      b[axis] = lo[axis] + (m * (i + 1)) / n;
      raw.detail(a[0], a[1], a[2], b[0], b[1], b[2], color, opts);
    }
  };
  return {
    fill: (x0, y0, z0, x1, y1, z1, c) => raw.fill(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c),
    set: (x, y, z, c) => raw.set(ax + x, y, az + z, c),
    det: (x0, y0, z0, x1, y1, z1, c, o) => splitDet(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c, o),
    lantern: (x, y, z) => raw.lantern(ax + x, y, az + z),
    light: (x, y, z, l) => raw.light(ax + x, y, az + z, l),
    anchor: (name, x, y, z) => raw.anchor(name, ax + x, y, az + z),
    count: (n, k) => raw.count(n, k),
  };
}

// Draw parts (metres) at their rest pose, optionally shifted by (ox, oy, oz) metres. Boxes of one part never overlap and parts
// never share volume, so every box is drawn as one detail (no cell map is needed).
function drawParts(K, partsObj, [ox, oy, oz] = [0, 0, 0]) {
  for (const p of Object.values(partsObj)) {
    for (const b of p.boxes) {
      const X = (p.pivot[0] + ox) * BLOCKS_PER_M;
      const Y = (p.pivot[1] + oy) * BLOCKS_PER_M;
      const Z = (p.pivot[2] + oz) * BLOCKS_PER_M;
      K.det(X + b[0] * 2, Y + b[1] * 2, Z + b[2] * 2, X + b[3] * 2, Y + b[4] * 2, Z + b[5] * 2, b[6], b[7] ? { emissive: 1 } : {});
    }
  }
}

// ------------------------------------------------------------------ the static dock
export function build(kit, at, opts = {}) {
  const K = wrapKit(kit, at);
  const drawMovables = opts.parts !== false;
  const zone = (n) => !opts.zones || opts.zones.includes(n); // picture helper: draw only some zones
  const shuttersOpen = opts.shuttersOpen === true;
  const demo = opts.demo === undefined ? (drawMovables ? 3 : 0) : opts.demo === true ? 6 : opts.demo === false ? 0 : Number(opts.demo) || 0;

  // ---------------------------------------------------------------- deck, ring, kerbs
  if (zone('deck')) {
  K.fill(-12, -1, -8, 6, -1, 7, 'wet_plank'); // deck, x -12..6 (cell 7 is the kerb stone)
  // pier-stone ring around the deck (beyond the footprint) at deck level
  K.fill(-13, -1, -9, 7, -1, -9, 'pier_stone');
  K.fill(-13, -1, 8, 7, -1, 8, 'pier_stone');
  K.fill(-13, -1, -8, -13, -1, 7, 'pier_stone');
  // wet darker patches
  for (const p of [[-9, -6, -8, -5], [3, -3, 3, -2], [-1, 2, 0, 2], [1, 0, 1, 0], [-6, 5, -6, 5], [-3, -4, -3, -4], [5, 1, 6, 1]]) K.fill(p[0], -1, p[1], p[2], -1, p[3], 'plank_dark');
  // plank seams and butt joints, with nails
  const skip = (x, z) => (x >= -11 && x <= -6 && z >= -1 && z <= 3) || (x >= -4 && z >= 4) || (x >= -4 && x <= 5 && z <= -4);
  for (let z = -7; z <= 7; z++) {
    for (let x = -12; x < 7; x++) {
      if (skip(x, z) || skip(x, z - 1)) continue;
      K.det(x, 0, z - 0.04, x + 1, 0.03, z + 0.04, 'plank_dark');
    }
  }
  for (let z = -8; z <= 7; z++) {
    for (let k = 0; k < 5; k++) {
      const jx = -12 + ((z * 7 + 12) % 5) + 5 * k;
      if (jx < -11.6 || jx >= 7 || skip(jx, z)) continue;
      K.det(jx - 0.04, 0, z + 0.06, jx + 0.04, 0.03, z + 0.94, 'plank_dark');
      K.det(jx - 0.3, 0, z + 0.44, jx - 0.18, 0.05, z + 0.56, 'iron');
      K.det(jx + 0.18, 0, z + 0.44, jx + 0.3, 0.05, z + 0.56, 'iron');
    }
  }
  // west and south kerb course (y 0) with 4-block walking-lane gaps, and rounded corner posts
  for (const z of [-8, -7, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7]) K.set(-12, 0, z, 'pier_stone'); // west edge: gap z -6..-3
  for (const x of [-12, -11, -6, -5]) K.set(x, 0, 7, 'pier_stone'); // south edge: gap x -10..-7 (the well lane); the pallet is the kerb from x -4
  for (const [x, z] of [[-12, -7], [-12, -2], [-12, 7], [-11, 7], [-6, 7]]) {
    K.set(x, 1, z, 'pier_stone');
    K.det(x + 0.1, 2, z + 0.1, x + 0.9, 2.2, z + 0.9, 'fog'); // rounded cap
  }
  // east edge of the deck = west kerb of the channel (cell 7, y -1..0)
  K.fill(7, -1, -8, 7, 0, 7, 'pier_stone');

  }
  // ---------------------------------------------------------------- channel (x 8..11, z -8..7), open south and north
  if (zone('channel')) {
  K.fill(8, -2, -8, 11, -2, 7, 'pier_stone'); // bed
  K.fill(8, -1, -8, 11, -1, 7, 'water');
  K.fill(12, -2, -4, 12, 0, 7, 'pier_stone'); // east kerb, beyond the footprint; open for z -8..-5 (the link to the basin)
  K.fill(12, -1, -9, 12, -1, -9, 'pier_stone');
  K.fill(12, -1, 8, 12, -1, 8, 'pier_stone');
  K.fill(12, -2, -8, 12, -2, -5, 'pier_stone'); // the open stretch keeps its bed
  // mooring bollards on the west kerb (every 3 blocks), iron with a rope turn
  for (const z of [-7.5, -4.5, -1.5, 1.5]) {
    K.det(7.2, 1, z - 0.25, 7.8, 1.5, z + 0.25, 'iron');
    K.det(7.1, 1.5, z - 0.35, 7.9, 1.9, z + 0.35, 'iron');
    K.det(7.05, 1.55, z - 0.3, 7.95, 1.7, z + 0.3, 'rope');
  }
  // four cleat marks on the east kerb at the boat slots (island z 3.75, 5.25, 6.75, 8.25 -> block z -2.5, 0.5, 3.5, 6.5)
  for (const z of [-2.5, 0.5, 3.5, 6.5]) {
    K.det(12.25, 1, z - 0.5, 12.75, 1.15, z + 0.5, 'iron');
    K.det(12.4, 1.15, z - 0.35, 12.6, 1.4, z + 0.35, 'brass');
  }
  // ripples on the water, and a tide staff (white board, iron ticks) on the east kerb face
  for (const [x, z, l] of [[8.8, -6.5, 0.8], [10.5, -5.2, 1], [9.2, -3.4, 0.7], [11, -1.6, 0.8], [8.9, 0.4, 1], [10.3, 2.6, 0.7], [9, 4.3, 0.9], [10.8, 5.4, 0.8], [8.7, 6.7, 0.7], [10, -7.6, 0.6]]) K.det(x, 0, z, x + l, 0.02, z + 0.1, 'fog');
  K.det(11.8, -1.9, -4.2, 12, 0.9, -3.8, 'white');
  for (let y = -1.6; y < 0.9; y += 0.5) K.det(11.75, y, -4.25, 12, y + 0.1, -3.75, 'iron');
  // rope ladder on the east kerb face, down into the water
  for (const z of [1.7, 2.3]) K.det(11.88, -1.9, z - 0.05, 12, 1, z + 0.05, 'rope');
  for (let y = 0.5; y > -1.9; y -= 0.6) K.det(11.78, y - 0.06, 1.7, 12, y + 0.06, 2.3, 'plank_dark');
  K.det(12.1, 1, 1.6, 12.4, 1.2, 1.8, 'iron');
  K.det(12.1, 1, 2.2, 12.4, 1.2, 2.4, 'iron');

  }
  // ---------------------------------------------------------------- 1. STACK WELL (pit x -10..-7, z 0..3; walls on W, N, E)
  if (zone('well')) {
  K.fill(-11, 0, -1, -11, 4, 3, 'pier_stone');
  K.fill(-6, 0, -1, -6, 4, 3, 'pier_stone');
  K.fill(-11, 0, -1, -6, 4, -1, 'pier_stone');
  K.fill(-11, 5, -1, -6, 5, 3, 'timber'); // cap (the middle is cut out again)
  K.fill(-10, 5, 0, -7, 5, 3, 'air');
  K.fill(-11, 6, 3, -11, 11, 3, 'plank'); // the ruler post, up to 6 m
  for (let y = 0; y <= 4; y++) K.set(-6, y, 3, y % 2 === 0 ? 'crane_orange' : 'iron'); // hazard stripes on the east wall's open edge
  for (let x = -10; x <= -7; x++) K.set(x, -1, 3, (x + 10) % 2 === 0 ? 'crane_orange' : 'iron'); // hazard strip on the floor edge
  // white corner marks where the stack stands
  for (const [cx, cz, sx, sz] of [[-9, 1, 1, 1], [-7, 1, -1, 1], [-9, 3, 1, -1], [-7, 3, -1, -1]]) {
    K.det(Math.min(cx, cx + sx * 0.5), 0, cz - 0.05, Math.max(cx, cx + sx * 0.5), 0.03, cz + 0.05, 'white');
    K.det(cx - 0.05, 0, Math.min(cz, cz + sz * 0.5), cx + 0.05, 0.03, Math.max(cz, cz + sz * 0.5), 'white');
  }
  // relief on the well: timber straps with iron bolts on the north face, a rope coil, a ladder on the east face, a cap lantern
  for (const x of [-10.2, -7.2]) {
    K.det(x, 0.2, -1.12, x + 0.4, 4.8, -1, 'plank_dark');
    for (const y of [0.8, 2.6, 4.4]) K.det(x + 0.1, y, -1.17, x + 0.3, y + 0.2, -1.12, 'iron');
  }
  K.det(-9, 3.0, -1.18, -8, 3.1, -1.0, 'rope');
  K.det(-9, 2.2, -1.18, -8, 2.3, -1.0, 'rope');
  K.det(-9, 2.2, -1.18, -8.9, 3.1, -1.0, 'rope');
  K.det(-8.1, 2.2, -1.18, -8, 3.1, -1.0, 'rope');
  K.det(-8.55, 3.1, -1.14, -8.45, 3.7, -1.0, 'iron');
  for (const z of [2.2, 3.4]) K.det(-5, 0.5, z, -4.85, 5.9, z + 0.25, 'plank'); // ladder rails (east face)
  for (let y = 1.0; y < 5.8; y += 1) K.det(-5, y, 2.2, -4.88, y + 0.15, 3.65, 'iron');
  K.det(-6.9, 0, 3.9, -6.1, 0.02, 4.0, 'iron');
  K.lantern(-5.5, 6.55, 3.5);
  K.det(-5.6, 6, 3.4, -5.4, 6.1, 3.6, 'iron');

  }
  // ---------------------------------------------------------------- 2. HOOK RAIL (rail y 9, z -1; hooks at x -3..7)
  if (zone('rail')) {
  K.set(-5, 0, -3, 'pier_stone');
  K.fill(-5, 1, -3, -5, 8, -3, 'timber');
  K.fill(7, 1, -3, 7, 8, -3, 'timber');
  K.det(-5, 9, -3, -4, 9.6, -0.5, 'timber');
  K.det(7, 9, -3, 8, 9.6, -0.5, 'timber');
  K.det(-4, 9, RAIL_Z - 0.3, 7, 9.6, RAIL_Z + 0.3, 'timber');
  K.det(-5, 9.6, RAIL_Z - 0.1, 8, 9.75, RAIL_Z + 0.1, 'iron');
  for (const px of [-5, 7]) {
    for (const y of [2, 6]) K.det(px - 0.05, y, -3.05, px + 1.05, y + 0.3, -1.95, 'iron');
    K.det(px - 0.05, 8.3, -3.05, px + 1.05, 8.9, -2.9, 'iron'); // gusset plate
  }
  for (const px of [-4.5, 7.5]) {
    K.det(px - 0.1, 8.55, -4, px + 0.1, 8.65, -3, 'iron'); // lantern bracket on the north side of each post
    K.det(px - 0.03, 8.1, -4.05, px + 0.03, 8.55, -3.95, 'iron');
    K.lantern(px, 7.65, -4);
  }
  for (const x of HOOK_X) {
    K.det(x - 0.35, 9, RAIL_Z + 0.3, x + 0.35, 9.55, RAIL_Z + 0.4, 'iron'); // hanger plates, front
    K.det(x - 0.35, 9, RAIL_Z - 0.4, x + 0.35, 9.55, RAIL_Z - 0.3, 'iron'); // and back
  }

  }
  // ---------------------------------------------------------------- 3. LEDGER WALL (x -3..4 cells, z -8..-7), alcove with cheeks x -4 and 5
  if (zone('ledger')) {
  K.fill(-3, 0, -8, 4, 9, -8, 'pier_stone'); // back layer
  K.fill(-3, 0, -7, 4, 3, -7, 'pier_stone'); // cabinet layer (carved below)
  K.fill(-3, 4, -7, 4, 9, -7, 'plaster_blue'); // the tree board
  K.fill(-4, 0, -8, -4, 9, -5, 'pier_stone'); // masonry cheeks
  K.fill(5, 0, -8, 5, 9, -5, 'pier_stone');
  K.fill(-4, 10, -8, 5, 10, -5, 'roof_slate'); // canopy
  K.fill(-4, 10, -5, 5, 10, -5, 'roof_slate_cap');
  for (const x of [-4, 5]) for (const y of [4, 9]) K.fill(x, y, -8, x, y, -5, 'timber'); // cheek string course and head rail
  for (const [x0, x1] of [[-4.1, -4], [5, 5.1]]) {
    for (const z of [-7.6, -5.8]) K.det(x0, 0.2, z, x1, 8.8, z + 0.4, 'plank_dark'); // timber battens on the cheek outer faces
    for (const y of [1.5, 6.5]) K.det(x0, y, -7.9, x1, y + 0.25, -4.1, 'plank_dark'); // and two cross ties
  }
  for (const x of [-3.8, 4.2]) K.det(x, 0.2, -4.05, x + 0.6, 9.8, -4, 'plank_dark'); // front edge strips
  // hoist beam over the front of the canopy, with a pulley and a hook
  K.det(0.2, 10.2, -4, 1.8, 10.7, -2.4, 'timber');
  K.det(0.2, 10.7, -4, 0.5, 11.0, -2.4, 'timber');
  K.det(0.7, 9.5, -2.7, 1.3, 10.2, -2.5, 'iron');
  K.det(1.0, 8.8, -2.65, 1.1, 9.5, -2.55, 'rope');
  K.det(0.85, 8.5, -2.7, 1.25, 8.8, -2.5, 'iron');
  // pigeonholes
  HOLE.forEach((h) => {
    const x0 = h.cx - 1;
    const y0 = h.y0;
    K.fill(x0, y0, -7, x0 + 1, y0 + 1, -7, 'air');
    K.det(x0 + 0.25, y0 + 0.25, -7, x0 + 1.75, y0 + 1.75, -6.9, 'timber'); // dark back
    K.det(x0, y0, -7, x0 + 0.25, y0 + 2, -6, 'plank');
    K.det(x0 + 1.75, y0, -7, x0 + 2, y0 + 2, -6, 'plank');
    K.det(x0 + 0.25, y0 + 1.75, -7, x0 + 1.75, y0 + 2, -6, 'plank');
    K.det(x0 + 0.25, y0, -7, x0 + 1.75, y0 + 0.25, -6, 'plank');
    K.det(x0, y0, -6.05, x0 + 2, y0 + 0.08, -6, 'plank_dark'); // shadow line under each frame
  });
  K.det(-3.1, 3.95, -6.3, 5.1, 4.4, -6, 'timber'); // string course
  K.det(-3.1, 0, -6.1, 5.1, 0.25, -6, 'iron'); // kick plate
  // tree board: border, studs, iron connector lines (org-chart elbows)
  K.det(-3, 4.4, -6, -2.8, 10, -5.9, 'plank_dark');
  K.det(4.8, 4.4, -6, 5, 10, -5.9, 'plank_dark');
  K.det(-3, 9.8, -6, 5, 10, -5.9, 'plank_dark');
  for (const [sx, sy] of [[-2.9, 4.5], [4.7, 4.5], [-2.9, 9.5], [4.7, 9.5]]) K.det(sx, sy, -5.95, sx + 0.2, sy + 0.2, -5.85, 'brass');
  const wire = (x0, y0, x1, y1) => K.det(x0, y0, -6, x1, y1, -5.92, 'iron');
  wire(0.9, 8.0, 1.1, 8.75);
  wire(-1, 7.9, 3, 8.1);
  wire(-1.1, 7.25, -0.9, 8.0);
  wire(2.9, 7.25, 3.1, 8.0);
  wire(-1.1, 6.0 - 0.1, -0.9, 6.75);
  wire(-2, 5.9, 0, 6.1);
  wire(-2.1, 5.25, -1.9, 6.0);
  wire(-0.1, 5.25, 0.1, 6.0);
  wire(2.9, 6.0 - 0.1, 3.1, 6.75);
  wire(2, 5.9, 4, 6.1);
  wire(1.9, 5.25, 2.1, 6.0);
  wire(3.9, 5.25, 4.1, 6.0);
  // static alcove tracks (iron) on the cheeks' inner faces
  K.det(-3, 0, -4.95, -2.9, 10, -4.4, 'iron');
  K.det(4.9, 0, -4.95, 5, 10, -4.4, 'iron');
  for (const x of [-2, -1, 3, 4]) K.set(x, 10, -7, 'window'); // skylights
  for (const x of [-3, -1, 1, 3, 5]) K.det(x - 0.05, 11, -8, x + 0.05, 11.12, -5, 'roof_slate_cap'); // standing seams
  // canopy relief: ridge vent, drip lip, hanging lanterns on the cheeks' outer faces
  K.det(-4.1, 10.9, -8, 5.1, 11, -7.9, 'roof_slate_cap');
  K.det(-3.6, 11, -7.2, -2.6, 11.4, -6.4, 'iron'); // roof vent
  K.det(-3.5, 11.4, -7.1, -2.7, 11.5, -6.5, 'roof_slate_cap');
  K.det(3.6, 11, -7.2, 4.6, 11.4, -6.4, 'iron');
  K.det(3.7, 11.4, -7.1, 4.5, 11.5, -6.5, 'roof_slate_cap');
  K.det(-4.1, 10.05, -4.2, 5.1, 10.2, -4.0, 'iron'); // gutter
  K.det(-4.9, 8.65, -5.6, -4, 8.75, -5.4, 'iron'); // lantern brackets
  K.det(5, 8.65, -5.6, 5.9, 8.75, -5.4, 'iron');
  K.lantern(-4.5, 8.0, -5.5);
  K.lantern(5.5, 8.0, -5.5);
  K.det(-4.05, 3, -5.9, -4.0, 3.3, -4.1, 'iron'); // straps on cheek outer faces
  K.det(-4.05, 6, -5.9, -4.0, 6.3, -4.1, 'iron');
  // the north face (faces the island): hatch door, three lit windows, pilasters, bands, downpipe
  K.fill(0, 0, -8, 1, 3, -8, 'air'); // door recess
  K.det(0, 0, -7.25, 2, 4, -7.15, 'door');
  K.det(-0.1, 0, -8, 0.1, 4, -7.2, 'plank_dark');
  K.det(1.9, 0, -8, 2.1, 4, -7.2, 'plank_dark');
  K.det(-0.1, 3.8, -8, 2.1, 4.1, -7.2, 'plank_dark');
  K.det(0.1, 1.4, -7.3, 0.3, 1.6, -7.2, 'brass');
  K.det(0.1, 0.5, -7.3, 1.9, 0.65, -7.25, 'iron'); // hinge straps
  K.det(0.1, 2.9, -7.3, 1.9, 3.05, -7.25, 'iron');
  K.fill(0, 5, -8, 1, 6, -8, 'window'); // lit transom
  K.det(-0.1, 4.9, -8.0, 2.1, 5, -7.9, 'plank_dark');
  K.det(-0.1, 6, -8.0, 2.1, 6.1, -7.9, 'plank_dark');
  K.fill(-2, 5, -8, -2, 6, -8, 'window');
  K.fill(3, 5, -8, 3, 6, -8, 'window');
  for (const x of [-2, 3]) {
    K.det(x - 0.1, 4.9, -8, x + 1.1, 5, -7.9, 'plank_dark');
    K.det(x - 0.1, 6, -8, x + 1.1, 6.1, -7.9, 'plank_dark');
  }
  K.fill(-3, 0, -8, -3, 9, -8, 'plank_dark'); // pilasters
  K.fill(4, 0, -8, 4, 9, -8, 'plank_dark');
  K.fill(-4, 4, -8, 5, 4, -8, 'timber'); // string course on the north face
  K.fill(-4, 8, -8, 5, 8, -8, 'timber');
  K.fill(-2, 1, -8, -2, 2, -8, 'air'); // two cargo-tag niches
  K.fill(3, 1, -8, 3, 2, -8, 'air');
  K.det(-2, 1, -7.1, -1, 3, -7, 'timber');
  K.det(3, 1, -7.1, 4, 3, -7, 'timber');
  K.det(-1.9, 1.3, -7.15, -1.1, 1.9, -7.1, 'brass');
  K.det(3.1, 1.3, -7.15, 3.9, 1.9, -7.1, 'brass');
  K.det(4.5, 0.2, -8, 4.9, 9.8, -7.8, 'iron'); // downpipe on the east cheek
  K.det(-4.9, 9.9, -8, 5.9, 10.2, -7.8, 'iron');
  // east cheek ladder? no: a crane_orange pennant on the canopy corner
  K.det(5.4, 10.1, -7.8, 5.5, 12, -7.7, 'iron');
  K.det(5.5, 11.1, -7.8, 6.3, 11.8, -7.74, 'crane_orange');
  // blue-hour glow behind the board
  K.light(1, 8, -4.5, 9);

  }
  // ---------------------------------------------------------------- 5. INBOUND PALLET (x -4..7, z 4..7), six slots of 2 x 4 blocks
  if (zone('pallet')) {
  K.fill(-4, 0, 4, 7, 0, 7, 'pier_stone');
  for (let i = 0; i < 6; i++) {
    const x0 = -4 + 2 * i;
    K.det(x0 + 0.15, 1, 4.15, x0 + 1.85, 1.15, 7.85, 'wet_plank');
    for (const z of [4.55, 5.55, 6.55]) K.det(x0 + 0.15, 1.15, z, x0 + 1.85, 1.2, z + 0.04, 'plank_dark');
  }
  for (let i = 1; i < 6; i++) K.det(-4 + 2 * i - 0.05, 1, 4.15, -4 + 2 * i + 0.05, 1.12, 7.85, 'iron');
  K.det(-4, 0.9, 7.95, 8, 1.05, 8, 'fog'); // pale edge line on the pallet front

  }
  // ---------------------------------------------------------------- lamp posts on the south corners (3.5 m = 7 blocks)
  if (zone('lamps')) {
  const lamp = (cx, base, cz, pennant, d) => {
    K.det(cx - 0.35, base, cz - 0.35, cx + 0.35, base + 0.3, cz + 0.35, 'iron');
    K.det(cx - 0.2, base + 0.3, cz - 0.2, cx + 0.2, 5.65, cz + 0.2, 'iron');
    K.det(cx - 0.3, 3.2, cz - 0.3, cx + 0.3, 3.4, cz + 0.3, 'iron');
    K.det(cx - 0.3, 5.3, cz - 0.3, cx + 0.3, 5.5, cz + 0.3, 'iron');
    K.det(Math.min(cx, cx + d * 0.9), 4.6, cz - 0.04, Math.max(cx, cx + d * 0.9), 4.7, cz + 0.04, 'iron'); // pennant arm
    K.det(Math.min(cx + d * 0.2, cx + d * 0.9), 3.9, cz - 0.03, Math.max(cx + d * 0.2, cx + d * 0.9), 4.6, cz + 0.03, pennant);
    K.lantern(cx, 6.1, cz);
    K.det(cx - 0.1, 6.75, cz - 0.1, cx + 0.1, 7, cz + 0.1, 'iron');
  };
  lamp(-11.5, 2.2, 7.5, 'crane_orange', 1);
  lamp(12.5, 1, 7.5, 'container_teal', -1);

  }
  // ---------------------------------------------------------------- anchors (absolute = at + relative)
  K.anchor('stageCentre', 0, 0, 0);
  K.anchor('wellFloor', -8, 0, 2);
  K.anchor('wellTop', -8, 6, 2);
  K.anchor('rulerBase', -10.5, 0, 3.5);
  K.anchor('railLeft', -5, RAIL_Y, RAIL_Z);
  K.anchor('railRight', 8, RAIL_Y, RAIL_Z);
  HOOK_X.forEach((x, i) => K.anchor(`hook${i}`, x, RAIL_Y, RAIL_Z));
  K.anchor('wallFront', 1, 0, WALL_FRONT);
  K.anchor('pegRoot', 1, 9, WALL_FRONT);
  K.anchor('queueEntrance', 10, 0, -7);
  K.anchor('queueExit', 10, 0, 9);
  for (let i = 0; i < 6; i++) K.anchor(`slot${i}`, slotCx(i), 1.15, 6);
  K.anchor('bossyStart', -11, 0, -7);
  K.anchor('lantern0', -11.5, 6.1, 7.5);
  K.anchor('lantern1', 12.5, 6.1, 7.5);
  kit.count('stage_dock');

  // ---------------------------------------------------------------- movable parts in their rest pose (+ optional demo stack)
  if (drawMovables) {
    const rest = { ...STAGE_PARTS.parts };
    if (shuttersOpen) {
      rest.shutterLow = shutterParts(true).drumOnly;
      rest.shutterHigh = shutterParts(false).drumOnly;
    }
    const keep = { well: /^ruler/, rail: /^(hook|rope|hcrate)/, ledger: /^(hole|peg|shutter|adt)/, pallet: /^plate/ };
    for (const k of Object.keys(rest)) if (!Object.entries(keep).some(([z, re]) => re.test(k) && zone(z))) delete rest[k];
    drawParts(K, rest);
    if (zone('well')) for (let k = 0; k < demo; k++) drawParts(K, STAGE_CRATE(HUES[k]).parts, [-4, k, 1]);
  }
}
