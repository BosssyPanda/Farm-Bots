// WINDMILL WORKS, option A: the Great Tower Mill, a 15 m brick tower mill with six indigo lattice sails.
// One block = 0.5 m. +z is SOUTH (toward the camera), +x EAST, y = 0 is the first course above the ground (ground top is y = -1).
// build(kit, at, opts): at = { x, z } is the block the footprint is centred on. The 12 x 12 footprint covers cells
// at.x-6 .. at.x+5 (same in z), i.e. the continuous range at.x-6 .. at.x+6. opts.parts === false leaves the movable parts out
// (the island plan does that and draws them itself from TOWER_PARTS); the picture tool draws them in their rest pose.
//
// STATIC, as built (measured by blocky/islands/windmill/towerCheck.mjs): 12 x 12 blocks (6 x 6 m), 30 blocks (15 m) to the top
// of the verdigris cap. Sails, hub, fantail, tail frame, clock hands and gears are movable-part data and are NOT in that box:
// the wheel reaches 8.5 m from the hub, the fantail frame 2.1 m behind the cap (see "Not met").
//   y 0-1     stone plinth, w12 (door recess on the south face, 4 wide)
//   y 2-6     brick w12, slit windows beside the door, quoins on the chamfers, lit windows east and west (y 3-5), belt course y 7
//   y 8-15    brick w10; the GEAR ROOM (open south face, x -3..2, y 9-12, depth 1 m, two brass gears inside, a lantern) ; lit window
//             north (y 10-12); slate band y 14-15; timber corbels y 15
//   y 16      plank gallery ring (w12, 1 m wide), rail y 17-18, 4 lit lanterns on the corner posts (y 18)
//   y 16-23   brick w8; brass clock 2 m wide on the south face (y 19-22), lit windows east and west (y 18-20), hoist door and beam north
//   y 24-29   cap: copper curb, verdigris rows, brass finial (top = y 30)
//
// ANCHORS, ABSOLUTE block coordinates (kit.anchor). Relative to at they are exactly the numbers below (add at.x, at.z):
//   hub          (0, 25, 6.8)    the wheel axis: centre of the hub, sail plane (z = 3.4 m)
//   clockCentre  (0, 21, 4.2)    centre of the dial, hands' pivot
//   gearRoom     (0, 11, 3.5)    middle of the gear room, in front of the gears
//   gearLamp     (0, 12.4, 4)    the lantern in the gear room
//   door         (0, 3, 6)       the middle of the door, flour puff comes out here
//   doorLamp0    (-1.35, 4.5, 5.5)  doorLamp1 (1.35, 4.5, 5.5)   the two lit lanterns under the porch lintel
//   galleryLamp0..3  (+-5.5, 18.45, +-5.5)  the lit corner lanterns of the gallery
//   hoist        (0, 19, -5.6)   hook point of the north hoist beam
//   fantailHub   (0, 24.6, -8.6) centre of the fantail
//
// MOVABLE PARTS: TOWER_PARTS = { height: 15, parts }, METRES, model origin = the centre of the footprint on the ground.
// Boxes [x0,y0,z0,x1,y1,z1,colour,emissive?] are relative to the part pivot; every edge on the 0.05 m lattice; boxes within one
// part never overlap (checked by towerCheck.mjs).
//   hub          pivot [0, 12.5, 3.4]   copper disc, brass boss, iron windshaft running back into the cap. Turns with the sails.
//   sail0..sail5 pivot [0, 12.5, 3.4]   one sail each, drawn pointing UP, 8.5 m from the hub centre (17 m tip to tip over two
//                                       opposite sails). Turn each part about the z axis (the wheel axis); sail k rests at
//                                       SAIL_REST[k] degrees (30 + k * 60, clockwise seen from the south) plus the wheel angle.
//                                       Lamp slots on the outer stile: SAIL_LAMPS (y of the box centres, local); boxes with the
//                                       emissive flag (the tip lamp) are lit at rest, the three brass housings light for Sail Lights.
//   fantail      pivot [0, 12.3, -4.3]  8 blades, wheel in the y-z plane (axis = x), 1.4 m radius. Turn about x.
//   tailFrame    pivot [0, 12.3, -4.3]  two timber beams carrying the fantail axle. Static.
//   clockHour    pivot [0, 10.5, 2.1]   hand drawn pointing UP; rests at CLOCK_REST.hour degrees (clockwise from 12). Turn about z.
//   clockMinute  pivot [0, 10.5, 2.1]   same, rests at CLOCK_REST.minute degrees.
//   gearA        pivot [-0.6, 5.5, 1.85]  big brass gear, 14 teeth, radius 0.9 m, axis z.
//   gearB        pivot [0.87, 5.5, 1.85]  small gear, 9 teeth, radius 0.57 m, meshes with gearA: turns the OTHER way, 14/9 as fast.
//
// Not met: the job gives the tower a 12 x 12 footprint; the fantail, its frame and the sails lie outside it (movable data, like the
// crane's jib). Everything solid that is built from blocks and details measures exactly 12 x 12 x 30.

import { Raster, splitDetails, drawModel, slab } from '../landmarkKit.mjs';

export const SAIL_REST = [30, 90, 150, 210, 270, 330];
export const CLOCK_REST = { hour: -55, minute: 60 };
export const HUB = [0, 12.5, 3.4];
export const SAIL_LAMPS = [4.4, 5.8, 7.0, 8.1]; // y of the lamp slots on each sail; the last is the lit tip lamp

// ---------------------------------------------------------------- movable parts
function makeSail() {
  const b = [];
  const W = 1.9; // width of the lattice frame, measured from the spar
  b.push([-0.14, 0.5, -0.12, 0.14, 8.4, 0.12, 'plank_dark']); // the spar
  b.push([-0.16, 8.4, -0.14, 0.16, 8.5, 0.14, 'brass']); // tip cap
  b.push([W - 0.1, 1.5, -0.12, W + 0.06, 8.4, 0, 'plank_dark']); // outer stile
  const rungs = [];
  for (let y = 1.5; y < 8.05; y += 0.5) rungs.push(Math.round(y * 100) / 100);
  for (const y of rungs) b.push([0.14, y, -0.12, W - 0.1, y + 0.1, 0, 'plank_dark']); // rungs behind the cloth
  b.push([0.14, 8.3, -0.12, W - 0.1, 8.4, 0, 'plank_dark']); // end rung
  // indigo cloth over the outer part, one panel between each pair of rungs, a cream leading edge on every panel
  for (let i = 0; i + 1 < rungs.length; i++) {
    if (rungs[i] < 2.4) continue;
    b.push([0.14, rungs[i] + 0.1, 0, W - 0.3, rungs[i + 1], 0.1, 'sail_indigo']);
    b.push([W - 0.3, rungs[i] + 0.1, 0, W - 0.1, rungs[i + 1], 0.1, 'brass']);
  }
  const last = rungs[rungs.length - 1];
  b.push([0.14, last + 0.1, 0, W - 0.3, 8.3, 0.1, 'sail_indigo']);
  b.push([W - 0.3, last + 0.1, 0, W - 0.1, 8.3, 0.1, 'brass']);
  // lamps on the outer stile: three brass housings (unlit) and a lit tip lamp
  SAIL_LAMPS.forEach((y, i) => {
    const lit = i === SAIL_LAMPS.length - 1;
    b.push([W + 0.06, y - 0.1, -0.1, W + 0.26, y + 0.1, 0.1, lit ? 'lantern' : 'brass'].concat(lit ? [1] : []));
  });
  b.push([W - 0.1, 1.4, -0.12, W + 0.06, 1.5, 0, 'brass']); // brass strap where the stile starts
  return b;
}

function makeHub() {
  const r = new Raster();
  const disc = (rad, z0, z1, c, e) => {
    const n = Math.round(rad / 0.05);
    for (let i = -n; i < n; i++)
      for (let j = -n; j < n; j++) {
        if (Math.hypot((i + 0.5) * 0.05, (j + 0.5) * 0.05) < rad) for (let k = Math.round(z0 / 0.05); k < Math.round(z1 / 0.05); k++) r.put(i, j, k, c, e);
      }
  };
  disc(0.3, 0.2, 0.5, 'brass'); // boss
  disc(0.65, -0.2, 0.2, 'copper'); // the hub disc
  r.box(-0.15, -0.15, -0.95, 0.15, 0.15, -0.2, 'iron'); // windshaft running back into the cap
  return r.boxes([0, 0, 0]);
}

function makeFantail() {
  // axis = x; blades in the y-z plane. u = z (back is negative), v = y.
  const r = new Raster();
  for (let k = 0; k < 8; k++) {
    const th = (k * Math.PI) / 4;
    const dz = Math.sin(th);
    const dy = Math.cos(th);
    const col = k % 2 ? 'flour' : 'sail_indigo';
    for (let t = 0.25; t < 1.4; t += 0.04)
      for (let w = -0.14; w <= 0.14; w += 0.04) {
        const z = dz * t + dy * w;
        const y = dy * t - dz * w;
        r.box(-0.05, y, z, 0.05, y + 0.05, z + 0.05, col);
      }
  }
  r.box(-0.14, -0.14, -0.14, 0.14, 0.14, 0.14, 'copper'); // hub
  r.box(-0.5, -0.05, -0.05, 0.5, 0.05, 0.05, 'iron'); // axle through to the frame
  return r.boxes([0, 0, 0]);
}

function makeTailFrame() {
  // pivot [0, 12.3, -4.3]; the cap's rear face is at z = -2.5 m, i.e. 1.8 m in front of the pivot
  return [
    [-0.55, -0.1, -0.1, -0.45, 0.1, 1.8, 'timber'], // west beam
    [0.45, -0.1, -0.1, 0.55, 0.1, 1.8, 'timber'], // east beam
    [-0.45, -0.1, 1.4, 0.45, 0.05, 1.5, 'timber'], // cross tie
    [-0.55, -0.25, -0.1, -0.45, -0.1, 0.1, 'iron'], // bearing under each beam end
    [0.45, -0.25, -0.1, 0.55, -0.1, 0.1, 'iron'],
  ];
}

function makeClockHand(len, wid, c) {
  return [[-wid / 2, 0, 0, wid / 2, len, 0.05, c]];
}

function makeGear(R, teeth, phase, z0, z1) {
  // phase = angle of the centre of one tooth (radians, from +x, counter-clockwise seen from +z)
  const r = new Raster();
  const n = Math.ceil(R / 0.05) + 1;
  const step = (Math.PI * 2) / teeth;
  const spoke = (Math.PI * 2) / 5;
  for (let i = -n; i < n; i++)
    for (let j = -n; j < n; j++) {
      const x = (i + 0.5) * 0.05;
      const y = (j + 0.5) * 0.05;
      const d = Math.hypot(x, y);
      if (d >= R) continue;
      const a = Math.atan2(y, x);
      let c = null;
      if (d < 0.12) c = 'copper'; // hub boss
      else if (d >= R - 0.1) {
        const t = (((a - phase) / step) % 1 + 1) % 1;
        if (Math.min(t, 1 - t) > 0.28) continue; // the gap between two teeth
        c = 'brass';
      } else if (d >= R - 0.2) c = 'brass'; // rim
      else {
        const u = ((a % spoke) + spoke) % spoke;
        if (d * Math.sin(Math.min(u, spoke - u)) < 0.05) c = 'brass'; // five spokes
      }
      if (c) for (let k = Math.round(z0 / 0.05); k < Math.round(z1 / 0.05); k++) r.put(i, j, k, c, 0);
    }
  return r.boxes([0, 0, 0]);
}

const PIV = {
  hub: HUB,
  fantail: [0, 12.3, -4.3],
  tailFrame: [0, 12.3, -4.3],
  clockHour: [0, 10.5, 2.1],
  clockMinute: [0, 10.5, 2.1],
  gearA: [-0.6, 5.5, 1.85],
  gearB: [0.87, 5.5, 1.85],
};

function makeParts() {
  const parts = { hub: { pivot: PIV.hub, boxes: makeHub() } };
  for (let k = 0; k < 6; k++) parts[`sail${k}`] = { pivot: PIV.hub, boxes: makeSail() };
  parts.fantail = { pivot: PIV.fantail, boxes: makeFantail() };
  parts.tailFrame = { pivot: PIV.tailFrame, boxes: makeTailFrame() };
  parts.clockHour = { pivot: PIV.clockHour, boxes: makeClockHand(0.5, 0.12, 'ink') };
  parts.clockMinute = { pivot: PIV.clockMinute, boxes: makeClockHand(0.8, 0.08, 'ink') };
  // gear teeth: A has a tooth gap at angle 0 (toward B), B has a gap at 180 degrees (toward A)
  parts.gearA = { pivot: PIV.gearA, boxes: makeGear(0.9, 14, Math.PI / 14, 0, 0.2) };
  parts.gearB = { pivot: PIV.gearB, boxes: makeGear(0.57, 9, Math.PI - Math.PI / 9, 0, 0.2) };
  return parts;
}

export const TOWER_PARTS = { height: 15, parts: makeParts() };
export function towerModel() {
  return JSON.parse(JSON.stringify(TOWER_PARTS));
}
const REST = {};
SAIL_REST.forEach((deg, k) => (REST[`sail${k}`] = { axis: 'z', deg }));
REST.clockHour = { axis: 'z', deg: CLOCK_REST.hour };
REST.clockMinute = { axis: 'z', deg: CLOCK_REST.minute };

// ---------------------------------------------------------------- the static tower
export function build(rawKit, at, opts = {}) {
  const kit = splitDetails(rawKit);
  const ax = at.x;
  const az = at.z;
  const S = (x, y, z, c) => kit.set(ax + x, y, az + z, c);
  const F = (x0, y0, z0, x1, y1, z1, c) => kit.fill(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c);
  const D = (x0, y0, z0, x1, y1, z1, c, o) => kit.detail(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c, o);
  const SL = (y, w, k, c, hole) => slab(kit, ax, az, y, w, k, c, hole);

  // A wall face. dir: 'S' | 'N' | 'E' | 'W'; w = the section's width; rec = how many cells the plane is set back.
  // u runs along the face (x for S and N, z for E and W). cell(u, y, c) sets the block in the plane's row;
  // box(u0, y0, u1, y1, d0, d1, c, o) is a free box d blocks out from the plane.
  const face = (dir, w, rec = 0) => {
    const h = w / 2;
    const alongX = dir === 'S' || dir === 'N';
    const out = dir === 'S' || dir === 'E' ? 1 : -1;
    const row = (out > 0 ? h - 1 : -h) - out * rec;
    const plane = (out > 0 ? h : -h) - out * rec;
    return {
      cell: (u, y, c) => (alongX ? S(u, y, row, c) : S(row, y, u, c)),
      box: (u0, y0, u1, y1, d0, d1, c, o) => {
        const a = plane + out * d0;
        const b = plane + out * d1;
        if (alongX) D(u0, y0, Math.min(a, b), u1, y1, Math.max(a, b), c, o);
        else D(Math.min(a, b), y0, u0, Math.max(a, b), y1, u1, c, o);
      },
    };
  };
  // quoins: the cells next to a chamfered corner alternate brick and cream
  const quoins = (y0, y1, w, c) => {
    const h = w / 2;
    for (let y = y0; y <= y1; y++) {
      if ((y & 1) === 0) continue;
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          S(sx > 0 ? h - 2 : -h + 1, y, sz > 0 ? h - 1 : -h, c);
          S(sx > 0 ? h - 1 : -h, y, sz > 0 ? h - 2 : -h + 1, c);
        }
    }
  };

  // ---- plinth and the brick shaft (three widths, a ledge at each step)
  SL(0, 12, 1, 'stone');
  SL(1, 12, 1, 'stone');
  for (let y = 2; y <= 6; y++) SL(y, 12, 1, 'brick');
  SL(7, 12, 1, 'stone'); // belt course
  for (let y = 8; y <= 15; y++) SL(y, 10, 1, 'brick');
  SL(16, 12, 0, 'plank_dark'); // gallery floor, square: the full 12 x 12
  for (let y = 16; y <= 23; y++) SL(y, 8, 1, 'brick');
  quoins(2, 6, 12, 'cream');
  quoins(8, 13, 10, 'cream');
  quoins(17, 22, 8, 'cream');
  // slate band under the gallery, and a stone cornice course under the cap
  SL(14, 10, 1, 'roof_slate');
  SL(15, 10, 1, 'roof_slate_cap');
  SL(23, 8, 1, 'stone');
  // corbels carrying the gallery: timber blocks in the overhang
  for (const t of [-4, -1, 0, 3]) {
    S(t, 15, 5, 'timber');
    S(t, 15, -6, 'timber');
    S(5, 15, t, 'timber');
    S(-6, 15, t, 'timber');
  }
  // ---- gallery rail: posts every second cell round the square ring, two rails, four lit corner lanterns
  for (let t = -6; t <= 5; t++) {
    if (t % 2 !== 0 && t !== 5) continue;
    S(t, 17, 5, 'timber');
    S(t, 17, -6, 'timber');
    S(5, 17, t, 'timber');
    S(-6, 17, t, 'timber');
  }
  for (const y0 of [17.55, 17.1]) {
    const y1 = y0 + (y0 > 17.3 ? 0.3 : 0.15);
    D(-5.5, y0, 5.4, 5.5, y1, 5.6, 'plank_dark');
    D(-5.5, y0, -5.6, 5.5, y1, -5.4, 'plank_dark');
    D(5.4, y0, -5.5, 5.6, y1, 5.5, 'plank_dark');
    D(-5.6, y0, -5.5, -5.4, y1, 5.5, 'plank_dark');
  }
  for (const [x, z] of [[-5.5, -5.5], [5.5, -5.5], [-5.5, 5.5], [5.5, 5.5]]) kit.lantern(ax + x, 18.45, az + z);

  // ---- the south side: porch, door, slit windows
  F(-2, 0, 5, 1, 4, 5, 'air'); // door recess one block deep
  for (let y = 0; y <= 4; y++) for (let x = -2; x <= 1; x++) S(x, y, 4, 'sail_indigo'); // the door, painted indigo
  for (let y = 0; y <= 5; y++) {
    S(-3, y, 5, 'cream');
    S(2, y, 5, 'cream');
  }
  for (let x = -2; x <= 1; x++) S(x, 5, 5, 'cream'); // lintel
  F(-2, 0, 5, 1, 0, 5, 'flagstone'); // threshold
  D(-2, 1.4, 4.9, 2, 1.55, 5, 'iron'); // door straps
  D(-2, 3.4, 4.9, 2, 3.55, 5, 'iron');
  D(-0.08, 0.0, 4.85, 0.08, 5, 4.95, 'plank_dark'); // centre stile
  D(0.25, 2.1, 4.8, 0.5, 2.35, 4.9, 'brass'); // knobs
  D(-0.5, 2.1, 4.8, -0.25, 2.35, 4.9, 'brass');
  // copper canopy over the porch (stays inside the footprint) on timber brackets
  D(-3.5, 6.0, 5.3, 3.5, 6.3, 6, 'copper');
  D(-3.2, 5.6, 5.5, -2.9, 6, 5.8, 'timber');
  D(2.9, 5.6, 5.5, 3.2, 6, 5.8, 'timber');
  kit.lantern(ax - 1.35, 4.5, az + 5.5);
  kit.lantern(ax + 1.35, 4.5, az + 5.5);
  // slit windows flanking the porch (dark), stone sill and cream lintel
  for (const x of [-4, 3]) {
    F(x, 3, 5, x, 5, 5, 'ink');
    S(x, 2, 5, 'stone');
    S(x, 6, 5, 'cream');
  }

  // ---- windows: 2 wide, 3 tall, painted shutters on the cells beside them. On the 12-wide base they are set back one cell.
  const window2 = (dir, w, u, y, lit) => {
    const rec = w === 12 ? 1 : 0;
    const f0 = face(dir, w, 0);
    const f = face(dir, w, rec);
    if (rec) for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) f0.cell(u + i, y + j, 'air');
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) f.cell(u + i, y + j, lit ? 'window' : 'sail_indigo');
    for (let j = 0; j < 3; j++) {
      f0.cell(u - 1, y + j, 'sail_indigo');
      f0.cell(u + 2, y + j, 'sail_indigo');
    }
    if (rec) {
      for (let i = 0; i < 2; i++) {
        f0.cell(u + i, y + 3, 'cream');
        f0.cell(u + i, y - 1, 'stone');
      }
    } else {
      f.box(u - 0.2, y - 0.3, u + 2.2, y, 0, 0.35, 'stone'); // sill
      f.box(u - 0.2, y + 3, u + 2.2, y + 3.4, 0, 0.35, 'cream'); // lintel
    }
    if (lit) {
      f.box(u + 0.95, y, u + 1.05, y + 3, 0.02, 0.1, 'timber'); // mullion and transom
      f.box(u, y + 1.45, u + 2, y + 1.55, 0.02, 0.1, 'timber');
    }
  };
  window2('E', 12, -1, 3, true);
  window2('W', 12, -1, 3, true);
  window2('E', 8, -1, 18, true);
  window2('W', 8, -1, 18, true);
  window2('N', 10, -1, 10, true);
  // closed shuttered windows to finish the east and west faces of the middle tier
  window2('E', 10, -1, 9, false);
  window2('W', 10, -1, 9, false);

  // ---- the gear room: the south face of the middle tier is open, two brass gears turn inside
  const s10 = face('S', 10);
  F(-3, 9, 3, 2, 12, 4, 'air');
  F(-3, 9, 2, 2, 12, 2, 'coal'); // back wall of the room
  F(-3, 11, 2, 2, 12, 2, 'window'); // a lit band across the back wall: the gears turn against it
  F(-3, 8, 3, 2, 8, 4, 'plank_dark'); // floor
  F(-3, 13, 3, 2, 13, 4, 'plank_dark'); // ceiling under the lintel
  for (let y = 9; y <= 13; y++) {
    S(-4, y, 4, 'cream');
    S(3, y, 4, 'cream');
  }
  s10.box(-4.2, 7.75, 4.2, 8.0, 0, 0.35, 'copper'); // sill ledge
  s10.box(-4.2, 13.2, 4.2, 13.5, 0, 0.35, 'cream'); // lintel cap
  s10.box(-3.05, 9, -2.9, 13, 0, 0.12, 'brass'); // brass frame strips
  s10.box(2.9, 9, 3.05, 13, 0, 0.12, 'brass');
  D(1.65, 9, 3.15, 1.85, 13, 3.55, 'iron'); // the vertical shaft behind gear B
  kit.lantern(ax + 0, 12.5, az + 3.5); // the gear room lantern, hung from the ceiling
  kit.light(ax, 11, az + 4.2, 14);

  // ---- the clock: 2 m dial on the south face of the top tier, brass rim, ink ticks (the hands are movable parts)
  const s8 = face('S', 8);
  for (let x = -2; x <= 1; x++) for (let y = 19; y <= 22; y++) s8.cell(x, y, 'cream');
  s8.box(-2.2, 18.8, 2.2, 19.0, 0, 0.3, 'brass'); // rim, bottom
  s8.box(-2.2, 23.0, 2.2, 23.2, 0, 0.3, 'brass'); // top
  s8.box(-2.2, 19, -2.0, 23, 0, 0.3, 'brass');
  s8.box(2.0, 19, 2.2, 23, 0, 0.3, 'brass');
  for (let h = 0; h < 12; h++) {
    const a = (h * Math.PI) / 6;
    const cx = Math.sin(a) * 1.55;
    const cy = 21 + Math.cos(a) * 1.55;
    const sz = h % 3 === 0 ? 0.16 : 0.08;
    s8.box(cx - sz, cy - sz, cx + sz, cy + sz, 0, 0.05, 'ink');
  }
  s8.box(-0.15, 20.85, 0.15, 21.15, 0.05, 0.2, 'brass'); // centre boss

  // ---- the north side: loading door, hoist beam, rope, hook; a door at the foot
  const n8 = face('N', 8);
  for (let x = -1; x <= 0; x++) for (let y = 17; y <= 19; y++) n8.cell(x, y, 'door');
  n8.box(-1.2, 16.8, 1.2, 17, 0, 0.3, 'stone');
  n8.box(-1.2, 20, 1.2, 20.3, 0, 0.3, 'cream');
  n8.box(-0.05, 17, 0.05, 20, 0, 0.1, 'plank_dark');
  D(-0.15, 20.35, -5.95, 0.15, 20.65, -4.0, 'timber'); // hoist beam
  D(-0.15, 20.65, -5.95, 0.15, 21.0, -5.65, 'iron'); // pulley block
  D(-0.04, 18.7, -5.85, 0.04, 20.35, -5.75, 'rope'); // rope down
  D(-0.15, 18.4, -5.9, 0.15, 18.7, -5.7, 'brass'); // hook block
  D(-0.15, 20.65, -4.6, 0.15, 21.2, -4.0, 'timber'); // brace to the wall
  const n12 = face('N', 12, 1);
  const n12s = face('N', 12, 0);
  for (let x = -1; x <= 0; x++) for (let y = 2; y <= 4; y++) n12s.cell(x, y, 'air');
  for (let x = -1; x <= 0; x++) for (let y = 2; y <= 4; y++) n12.cell(x, y, 'sail_indigo');
  for (let y = 2; y <= 4; y++) {
    n12s.cell(-2, y, 'cream');
    n12s.cell(1, y, 'cream');
  }
  for (let x = -1; x <= 0; x++) n12s.cell(x, 5, 'cream');
  n12.box(-1, 3.0, 1, 3.1, 0, 0.1, 'iron');

  // ---- the cap: copper curb, verdigris rows, brass finial (top of the finial = y 30)
  SL(24, 10, 2, 'copper');
  SL(25, 10, 3, 'verdigris');
  SL(26, 8, 3, 'verdigris');
  SL(27, 6, 2, 'verdigris');
  SL(28, 4, 1, 'verdigris');
  SL(29, 2, 0, 'brass');
  // ---- anchors
  kit.anchor('hub', ax + 0, 25, az + 6.8);
  kit.anchor('clockCentre', ax + 0, 21, az + 4.2);
  kit.anchor('gearRoom', ax + 0, 11, az + 3.5);
  kit.anchor('gearLamp', ax + 0, 12.4, az + 4);
  kit.anchor('door', ax + 0, 3, az + 6);
  kit.anchor('doorLamp0', ax - 1.35, 4.5, az + 5.5);
  kit.anchor('doorLamp1', ax + 1.35, 4.5, az + 5.5);
  [[-5.5, -5.5], [5.5, -5.5], [-5.5, 5.5], [5.5, 5.5]].forEach(([x, z], i) => kit.anchor(`galleryLamp${i}`, ax + x, 18.45, az + z));
  kit.anchor('hoist', ax + 0, 19, az - 5.6);
  kit.anchor('fantailHub', ax + 0, 24.6, az - 8.6);
  kit.count('towermill');

  if (opts.parts !== false) drawModel(rawKit, { x: ax, z: az }, TOWER_PARTS, REST);
}
