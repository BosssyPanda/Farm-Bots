// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/buildings/kiosk.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The Ticket Kiosk of Harbor Warehouse (island 3): a little pier-side booth in container-teal board-and-batten, with a
// ticket window (brass bars, a lit lamp inside, a paper blind, a counter), a striped crane-orange and white awning, a
// timber roof, a bracket with a brass BELL on the ridge, a chalk price board and a lifebuoy on the south gable, ONE wall
// lantern and, on the roof, a flat 2 x 2 ledge with a folded blue cushion where the dock cat naps.
// One block = 0.5 m. y = 0 is the first course above the ground. +z is south, +x is east. FRONT = WEST (the stage).
//
// FOOTPRINT (measured): 6 blocks (x) x 6 blocks (z) x 10 blocks (y 0..9, top at 10.0).
//   cells x = at.x-3 .. at.x+2, z = at.z-3 .. at.z+2 (edges at.x-3..at.x+3). Walls: 5 blocks (y 0..4); roof ridge: top
//   block y = 7 (8 blocks); the bracket and bell stand above it up to 10.0.
//   Body x -2..1 (4 deep), z -3..1 (5 wide); the south face is at z = 2.0 and the roof overhangs it by one block
//   (z = 2 cells), sheltering the price board and the lifebuoy. The west cell column (x = -3) is the counter, the awning
//   and the ledge; the east cell column (x = 2) is the rear roof overhang and a crate stack. The north face is flat
//   (the footprint ends there): its vent is recessed.
// All numbers are RELATIVE to at; the file adds at. Absolute anchors are written with kit.anchor.
// ANCHORS (relative to at):
//   door     (-3.7, 0, -0.5)  ground point in front of the ticket window (0.7 block outside the footprint: it is where a
//                              shopper stands)
//   bell     (-1.25, 9.35, 0) the hanging point under the bracket arm
//   catPerch (-2.0, 6.35, 2.0) centre of the 2 x 2 ledge (x -3..-1, z 1..3), on top of the cushion
//   lantern0 (-2.4, 2.4, 1.5) the wall lantern, west wall, south end, under the awning
// MOVABLE PARTS (data, metres, KIOSK_PARTS; origin = centre of the footprint on the ground = (at.x, at.z) in blocks;
//   boxes relative to the part pivot; +z is the model's front but the kiosk faces WEST):
//   bell     pivot (-0.625, 4.675, 0) m = the hanging point; brass bell 0.5 m wide x 0.5 m tall hanging below it (hanger loop,
//            crown, shoulder, then six rings: bulge, waist, flare, 0.5 m lip; 28 boxes, none overlapping)
//   clapper  pivot (-0.625, 4.475, 0) m = 0.2 m under the hanging point, inside the bell; hangs 0.3 m, its ball pokes 0.1 m
//            out under the bell's lip
// Rest pose is drawn into the picture unless opts.parts === false (the island plan passes false).
// COLOURS: container_teal, plank, plank_dark, timber, pier_stone, crane_orange, white, brass, iron, chalk_green, paper,
//   cream, cloth_blue, cloth, window, lantern, crate. No colour substituted.

import { PALETTE } from '../../../grid.mjs';

// ================================================================= MOVABLE PARTS (metres)
// The bell is a stack of rings, 0.05 m thick walls, widening toward the lip. Solid at the crown, hollow from -0.2 m down
// so the clapper hangs inside it. Every edge sits on the 0.025 m lattice.
const bellRing = (y0, y1, w, t) => {
  const h = w / 2;
  return [
    [-h, y0, -h, h, y1, -h + t, 'brass'],
    [-h, y0, h - t, h, y1, h, 'brass'],
    [-h, y0, -h + t, -h + t, y1, h - t, 'brass'],
    [h - t, y0, -h + t, h, y1, h - t, 'brass'],
  ];
};
const BELL_BOXES = [
  [-0.05, -0.05, -0.05, 0.05, 0, 0.05, 'brass'], // hanger loop
  [-0.075, -0.1, -0.075, 0.075, -0.05, 0.075, 'brass'], // crown
  [-0.125, -0.15, -0.125, 0.125, -0.1, 0.125, 'brass'], // shoulder
  [-0.175, -0.2, -0.175, 0.175, -0.15, 0.175, 'brass'], // upper waist, still solid
  ...bellRing(-0.25, -0.2, 0.35, 0.075), // hollow from here down
  ...bellRing(-0.3, -0.25, 0.35, 0.075),
  ...bellRing(-0.35, -0.3, 0.3, 0.075), // the waist narrows
  ...bellRing(-0.4, -0.35, 0.35, 0.075),
  ...bellRing(-0.45, -0.4, 0.45, 0.075), // then flares
  ...bellRing(-0.5, -0.45, 0.5, 0.1), // the lip
];
export const KIOSK_PARTS = {
  height: 5.0,
  parts: {
    bell: { pivot: [-0.625, 4.675, 0], boxes: BELL_BOXES },
    clapper: {
      pivot: [-0.625, 4.475, 0],
      boxes: [
        [-0.025, -0.3, -0.025, 0.025, 0, 0.025, 'iron'], // rod
        [-0.075, -0.4, -0.075, 0.075, -0.3, 0.075, 'iron'], // ball
      ],
    },
  },
};

// Draw plain-data parts as a 0.025 m cell map with only the cells that have an open face (Market's drawCreatures).
function drawParts(kit, at, items) {
  const ax = Math.round(at.x);
  const az = Math.round(at.z);
  const CELL = 0.025;
  const cells = new Map();
  const key = (i, j, k) => `${i},${j},${k}`;
  const snap = (v) => Math.round(v / CELL + 1e-6);
  for (const it of items) {
    for (const part of Object.values(it.parts)) {
      const [px, py, pz] = part.pivot;
      for (const [x0, y0, z0, x1, y1, z1, colour] of part.boxes) {
        if (!PALETTE[colour]) throw new Error(`unknown colour "${colour}"`);
        const i0 = snap(px + x0);
        const i1 = Math.max(i0 + 1, snap(px + x1));
        const j0 = snap(py + y0);
        const j1 = Math.max(j0 + 1, snap(py + y1));
        const k0 = snap(pz + z0);
        const k1 = Math.max(k0 + 1, snap(pz + z1));
        for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) for (let k = k0; k < k1; k++) cells.set(key(i, j, k), colour);
      }
    }
  }
  const c2 = CELL * 2; // metres -> blocks
  for (const [id, colour] of cells) {
    const [i, j, k] = id.split(',').map(Number);
    if (j < 0) continue;
    const open = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => !cells.has(key(i + a, j + b, k + c)));
    if (!open) continue;
    kit.detail(ax + i * c2, j * c2, az + k * c2, ax + (i + 1) * c2, (j + 1) * c2, az + (k + 1) * c2, colour);
  }
}

// The preview and the game sort boxes by their near corner, so a long thin box can be painted under a block that
// stands beside it. Details longer than 1.2 blocks are cut into one-block pieces (as Market's guildhall does).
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

export function build(rawKit, at, opts = {}) {
  const kit = splitDetails(rawKit);
  const X = at.x;
  const Z = at.z;
  const set = (x, y, z, c) => kit.set(X + x, y, Z + z, c);
  const fill = (x0, y0, z0, x1, y1, z1, c) => kit.fill(X + x0, y0, Z + z0, X + x1, y1, Z + z1, c);
  const det = (x0, y0, z0, x1, y1, z1, c, o) => kit.detail(X + x0, y0, Z + z0, X + x1, y1, Z + z1, c, o);

  const BX0 = -2; // body west cell (the wall with the window)
  const BX1 = 1; // body east cell
  const BZ0 = -3;
  const BZ1 = 1; // south wall cell; its face is z = 2.0
  const SZ = BZ1 + 1; // 2.0

  // ------------------------------------------------------------ body: plinth, teal walls, wall plate
  fill(BX0, 0, BZ0, BX1, 0, BZ1, 'pier_stone'); // plinth + floor
  kit.walls(X + BX0, 1, Z + BZ0, X + BX1, 4, Z + BZ1, 'container_teal');
  kit.walls(X + BX0, 4, Z + BZ0, X + BX1, 4, Z + BZ1, 'plank'); // wall plate
  fill(BX0 + 1, 0, BZ0 + 1, BX1 - 1, 0, BZ1 - 1, 'plank'); // interior floor
  // slim corner posts standing proud of the teal (details, not blocks, so the 4-wide faces stay teal)
  for (const [cx, cz] of [[BX0, SZ], [BX1 + 1 - 0.25, SZ], [BX1 + 1, BZ0]]) det(cx, 0.5, cz, cx + 0.25, 4.0, cz + 0.25, 'plank');
  // proud plinth skirt (west, south, east; the north stays flat)
  det(BX0, 0, SZ, BX1 + 1, 0.55, SZ + 0.2, 'pier_stone');
  det(BX1 + 1, 0, BZ0, BX1 + 1.2, 0.55, SZ + 0.2, 'pier_stone');
  det(BX0 - 0.2, 0, BZ0, BX0, 0.55, SZ + 0.2, 'pier_stone');

  // battens on the south and east faces
  for (const bx of [-1.55, -0.3, 0.95]) det(bx, 0.55, SZ, bx + 0.14, 4.1, SZ + 0.12, 'plank'); // south
  for (const bz of [-2.2, -0.9, 0.4]) det(BX1 + 1, 0.55, bz, BX1 + 1.12, 4.1, bz + 0.14, 'plank'); // east
  // a proud belt of plank at wall-plate height round the body
  det(BX0 - 0.1, 3.75, SZ, BX1 + 1.1, 4.0, SZ + 0.1, 'plank');
  det(BX1 + 1, 3.75, BZ0, BX1 + 1.1, 4.0, SZ, 'plank');

  // ------------------------------------------------------------ the ticket window (west wall), 3 wide
  for (let z = -2; z <= 0; z++) for (let y = 2; y <= 3; y++) set(BX0, y, z, 'air');
  // interior: a lamp-lit back wall, a shelf of tickets and a warm lamp
  det(0.88, 1.0, -2.0, 1.0, 4.0, 1.0, 'window', { emissive: 1 }); // the back wall glows in the lamp light
  det(0.55, 2.35, -1.8, 1.0, 2.5, 0.6, 'plank');
  for (let i = 0; i < 4; i++) det(0.7, 2.5, -1.7 + i * 0.5, 0.95, 2.95, -1.45 + i * 0.5, i % 2 ? 'paper' : 'cloth_red');
  det(-0.25, 2.75, -0.75, 0.25, 3.25, -0.25, 'lantern', { emissive: 1 }); // the lamp, hanging inside
  det(-0.04, 3.25, -0.54, 0.04, 4.0, -0.46, 'iron');
  kit.light(X + 0.0, 3.0, Z - 0.5, 14);
  // counter outside, under the window
  fill(-3, 0, -2, -3, 1, 0, 'plank_dark');
  det(-3.0, 2.0, -2.1, -1.95, 2.18, 1.1, 'plank'); // counter top, a little proud
  // the window frame
  det(-2.1, 3.9, -2.15, -1.95, 4.0, 1.15, 'plank');
  det(-2.14, 2.0, -2.15, -1.95, 4.0, -2.0, 'plank');
  det(-2.14, 2.0, 1.0, -1.95, 4.0, 1.15, 'plank');
  // brass bars from y 2.5 to 4.0, a gap under them for tickets and money
  for (let i = 0; i <= 9; i++) {
    const zz = -2.0 + i * (3.0 / 9);
    det(-2.1, 2.5, zz - 0.04, -2.02, 3.95, zz + 0.04, 'brass');
  }
  det(-2.12, 2.45, -2.1, -2.0, 2.6, 1.1, 'brass'); // lower rail
  det(-2.12, 3.82, -2.1, -2.0, 3.95, 1.1, 'brass'); // upper rail
  // paper blind: a roll at the head and a half-drawn sheet with a ragged edge
  det(-1.98, 3.7, -2.0, -1.78, 4.0, 1.0, 'paper');
  det(-1.95, 3.15, -2.0, -1.85, 3.7, -1.0, 'paper');
  det(-1.95, 3.35, -1.0, -1.85, 3.7, -0.4, 'paper');
  det(-1.95, 3.0, -2.0, -1.85, 3.15, -1.5, 'paper');
  det(-1.97, 3.0, -1.6, -1.85, 3.1, -1.5, 'cloth');

  // ------------------------------------------------------------ the awning: orange and white stripes, a scalloped valance
  for (let i = 0; i < 6; i++) {
    const z0 = -3 + i;
    const c = i % 2 ? 'white' : 'crane_orange';
    det(-2.45, 4.55, z0 + 0.02, -1.98, 4.9, z0 + 0.98, c); // upper step, against the wall
    det(-2.9, 4.2, z0 + 0.02, -2.45, 4.55, z0 + 0.98, c); // lower step, over the counter
    const vy = i % 2 ? 3.9 : 3.72; // scallops
    det(-2.95, vy, z0 + 0.02, -2.85, 4.2, z0 + 0.98, c);
  }
  det(-2.97, 4.18, -3.0, -2.85, 4.26, 3.0, 'plank_dark'); // front rail
  det(-2.95, 3.7, -3.0, -2.88, 4.7, -2.93, 'plank_dark'); // end irons
  det(-2.95, 3.7, 2.93, -2.88, 4.7, 3.0, 'plank_dark');

  // ------------------------------------------------------------ the timber roof (ridge along z), a flat ledge for the cat
  // Column tops (block index) across x: -3:5, -2:6, -1:7, 0:7, 1:6, 2:5. The roof starts at y = 5 over the walls and
  // runs z -3..2 (one block past the south wall).
  const tops = { '-3': 5, '-2': 6, '-1': 7, '0': 7, '1': 6, '2': 5 };
  for (let z = BZ0; z <= BZ1 + 1; z++) {
    for (const xs of Object.keys(tops)) {
      const x = Number(xs);
      const top = tops[xs];
      for (let y = 5; y <= top; y++) {
        let c = y % 2 ? 'plank' : 'plank_dark'; // shingle courses, light and dark
        if (x === -3 || x === 2) c = 'container_teal'; // teal eave boards
        if (y === top && (x === -1 || x === 0)) c = 'timber'; // ridge board
        set(x, y, z, c);
      }
    }
  }
  // the ledge: x -3..-2, z 1..2, level at y = 6.0, in plank
  for (const [x, z] of [[-3, 1], [-3, 2], [-2, 1], [-2, 2]]) {
    set(x, 6, z, 'air');
    set(x, 5, z, 'plank');
  }
  // shingle courses: half-block bands laid on the treads of the west and east slopes
  for (const [x0, x1, y] of [[-2.0, -1.5, 7.0], [-1.5, -1.0, 7.0], [-1.0, -0.5, 8.0], [-0.5, 0.0, 8.0], [0.0, 0.5, 8.0], [0.5, 1.0, 8.0], [1.0, 1.5, 7.0], [1.5, 2.0, 7.0]]) {
    const light = Math.round((x0 + 2) * 2) % 2 === 0;
    for (let z = BZ0; z <= BZ1 + 1; z++) {
      if (y === 7.0 && x0 < 0 && z >= 1) continue; // the cat's ledge is flat
      det(x0, y, z + 0.02, x1, y + 0.04, z + 0.98, light ? 'plank' : 'plank_dark');
    }
  }
  // a tin stove pipe through the east slope
  det(1.1, 7.0, -1.9, 1.5, 8.8, -1.5, 'iron');
  det(0.98, 8.8, -2.02, 1.62, 9.0, -1.38, 'iron');
  // gutter along the west eave and a downpipe at the south-west corner
  det(-3.0, 4.6, -3.0, -2.88, 4.95, 3.0, 'iron');
  det(-3.0, 0.5, -2.9, -2.9, 4.6, -2.8, 'iron');
  // rafter tails under the east eave
  for (let z = -3; z <= 2; z += 1) det(2.0, 4.2, z + 0.4, 3.0, 4.55, z + 0.6, 'plank_dark');
  // the cat's cushion: two folds of blue cloth with cream piping
  det(-2.88, 6.0, 1.12, -1.12, 6.2, 2.88, 'cloth_blue');
  det(-2.75, 6.2, 1.25, -1.25, 6.35, 2.75, 'cloth_blue');
  for (const [px, pz] of [[-2.88, 1.12], [-1.2, 1.12], [-2.88, 2.8], [-1.2, 2.8]]) det(px, 6.02, pz, px + 0.08, 6.18, pz + 0.08, 'cloth');
  kit.anchor('catPerch', X - 2.0, 6.35, Z + 2.0);
  // a timber lip along the roof side of the ledge, outside the 2 x 2 (on the step up)
  det(-3.0, 6.0, 0.88, -1.0, 6.12, 1.0, 'timber');

  // ------------------------------------------------------------ the bracket and the bell
  det(-0.15, 8.0, -0.15, 0.15, 10.0, 0.15, 'iron'); // post up to 10.0
  det(-1.45, 9.4, -0.12, 0.15, 9.7, 0.12, 'iron'); // arm toward the west
  det(-0.55, 8.95, -0.1, -0.15, 9.4, 0.1, 'iron'); // brace, two steps
  det(-0.95, 9.15, -0.1, -0.55, 9.4, 0.1, 'iron');
  det(-1.45, 9.35, -0.1, -1.05, 9.4, 0.1, 'brass'); // brass tip plate under the arm
  det(-0.2, 7.85, -0.3, 0.2, 8.0, 0.3, 'iron'); // post foot plate
  kit.anchor('bell', X - 1.25, 9.35, Z + 0.0);
  // a crane-orange pennant on a slim pole at the north end of the ridge
  det(-0.05, 8.0, -2.55, 0.05, 9.5, -2.45, 'iron');
  det(0.05, 9.0, -2.53, 0.8, 9.45, -2.47, 'crane_orange');
  det(0.8, 9.1, -2.53, 1.0, 9.35, -2.47, 'crane_orange');

  // ------------------------------------------------------------ south face under the roof overhang: price board, lifebuoy
  // price board: timber frame, chalk-green board, brass title bar, white price lines, an orange tick each
  det(-1.85, 1.15, SZ, -0.15, 3.65, SZ + 0.2, 'timber');
  det(-1.7, 1.3, SZ + 0.2, -0.3, 3.5, SZ + 0.26, 'chalk_green');
  det(-1.55, 3.05, SZ + 0.26, -0.45, 3.35, SZ + 0.31, 'brass'); // title
  for (const [yy, w] of [[2.65, 1.0], [2.25, 0.8], [1.85, 0.95], [1.5, 0.6]]) {
    det(-1.55, yy, SZ + 0.26, -1.55 + w, yy + 0.2, SZ + 0.31, 'white');
    det(-0.65, yy, SZ + 0.26, -0.45, yy + 0.2, SZ + 0.31, 'crane_orange');
  }
  det(-1.7, 1.0, SZ + 0.1, -0.3, 1.15, SZ + 0.3, 'plank'); // chalk ledge
  // lifebuoy: a 3 x 3 ring of 0.45-block cells, corners white, edges orange, centre empty
  const cs = 0.45;
  const lx = 1.0 - cs * 1.5;
  const ly = 2.55 - cs * 1.5;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      if (i === 1 && j === 1) continue;
      const isCorner = (i === 0 || i === 2) && (j === 0 || j === 2);
      det(lx + i * cs, ly + j * cs, SZ, lx + (i + 1) * cs, ly + (j + 1) * cs, SZ + 0.16, isCorner ? 'white' : 'crane_orange');
    }
  }
  det(0.75, 3.05, SZ, 1.25, 3.2, SZ + 0.1, 'iron'); // hook plate
  det(0.97, 3.0 - 0.6, SZ, 1.03, 3.05, SZ + 0.04, 'rope'); // a cord from the hook down to the ring

  // north face: a small recessed vent, set back into the wall (nothing may stand proud of the footprint edge)
  for (const x of [-1, 0]) for (const y of [2, 3]) set(x, y, BZ0, 'air');
  det(-1.0, 2.0, BZ0 + 0.1, 1.0, 4.0, BZ0 + 0.2, 'ink');
  det(-1.0, 1.9, BZ0, 1.0, 2.0, BZ0 + 0.3, 'plank');
  det(-1.1, 2.0, BZ0, -1.0, 4.0, BZ0 + 0.3, 'plank');
  det(1.0, 2.0, BZ0, 1.1, 4.0, BZ0 + 0.3, 'plank');
  det(-1.0, 4.0, BZ0, 1.0, 4.1, BZ0 + 0.3, 'plank');
  for (let i = 0; i < 4; i++) det(-0.9 + i * 0.5, 2.0, BZ0 + 0.2, -0.8 + i * 0.5, 4.0, BZ0 + 0.28, 'plank_dark'); // louvres
  // south gable under the overhang: a small attic vent
  det(-0.45, 5.35, SZ, 0.45, 6.15, SZ + 0.14, 'timber');
  det(-0.33, 5.47, SZ + 0.14, 0.33, 6.03, SZ + 0.18, 'ink');

  // ------------------------------------------------------------ the one wall lantern, west wall, south end, under the awning
  det(-2.5, 2.7, 1.43, -2.0, 2.83, 1.57, 'iron'); // arm
  det(-2.55, 2.95, 1.43, -2.4, 3.05, 1.57, 'iron');
  kit.lantern(X - 2.4, 2.4, Z + 1.5);
  kit.anchor('lantern0', X - 2.4, 2.4, Z + 1.5);

  // ------------------------------------------------------------ east side: crate stack and a coil on a peg
  fill(2, 0, -2, 2, 0, -1, 'crate');
  fill(2, 1, -2, 2, 1, -2, 'crate_dark');
  fill(2, 0, 0, 2, 0, 0, 'crate_dark');
  det(2.0, 2.0, 1.0, 2.12, 3.0, 1.5, 'iron');
  det(2.0, 2.35, 0.6, 2.35, 3.1, 1.9, 'rope');

  // ------------------------------------------------------------ door anchor and the bell in rest pose
  kit.anchor('door', X - 3.7, 0, Z - 0.5);
  if (opts.parts !== false) drawParts(kit, at, [KIOSK_PARTS]);
}
