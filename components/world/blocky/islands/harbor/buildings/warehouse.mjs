// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/buildings/warehouse.js). Changes: D0. D19 (unused names removed for lint, no change in behaviour). To re-sync: copy the file again and re-apply the named changes.
// The Long Warehouse of Harbor Warehouse (island 3). Blue-hour quay shed: pier-stone base, blue plaster upper walls with
// timber framing, a 45-degree slate roof, three roller doors on the south loading side, a raised plank loading dock in front,
// and a hayloft hoist beam out of the east gable.
// One block = 0.5 m. +z is SOUTH (toward the camera, the loading side), +x is EAST, y = 0 is the first course above the ground.
//
// FOOTPRINT (measured by script, everything solid, details and movable rest poses included): 28 blocks (x) by 14 (z), 14 high (y 0..13).
//   Local grid used inside this file: i = 0..27 along x (west to east), j = 0..13 along z (north to south), x = at.x - 14 + i, z = at.z - 7 + j.
//   Body i 0..23, roof / eaves j 0..11, walls j 1..10, loading dock i 0..27 j 11..13 (28 x 3, top at y 1), hoist beam i 24..27.
//   The west face (i 0) and the north eave (j 0) are the edge of the footprint, so nothing protrudes there: west windows are recessed.
// ANCHORS (set with kit.anchor in ABSOLUTE blocks; listed here RELATIVE to at; y is absolute):
//   door0 (-9, 1, 5)    door1 (-2, 1, 5)    door2 (5, 1, 5)    deck point 1 block in front of each roller door (z = at.z + 5)
//   hoist (13.5, 10.5, -1)   the pulley centre under the east beam; 5+ blocks of clear air below it, 3+ to either side
//   ridgeTop (-2, 14, -1)    gullPerch0 (-8.5, 14, -1)    gullPerch1 (4.5, 14, -1)    flat ridge-cap tops
//   lantern0 (-5.5, 5, 4.55)  lantern1 (1.5, 5, 4.55)  lantern2 (9.5, 5, 4.55)   the three south wall lanterns (centres)
//   dockEdge (0, 1, 7)       centre of the south edge of the platform (top of the deck)
// DOORS: door0 container_teal i 2..7, door1 container_mustard i 9..14 (half open: slats only at y 5..7, lit pocket below),
//   door2 crane_orange i 16..21; each 6 wide, 7 high (y 1..7), set one block back from the wall face.
// MOVABLE PARTS (plain data, METRES, NOT drawn into blocks by the island plan, build(kit, at, { parts: false })):
//   HOIST_PARTS  origin = the anchor 'hoist' (pulley centre, +z = south): wheel (pivot at the wheel centre, turns about z),
//                hook (pivot at the wheel centre; rope, shackle and hook hang 1.25 m below, swing about z or x)
//   VANE_PARTS   origin = the vane pivot on top of the south gable's mast, at (-2, 13.4, 3.5) relative to at in blocks:
//                vane (pivot at the origin, turns about y; points +z at rest)
//   hoistModel() / vaneModel() return fresh copies; HOIST_AT and VANE_AT give the model origin in metres relative to at.
//   Rest poses are drawn when opts.parts !== false (the picture tool).
// EAST GABLE: loft hatch (2 x 3, dark planks, brass pulls) under the beam, blue-shuttered window, wall lantern (not anchored), down-pipes.
// SIGHT LINES (game camera 50 degrees down): the door slats sit 2 blocks behind the eave lip, so slat area above y 5.6 is hidden (8 - 2 x 1.19);
//   number boards therefore hang from the eave, and the chain, bottom bar and the lit pocket (opening y 1..4) all sit below 5.6.
//   The pocket floor is seen 3.4 blocks in (4 / tan 50); crates and hay stand on it, the back wall (glowing) only shows from the preview camera.
// Roof relief: ridge cap, lighter drip course, south hoist gable (face with loft hatch and two lit windows, brass-topped vane),
//   2 metal roof vents, 4 lit skylights, a stovepipe on the north slope, eave rafter tails and gutters, verge boards on the gables.

import { PALETTE } from '../../../grid.mjs';

// Details longer than 1.2 blocks are cut into one-block pieces so the picture tool does not paint them under blocks.
function splitDetails(rawKit) {
  const kit = Object.create(rawKit);
  kit.detail = (x0, y0, z0, x1, y1, z1, color, opts = {}) => {
    const ex = Math.abs(x1 - x0);
    const ey = Math.abs(y1 - y0);
    const ez = Math.abs(z1 - z0);
    const m = Math.max(ex, ey, ez);
    if (m <= 1.2) return rawKit.detail(x0, y0, z0, x1, y1, z1, color, opts);
    const lo = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)];
    const hi = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
    const axis = m === ex ? 0 : m === ey ? 1 : 2;
    const n = Math.ceil(m - 1e-9);
    for (let i = 0; i < n; i++) {
      const a = lo.slice();
      const b = hi.slice();
      a[axis] = lo[axis] + (m * i) / n;
      b[axis] = lo[axis] + (m * (i + 1)) / n;
      rawKit.detail(a[0], a[1], a[2], b[0], b[1], b[2], color, opts);
    }
  };
  return kit;
}

// ================================================================= movable parts (metres, relative to each part's pivot)
// Pulley and hook under the east beam. Origin = pulley centre. +z south.
const hoistWheel = () => [
  [-0.15, -0.075, -0.05, 0.15, 0.075, 0.05, 'iron'],
  [-0.075, 0.075, -0.05, 0.075, 0.15, 0.05, 'iron'],
  [-0.075, -0.15, -0.05, 0.075, -0.075, 0.05, 'iron'],
  [-0.05, -0.05, 0.05, 0.05, 0.05, 0.075, 'brass'],
  [-0.05, -0.05, -0.075, 0.05, 0.05, -0.05, 'brass'],
];
const hoistHook = () => [
  [-0.025, -0.9, -0.025, 0.025, -0.15, 0.025, 'rope'], // rope
  [-0.075, -1.0, -0.05, 0.075, -0.9, 0.05, 'brass'], // shackle
  [-0.05, -1.2, -0.05, 0.05, -1.0, 0.05, 'iron'], // shank
  [-0.05, -1.25, -0.05, 0.15, -1.2, 0.05, 'iron'], // bend
  [0.1, -1.2, -0.05, 0.15, -1.1, 0.05, 'iron'], // tip
];
export const HOIST_PARTS = {
  height: 1.25,
  parts: {
    wheel: { pivot: [0, 0, 0], boxes: hoistWheel() },
    hook: { pivot: [0, 0, 0], boxes: hoistHook() },
  },
};
export const hoistModel = () => ({ height: 1.25, parts: { wheel: { pivot: [0, 0, 0], boxes: hoistWheel() }, hook: { pivot: [0, 0, 0], boxes: hoistHook() } } });

// Weather vane on the south gable. Origin = the pivot at the top of the mast. +z south (the arrow points south at rest).
const vaneBoxes = () => [
  [-0.025, -0.025, -0.2, 0.025, 0.025, 0.2, 'brass'], // arrow shaft
  [-0.05, -0.075, 0.2, 0.05, 0.075, 0.275, 'brass'], // head
  [-0.025, -0.1, -0.3, 0.025, 0.15, -0.2, 'ramp_red'], // tail fin
];
export const VANE_PARTS = { height: 0.15, parts: { vane: { pivot: [0, 0, 0], boxes: vaneBoxes() } } };
export const vaneModel = () => ({ height: 0.15, parts: { vane: { pivot: [0, 0, 0], boxes: vaneBoxes() } } });

// Model origins in METRES relative to `at` (x east, y up, z south), so the island plan can place the models.
export const HOIST_AT = [6.75, 5.25, -0.5];
export const VANE_AT = [-1, 6.7, 1.75];

// Draw movable models in their rest pose (the technique of market/creatures.js): a 0.025 m cell map, only cells with an open face.
function drawModels(kit, at, items) {
  const ax = Math.round(at.x);
  const az = Math.round(at.z);
  const CELL = 0.025;
  const cells = new Map();
  const key = (i, j, k) => `${i},${j},${k}`;
  const snap = (v) => Math.round(v / CELL + 1e-6);
  for (const it of items) {
    for (const part of Object.values(it.model.parts)) {
      const [px, py, pz] = part.pivot;
      for (const [x0, y0, z0, x1, y1, z1, colour] of part.boxes) {
        if (!PALETTE[colour]) throw new Error(`unknown colour "${colour}"`);
        const i0 = snap(it.x + px + x0);
        const i1 = Math.max(i0 + 1, snap(it.x + px + x1));
        const j0 = snap(it.y + py + y0);
        const j1 = Math.max(j0 + 1, snap(it.y + py + y1));
        const k0 = snap(it.z + pz + z0);
        const k1 = Math.max(k0 + 1, snap(it.z + pz + z1));
        for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) for (let k = k0; k < k1; k++) cells.set(key(i, j, k), colour);
      }
    }
  }
  const c2 = CELL * 2;
  for (const [id, colour] of cells) {
    const [i, j, k] = id.split(',').map(Number);
    const open = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => !cells.has(key(i + a, j + b, k + c)));
    if (!open) continue;
    kit.detail(ax + i * c2, j * c2, az + k * c2, ax + (i + 1) * c2, (j + 1) * c2, az + (k + 1) * c2, colour);
  }
}

// ================================================================= the building
export function build(rawKit, at, opts = {}) {
  const kit = splitDetails(rawKit);
  const X0 = at.x - 14;
  const ZN = at.z - 7;
  const set = (i, y, j, c) => rawKit.set(X0 + i, y, ZN + j, c);
  const fill = (i0, y0, j0, i1, y1, j1, c) => rawKit.fill(X0 + i0, y0, ZN + j0, X0 + i1, y1, ZN + j1, c);
  const has = (i, y, j) => rawKit.get(X0 + i, y, ZN + j) !== null;
  const det = (i0, y0, j0, i1, y1, j1, c, o) => kit.detail(X0 + i0, y0, ZN + j0, X0 + i1, y1, ZN + j1, c, o);
  const lantern = (i, y, j) => kit.lantern(X0 + i, y, ZN + j);

  // Wall faces. Planes: S at j = 11, N at j = 1, E at i = 24, W at i = 0. u runs along the face in local i (S, N) or j (E, W).
  const cell = (side, u, y, k) => (side === 'S' ? [u, y, 10 - k] : side === 'N' ? [u, y, 1 + k] : side === 'E' ? [23 - k, y, u] : [k, y, u]);
  const put = (side, u, y, k, c) => {
    const [i, yy, j] = cell(side, u, y, k);
    set(i, yy, j, c);
  };
  // A thin box on a wall face, d = depth outward from the wall plane (negative = into the wall).
  const boxF = (side, u0, y0, u1, y1, d0, d1, c, o) => {
    if (side === 'S') det(u0, y0, 11 + d0, u1, y1, 11 + d1, c, o);
    else if (side === 'N') det(u0, y0, 1 - d1, u1, y1, 1 - d0, c, o);
    else if (side === 'E') det(24 + d0, y0, u0, 24 + d1, y1, u1, c, o);
    else det(0 - d1, y0, u0, 0 - d0, y1, u1, c, o);
  };

  // A lit window w x h (glass = 'window'), framed. recess: glass sits one block in, the frame ring lives in the reveal.
  const win = (side, u, y, w, h, o = {}) => {
    const { recess = false, shutters = null, sillStone = true } = o;
    for (let a = 0; a < w; a++)
      for (let b = 0; b < h; b++) {
        if (recess) {
          put(side, u + a, y + b, 0, 'air');
          put(side, u + a, y + b, 1, 'window');
        } else put(side, u + a, y + b, 0, 'window');
      }
    if (recess) {
      const f0 = -0.3;
      const f1 = -0.05;
      boxF(side, u, y, u + 0.12, y + h, f0, f1, 'timber');
      boxF(side, u + w - 0.12, y, u + w, y + h, f0, f1, 'timber');
      boxF(side, u + 0.12, y + h - 0.12, u + w - 0.12, y + h, f0, f1, 'timber');
      boxF(side, u + 0.12, y, u + w - 0.12, y + 0.18, f0, f1, 'pier_stone');
      if (w >= 2) boxF(side, u + w / 2 - 0.08, y + 0.18, u + w / 2 + 0.08, y + h - 0.12, f0, f1, 'timber');
      if (h >= 2) boxF(side, u + 0.12, y + h / 2 - 0.08, u + w - 0.12, y + h / 2 + 0.08, f0, f1, 'timber');
    } else {
      boxF(side, u - 0.2, y - 0.1, u, y + h + 0.2, 0, 0.2, 'timber');
      boxF(side, u + w, y - 0.1, u + w + 0.2, y + h + 0.2, 0, 0.2, 'timber');
      boxF(side, u - 0.2, y + h, u + w + 0.2, y + h + 0.2, 0, 0.3, 'timber');
      if (sillStone) boxF(side, u - 0.3, y - 0.3, u + w + 0.3, y, 0, 0.4, 'pier_stone');
      if (w >= 2) boxF(side, u + w / 2 - 0.08, y, u + w / 2 + 0.08, y + h, 0, 0.12, 'timber');
      if (h >= 2) boxF(side, u, y + h / 2 - 0.08, u + w, y + h / 2 + 0.08, 0, 0.12, 'timber');
      if (shutters) {
        boxF(side, u - 0.75, y, u - 0.2, y + h, 0, 0.15, shutters);
        boxF(side, u + w + 0.2, y, u + w + 0.75, y + h, 0, 0.15, shutters);
      }
    }
  };

  // ------------------------------------------------------------ 1. body: stone base, blue plaster walls
  fill(0, 0, 1, 23, 2, 10, 'pier_stone');
  fill(0, 3, 1, 23, 7, 10, 'plaster_blue');

  // ------------------------------------------------------------ 2. roof: 45 degrees, eave row at y 8, ridge at y 13
  for (let k = 0; k <= 5; k++) {
    const y = 8 + k;
    for (let j = k; j <= 11 - k; j++) {
      const edge = j === k || j === 11 - k;
      const c = k === 5 ? 'roof_slate_cap' : k === 0 && edge ? 'roof_slate_cap' : k === 3 && !edge ? 'pigeon_dark' : 'roof_slate';
      fill(0, y, j, 23, y, j, c);
    }
    for (const i of [0, 23]) {
      for (let j = k + 1; j <= 10 - k; j++) set(i, y, j, 'plaster_blue'); // gable wall under the roof
      set(i, y, k, 'roof_slate_cap'); // verge board
      set(i, y, 11 - k, 'roof_slate_cap');
    }
  }

  // ------------------------------------------------------------ 3. south hoist gable (i 7..16, face at j 11, ridge y 12)
  for (let y = 8; y <= 12; y++) {
    const h = 5 - (y - 8);
    const a = 12 - h;
    const b = 11 + h;
    for (let j = 11; j >= 3; j--)
      for (let i = a; i <= b; i++) {
        if (j === 11) {
          const verge = i === a || i === b || y === 12;
          set(i, y, 11, verge ? 'roof_slate_cap' : 'plaster_blue');
        } else if (!has(i, y, j)) set(i, y, j, y === 12 ? 'roof_slate_cap' : 'roof_slate');
      }
  }
  // gable face: loft hatch (2 x 2), two tall lit windows, timber frame, brass hoist hooks
  fill(11, 8, 11, 12, 9, 11, 'plank_dark');
  det(10.85, 10, 12, 13.15, 10.2, 12.2, 'timber');
  det(11.9, 8, 12.0, 12.1, 10, 12.1, 'iron');
  det(11.2, 8.9, 12.0, 11.45, 9.15, 12.3, 'brass');
  det(12.55, 8.9, 12.0, 12.8, 9.15, 12.3, 'brass');
  for (const wi of [10, 13]) {
    for (const y of [9, 10]) set(wi, y, 11, 'window');
    det(wi - 0.14, 8.9, 12.0, wi + 1.14, 9.0, 12.2, 'pier_stone');
    det(wi - 0.14, 11.0, 12.0, wi + 1.14, 11.16, 12.2, 'timber');
    det(wi - 0.14, 9.0, 12.0, wi, 11.16, 12.2, 'timber');
    det(wi + 1, 9.0, 12.0, wi + 1.14, 11.16, 12.2, 'timber');
    det(wi, 9.92, 12.0, wi + 1, 10.08, 12.1, 'timber');
  }
  det(7, 7.7, 11, 17, 8, 12, 'timber'); // hood soffit beam
  det(7.2, 6.4, 11.2, 7.7, 8, 11.9, 'timber'); // corbels
  det(16.3, 6.4, 11.2, 16.8, 8, 11.9, 'timber');
  det(7.7, 7.0, 11.3, 8.3, 7.5, 11.8, 'timber');
  det(15.7, 7.0, 11.3, 16.3, 7.5, 11.8, 'timber');

  // ------------------------------------------------------------ 4. dock (i 0..27, j 11..13, top at y 1)
  fill(0, 0, 11, 27, 0, 13, 'wet_plank');
  for (let i = 0; i <= 27; i++) {
    if (i % 4 === 0) set(i, 0, 11, 'plank_dark');
    if (i % 4 === 2) set(i, 0, 12, 'plank_dark');
    set(i, 0, 13, 'pier_stone');
  }
  fill(0, 0, 11, 0, 0, 13, 'pier_stone');
  fill(27, 0, 11, 27, 0, 13, 'pier_stone');
  // three stairs of three steps (0.33, 0.67, the deck at 1.0), cut into the deck so the footprint stays 14 deep
  for (const [a, b] of [[1, 2], [10, 13], [25, 26]]) {
    fill(a, 0, 12, b, 0, 13, 'air');
    det(a, 0, 13, b + 1, 0.34, 14, 'wet_plank');
    det(a, 0, 12, b + 1, 0.67, 13, 'wet_plank');
    det(a - 0.2, 0, 12, a, 1, 14, 'pier_stone');
    det(b + 1, 0, 12, b + 1.2, 1, 14, 'pier_stone');
  }
  // bollards on the stone edge
  for (const bx of [4.5, 7.5, 16.5, 22.5]) {
    det(bx - 0.35, 1, 13.2, bx + 0.35, 1.9, 13.8, 'iron');
    det(bx - 0.5, 1.9, 13.05, bx + 0.5, 2.15, 13.95, 'metal');
    det(bx - 0.4, 1.4, 13.15, bx + 0.4, 1.55, 13.85, 'rope');
  }
  // crates and barrels in front of the closed doors
  const crateStraps = (i, y, j) => {
    det(i + 0.08, y, j + 1, i + 0.24, y + 1, j + 1.08, 'crate_dark');
    det(i + 0.76, y, j + 1, i + 0.92, y + 1, j + 1.08, 'crate_dark');
    det(i, y + 0.42, j + 1, i + 1, y + 0.58, j + 1.08, 'crate_dark');
  };
  const barrel = (cx, y, cz) => {
    det(cx - 0.42, y, cz - 0.42, cx + 0.42, y + 1, cz + 0.42, 'plank_dark');
    det(cx - 0.47, y + 0.15, cz - 0.47, cx + 0.47, y + 0.28, cz + 0.47, 'iron');
    det(cx - 0.47, y + 0.7, cz - 0.47, cx + 0.47, y + 0.83, cz + 0.47, 'iron');
    det(cx - 0.3, y + 1, cz - 0.3, cx + 0.3, y + 1.05, cz + 0.3, 'plank');
  };
  const stack = (i, j, n) => {
    for (let y = 1; y < 1 + n; y++) {
      set(i, y, j, 'crate');
      crateStraps(i, y, j);
    }
  };
  stack(3, 12, 2);
  stack(4, 12, 1);
  set(3, 3, 12, 'crate_dark');
  crateStraps(3, 3, 12);
  barrel(6.5, 1, 12.5);
  barrel(7.5, 1, 11.6);
  barrel(17.6, 1, 11.6);
  barrel(18.6, 1, 12.5);
  barrel(17.4, 1, 12.9);
  // rope coil beside the third bollard, sacks by the open door
  det(22.3, 1, 12.0, 23.3, 1.15, 12.2, 'rope');
  det(22.3, 1, 12.8, 23.3, 1.15, 13.0, 'rope');
  det(22.3, 1, 12.2, 22.5, 1.15, 12.8, 'rope');
  det(23.1, 1, 12.2, 23.3, 1.15, 12.8, 'rope');
  det(22.3, 1.15, 12.0, 23.3, 1.3, 13.0, 'rope');
  for (const [sx, sz, sh] of [[14.3, 11.2, 0.7], [15.0, 11.5, 0.6], [14.5, 12.1, 0.55]]) {
    det(sx, 1, sz, sx + 0.65, 1 + sh, sz + 0.55, 'cloth');
    det(sx + 0.12, 1 + sh, sz + 0.1, sx + 0.53, 1 + sh + 0.12, sz + 0.45, 'cloth');
    det(sx + 0.05, 1 + sh - 0.15, sz + 0.55, sx + 0.6, 1 + sh - 0.08, sz + 0.6, 'rope');
  }
  stack(20, 12, 1);
  stack(21, 12, 2);
  set(21, 3, 12, 'crate_dark');
  crateStraps(21, 3, 12);

  // ------------------------------------------------------------ 5. south wall: pilasters, doors, windows, lanterns
  const doors = [
    { i: 2, c: 'container_teal', open: false },
    { i: 9, c: 'container_mustard', open: true },
    { i: 16, c: 'crane_orange', open: false },
  ];
  for (const d of doors) {
    fill(d.i, 1, 10, d.i + 5, 7, 10, 'air');
    const top = d.open ? 5 : 1;
    fill(d.i, top, 9, d.i + 5, 7, 9, d.c);
    // corrugation: a rib every half block, in front of the slat plane (z 10.0 .. 10.18)
    for (let y2 = top * 2; y2 < 15; y2++) {
      det(d.i, y2 / 2 + 0.28, 10.0, d.i + 6, y2 / 2 + 0.5, 10.2, d.c);
      if (y2 % 2 === 0) det(d.i, y2 / 2, 10.0, d.i + 6, y2 / 2 + 0.05, 10.08, 'iron');
    }
    // iron frame (jambs, header), bottom bar, handle
    det(d.i - 0.3, 1, 11, d.i, 7.7, 11.2, 'iron');
    det(d.i + 6, 1, 11, d.i + 6.3, 7.7, 11.2, 'iron');
    det(d.i - 0.3, 7.6, 11, d.i + 6.3, 8, 11.3, 'iron');
    det(d.i, top, 10.0, d.i + 6, top + 0.25, 10.3, 'iron');
    det(d.i + 2.6, top + 0.02, 10.25, d.i + 3.4, top + 0.2, 10.4, 'brass');
    // number board hanging from the eave on two chains (the slats above y 5.6 hide under the eave from the game camera)
    const n = d.i === 2 ? 1 : d.i === 9 ? 2 : 3;
    det(d.i + 2.3, 6.45, 11.55, d.i + 3.7, 7.25, 11.7, 'cream');
    det(d.i + 2.45, 7.25, 11.6, d.i + 2.55, 8.0, 11.65, 'iron');
    det(d.i + 3.45, 7.25, 11.6, d.i + 3.55, 8.0, 11.65, 'iron');
    for (let q = 0; q < n; q++) det(d.i + 2.95 - (n - 1) * 0.2 + q * 0.4 - 0.1, 6.65, 11.7, d.i + 2.95 - (n - 1) * 0.2 + q * 0.4 + 0.1, 7.05, 11.76, 'ink');
    // pull chain on the east jamb: iron links hanging from a bracket, brass ring at the end
    const cx = d.i + 5.3;
    const chainTop = d.open ? 4.4 : 5.0;
    det(cx - 0.06, chainTop - 2.2, 10.25, cx + 0.06, chainTop, 10.4, 'iron');
    det(cx - 0.16, chainTop - 2.5, 10.25, cx + 0.16, chainTop - 2.2, 10.5, 'brass');
    det(cx - 0.22, chainTop, 10.2, cx + 0.22, chainTop + 0.2, 10.5, 'iron');
  }
  // pilasters between the doors and at the east end
  for (const pu of [8, 15, 23]) fill(pu, 3, 10, pu, 7, 10, 'timber');
  // door 1: the lit pocket
  fill(9, 1, 7, 14, 4, 9, 'air');
  fill(9, 0, 7, 14, 0, 10, 'wet_plank');
  fill(9, 1, 6, 14, 4, 6, 'window');
  fill(8, 1, 7, 8, 4, 9, 'window'); // the lamp-lit side walls glow as well
  fill(15, 1, 7, 15, 4, 9, 'window');
  fill(9, 5, 7, 14, 7, 8, 'plank_dark'); // ceiling lining
  for (const k of [7, 8, 9]) set(9, 1, k, 'crate');
  set(9, 2, 7, 'crate');
  set(10, 1, 7, 'crate_dark');
  set(10, 1, 8, 'crate');
  set(14, 1, 7, 'hay');
  set(14, 1, 8, 'hay');
  set(14, 2, 7, 'hay');
  set(13, 1, 7, 'cloth_red');
  lantern(12, 4.15, 8);
  rawKit.light(X0 + 12, 2, ZN + 8, 13);
  // west gap: two lit windows stacked, recessed
  win('S', 0, 3, 2, 2, { recess: true });
  win('S', 0, 6, 2, 2, { recess: true });
  fill(0, 5, 10, 1, 5, 10, 'timber');
  // east gap: two tall lit windows beside the third lantern
  win('S', 22, 3, 1, 2, { recess: true });
  win('S', 22, 6, 1, 2, { recess: true });
  fill(22, 5, 10, 22, 5, 10, 'timber');
  // lantern brackets and the three lanterns
  const lan = [[8.5, 'lantern0'], [15.5, 'lantern1'], [23.5, 'lantern2']];
  for (const [li, nm] of lan) {
    det(li - 0.06, 5.2, 11.0, li + 0.06, 5.35, 11.75, 'iron');
    det(li - 0.06, 4.15, 11.55, li + 0.06, 5.35, 11.65, 'iron');
    lantern(li, 4.75, 11.55);
    rawKit.anchor(nm, X0 + li, 5, ZN + 11.55);
  }
  // string course and plinth cap on the south face
  det(0, 2.8, 11, 24, 3, 11.18, 'pier_stone');
  // corner posts
  det(0, 3, 10.8, 0.3, 8, 11.15, 'timber');
  det(23.7, 3, 10.8, 24, 8, 11.15, 'timber');

  // ------------------------------------------------------------ 6. north wall: timber frame, raised studs, windows, back door
  // sill rail and top plate are blocks; studs and braces are raised battens so the blue plaster stays visible
  fill(0, 3, 1, 23, 3, 1, 'timber');
  fill(0, 7, 1, 23, 7, 1, 'timber');
  for (const su of [0, 6, 12, 18, 23]) det(su + (su === 23 ? 0.45 : su === 0 ? 0 : 0.25), 4, 0.78, su + (su === 23 ? 1 : su === 0 ? 0.55 : 0.75), 7, 1, 'timber');
  // windows (1 x 2, lit) with raised frames and stone sills
  for (const u of [3, 9, 20]) {
    set(u, 4, 1, 'window');
    set(u, 5, 1, 'window');
    det(u - 0.2, 3.9, 0.55, u + 1.2, 4.12, 1, 'pier_stone');
    det(u - 0.2, 6.0, 0.8, u + 1.2, 6.2, 1, 'timber');
    det(u - 0.2, 4.1, 0.8, u, 6.0, 1, 'timber');
    det(u + 1, 4.1, 0.8, u + 1.2, 6.0, 1, 'timber');
    det(u, 4.92, 0.88, u + 1, 5.08, 1, 'timber');
  }
  // back door (2 x 4) in the middle panel with a stone step and a small lit lamp window above
  fill(14, 0, 1, 15, 3, 1, 'door');
  det(13.75, 0, 0.55, 14, 4.15, 1, 'timber');
  det(15, 0, 0.55, 15.25, 4.15, 1, 'timber');
  det(13.75, 4, 0.55, 15.25, 4.25, 1, 'timber');
  det(13.6, 0, 0.1, 15.4, 0.4, 0.55, 'pier_stone');
  det(14.8, 1.6, 0.8, 14.95, 1.85, 1.0, 'brass');
  set(14, 5, 1, 'window');
  set(15, 5, 1, 'window');
  det(13.9, 4.85, 0.8, 15.1, 5.0, 1.0, 'pier_stone');
  det(13.9, 6.0, 0.8, 15.1, 6.15, 1.0, 'timber');
  // north lantern beside the back door
  det(13.1, 3.6, 0.75, 13.25, 3.75, 1.0, 'iron');
  lantern(13.1, 3.1, 0.55);
  // down-pipes (iron-grey metal) on both north corners and gutter under the north eave
  for (const pi of [1.0, 22.7]) {
    det(pi, 0.3, 0.7, pi + 0.3, 8, 1.0, 'metal');
    det(pi, 0, 0.3, pi + 0.3, 0.3, 1.0, 'metal');
  }
  det(0, 7.6, 0.02, 24, 8, 0.3, 'metal');
  // north eave rafter tails
  for (let i = 1; i < 24; i += 2) det(i + 0.3, 7.55, 0.02, i + 0.7, 8, 1.0, 'timber');

  // ------------------------------------------------------------ 7. south eave details (rafter tails, gutter)
  for (let i = 1; i < 24; i += 2) if (i < 7 || i > 16) det(i + 0.3, 7.55, 11.0, i + 0.7, 8, 12.0, 'timber');
  det(0, 7.75, 12.0, 8, 8.2, 12.2, 'metal');
  det(16, 7.75, 12.0, 24, 8.2, 12.2, 'metal');
  det(23.4, 0.3, 11.1, 23.7, 7.8, 11.4, 'metal'); // south-east down-pipe beside the pilaster
  det(23.4, 0, 11.1, 23.7, 0.3, 11.7, 'metal');

  // ------------------------------------------------------------ 8. gables (west recessed: nothing leaves the footprint; east has the hoist)
  // west gable: base, recessed windows, upper lit window, centre pilaster and tie beam
  fill(0, 7, 1, 0, 7, 10, 'timber');
  fill(0, 3, 1, 0, 7, 1, 'timber');
  fill(0, 3, 10, 0, 7, 10, 'timber');
  win('W', 2, 4, 2, 2, { recess: true });
  win('W', 8, 4, 2, 2, { recess: true });
  win('W', 5, 9, 2, 1, { recess: true });
  fill(0, 3, 5, 0, 7, 6, 'timber');
  // east gable: loft hatch under the beam, a window, lantern, timber belts
  fill(23, 7, 1, 23, 7, 10, 'timber');
  fill(23, 3, 1, 23, 7, 1, 'timber');
  fill(23, 3, 10, 23, 7, 10, 'timber');
  fill(23, 8, 5, 23, 10, 6, 'plank_dark');
  boxF('E', 4.8, 7.85, 5.0, 11.0, 0, 0.2, 'timber');
  boxF('E', 7.0, 7.85, 7.2, 11.0, 0, 0.2, 'timber');
  boxF('E', 4.8, 10.8, 7.2, 11.0, 0, 0.3, 'timber');
  boxF('E', 5.2, 8.9, 5.5, 9.15, 0.12, 0.25, 'brass'); // door pulls
  boxF('E', 6.5, 8.9, 6.8, 9.15, 0.12, 0.25, 'brass');
  boxF('E', 4.6, 7.55, 7.4, 7.85, 0, 0.45, 'timber'); // threshold shelf
  boxF('E', 5.92, 8, 6.08, 10, 0, 0.12, 'iron');
  win('E', 8, 4, 1, 2, { shutters: 'shutter_blue' });
  det(24.0, 3.15, 2.0, 24.3, 3.3, 2.7, 'iron');
  det(24.0, 4.0, 1.95, 24.1, 5.4, 2.05, 'iron');
  lantern(24.55, 4.5, 2.5);
  det(24.0, 4.9, 2.4, 24.5, 5.05, 2.6, 'iron');
  for (const pj of [1.0, 9.7]) {
    det(24.0, 0.3, pj, 24.3, 8, pj + 0.3, 'metal');
    det(24.0, 0, pj, 24.6, 0.3, pj + 0.3, 'metal');
  }
  // the hoist beam: 4 blocks out of the east gable near the ridge, knee brace, bands, pulley block
  det(24, 11, 5.5, 28, 12, 6.5, 'timber');
  det(24.0, 10.35, 4.3, 24.45, 11.0, 4.8, 'timber'); // corbels either side of the hatch, under the beam root
  det(24.0, 10.35, 7.2, 24.45, 11.0, 7.7, 'timber');
  det(24.0, 10.0, 4.4, 24.25, 10.35, 4.7, 'timber');
  det(24.0, 10.0, 7.3, 24.25, 10.35, 7.6, 'timber');
  det(24.2, 10.95, 5.45, 24.4, 12.05, 6.55, 'iron');
  det(26.8, 10.95, 5.45, 27.0, 12.05, 6.55, 'iron');
  det(27.2, 10.95, 5.75, 27.8, 11.0, 6.25, 'iron'); // pulley hanger plate
  det(27.25, 10.15, 5.75, 27.75, 10.95, 5.85, 'iron'); // cheek plates
  det(27.25, 10.15, 6.15, 27.75, 10.95, 6.25, 'iron');
  det(27.46, 10.46, 5.75, 27.54, 10.54, 6.25, 'brass'); // axle
  det(27.45, 12.0, 5.7, 27.55, 12.15, 6.3, 'iron'); // eye bolt cap above the beam

  // ------------------------------------------------------------ 9. roof relief: skylights, vents, stovepipe, gull perches
  const skyCells = [[2, 3], [5, 6], [17, 18], [20, 21]];
  for (const [a, b] of skyCells)
    for (let i = a; i <= b; i++) {
      set(i, 9, 10, 'window'); // k = 1, j = 10
      set(i, 10, 9, 'window'); // k = 2, j = 9
    }
  for (const [a] of skyCells) {
    det(a - 0.1, 10.0, 10.1, a, 10.1, 11.1, 'metal');
  }
  for (const vi of [4, 19]) {
    set(vi, 12, 8, 'metal');
    set(vi, 13, 8, 'iron');
    det(vi - 0.1, 12.2, 8, vi + 1.1, 12.3, 9.1, 'iron');
  }
  // stovepipe on the north slope
  for (let y = 11; y <= 12; y++) set(20, y, 2, 'iron');
  det(20.2, 13, 2.2, 20.8, 13.6, 2.8, 'iron');
  det(20.05, 13.6, 2.05, 20.95, 14, 2.95, 'metal');
  // vane on the south gable peak
  det(11.92, 13, 10.42, 12.08, 13.3, 10.58, 'iron');
  det(11.8, 13.3, 10.3, 12.2, 13.4, 10.7, 'brass');
  // lighter drip course along the lower slope courses is the cap row; hoist-gable verge is the cap blocks above.

  // ------------------------------------------------------------ anchors
  const A = (n, i, y, j) => rawKit.anchor(n, X0 + i, y, ZN + j);
  A('door0', 5, 1, 12);
  A('door1', 12, 1, 12);
  A('door2', 19, 1, 12);
  A('hoist', 27.5, 10.5, 6);
  A('ridgeTop', 12, 14, 6);
  A('gullPerch0', 5.5, 14, 6);
  A('gullPerch1', 18.5, 14, 6);
  A('dockEdge', 14, 1, 14);
  rawKit.count('warehouse');

  if (opts.parts !== false) {
    drawModels(rawKit, at, [
      { model: hoistModel(), x: HOIST_AT[0], y: HOIST_AT[1], z: HOIST_AT[2] },
      { model: vaneModel(), x: VANE_AT[0], y: VANE_AT[1], z: VANE_AT[2] },
    ]);
  }
}
