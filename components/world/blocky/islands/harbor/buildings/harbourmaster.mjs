// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/buildings/harbourmaster.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The Harbourmaster's House of Harbor Warehouse (island 3). Measured figures: see the MEASURED block at the end of this header.
//
// 12 blocks wide (x) by 10 deep (z); ridge 12 blocks (y 0..11); the brick chimney reaches 14 (allowed by the job).
// FRONT = EAST (toward the stage and the pier); the SOUTH face is the second finished face.
// One block is half a metre. y = 0 is the first course above the ground. +z is south, +x is east.
// `at` = { x, z } is the block the footprint is centred on: cells at.x-6 .. at.x+5 and at.z-5 .. at.z+4.
//
// Layout (cell numbers relative to at):
//   walls x -5..3, z -4..3 : pier_stone ground storey y0..3, timber beam course y4, plaster_blue upper storey y5..7.
//   roof overhang one cell all round (x -6..5, z -5..4), 45 degree slate roof, eave y7, ridge y11 (cells z -1,0).
//   east porch x 4..5: a veranda under the BALCONY (deck y4, rail y5..6); the roof covers both.
//   flag mast at the NE corner cell (x 5, z -5).
//
// ANCHORS (set absolute with kit.anchor; the list below is RELATIVE to at, blocks, [x, y, z]):
//   door      [4.5, 0, 0]       on the porch floor in front of the ground door
//   balcony   [5.0, 5.0, 0]     centre of the balcony floor (top surface)
//   mastTip   [5.5, 16.0, -4.5] top of the flag mast
//   flag0     [5.8, 15.5, -4.5] pivot (top edge of the cloth, at the halyard) of flag0, teal
//   flag1     [5.8, 11.0, -4.5] orange
//   flag2     [5.8, 6.5, -4.5]  white with navy cross
//   flag3     [5.8, 2.0, -4.5]  mustard
//   lantern0  [4.55, 2.7, -1.55]  ground wall lantern beside the door (centre of the glass)
//   lantern1  [4.55, 6.4, 2.5]    balcony wall lantern
//   chimney   [-3.0, 14.0, 0.0]   top of the chimney pots (smoke)
//   perch     [5.5, 12.0, 0.0]    east end of the ridge, where a gull stands
//
// MOVABLE PARTS (plain data, METRES): FLAG_PARTS = { height: 8.0, parts: { flag0..flag3 } }  (flagModel() returns a fresh copy)
//   model origin = the foot of the mast on the ground (centre of the mast cell: rel [5.5, 0, -4.5] blocks from at).
//   +x of the model = east (the way the flags stream), +z = the model's front, y up.
//   flagN pivot = [0.15, top, 0] metres, on the halyard at the mast edge, at the top edge of the cloth:
//     flag0 top 7.75 m, flag1 5.5 m, flag2 3.25 m, flag3 1.0 m. Boxes are relative to the pivot: x 0..1.0 (east),
//     y -0.75..0 (hanging), z +-0.025. Each flag is 2 x 1.5 blocks; the 3-block gap lies between one flag's bottom
//     and the next flag's top. Boxes inside one part never overlap.
//   Nothing else moves. build(kit, at, opts) draws the flags at rest unless opts.parts === false
//   (the rest pose is drawn box by box, not through a cell map, because the boxes never overlap).
//
// Flags and yard-arm tips reach 2 blocks east of the footprint (x up to +7.8); the solid body does not.
// MEASURED (script blocky/islands/harbor/measure-harbourmaster.mjs): see the report.

const DET_MAX = 1.2; // longer free boxes are cut into 1-block pieces so the picture tool sorts them right
function splitDetails(rawKit) {
  const kit = Object.create(rawKit);
  kit.detail = (x0, y0, z0, x1, y1, z1, color, opts = {}) => {
    const e = [Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)];
    const m = Math.max(...e);
    if (m <= DET_MAX) return rawKit.detail(x0, y0, z0, x1, y1, z1, color, opts);
    const lo = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)];
    const hi = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
    const axis = e.indexOf(m);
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

// ================================================================= FLAGS (data, metres)
const flagBoxes = {
  teal: () => [[0, -0.75, -0.025, 1.0, 0, 0.025, 'container_teal']],
  orange: () => [[0, -0.75, -0.025, 1.0, 0, 0.025, 'crane_orange']],
  mustard: () => [[0, -0.75, -0.025, 1.0, 0, 0.025, 'container_mustard']],
  // white with a navy cross: four white quarters and three navy bars, none overlapping
  cross: () => [
    [0, -0.3, -0.025, 0.4, 0, 0.025, 'white'],
    [0.6, -0.3, -0.025, 1.0, 0, 0.025, 'white'],
    [0, -0.75, -0.025, 0.4, -0.45, 0.025, 'white'],
    [0.6, -0.75, -0.025, 1.0, -0.45, 0.025, 'white'],
    [0.4, -0.75, -0.025, 0.6, 0, 0.025, 'container_navy'],
    [0, -0.45, -0.025, 0.4, -0.3, 0.025, 'container_navy'],
    [0.6, -0.45, -0.025, 1.0, -0.3, 0.025, 'container_navy'],
  ],
};
const MAST_EDGE = 0.15; // metres from the mast axis to the halyard
const flagPart = (top, boxes) => ({ pivot: [MAST_EDGE, top, 0], boxes });

export const FLAG_PARTS = {
  height: 8.0,
  parts: {
    flag0: flagPart(7.75, flagBoxes.teal()),
    flag1: flagPart(5.5, flagBoxes.orange()),
    flag2: flagPart(3.25, flagBoxes.cross()),
    flag3: flagPart(1.0, flagBoxes.mustard()),
  },
};
export const flagModel = () => JSON.parse(JSON.stringify(FLAG_PARTS));

// Mast foot, in blocks from `at` (centre of the NE corner cell).
const MAST = { x: 5.5, z: -4.5 };

// ================================================================= BUILD
export function build(rawKit, at, opts = {}) {
  const kit = splitDetails(rawKit);
  const ax = at.x;
  const az = at.z;
  const fill = (x0, y0, z0, x1, y1, z1, c) => kit.fill(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c);
  const set = (x, y, z, c) => kit.set(ax + x, y, az + z, c);
  const add = (x, y, z, c) => kit.add(ax + x, y, az + z, c);
  const det = (x0, y0, z0, x1, y1, z1, c, o) => kit.detail(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c, o);
  const bit = (x, y, z, sx, sy, sz, c, s = 1) => kit.bit(ax + x, y, az + z, sx, sy, sz, c, s);

  // ---- wall-face helpers. Walls: x -5..3, z -4..3. k = depth into the wall (0 = the outer cell).
  const cellAt = (side, u, y, k) => (side === 'S' ? [u, y, 3 - k] : side === 'N' ? [u, y, -4 + k] : side === 'E' ? [3 - k, y, u] : [-5 + k, y, u]);
  const put = (side, u, y, k, c) => {
    const [x, yy, z] = cellAt(side, u, y, k);
    set(x, yy, z, c);
  };
  // a free box on a wall face: o = distance out of the face plane (negative = into the wall), u along the wall
  const bo = (side, u0, y0, o0, u1, y1, o1, c, opt) => {
    if (side === 'S') det(u0, y0, 4 + o0, u1, y1, 4 + o1, c, opt);
    else if (side === 'N') det(u0, y0, -4 - o1, u1, y1, -4 - o0, c, opt);
    else if (side === 'E') det(4 + o0, y0, u0, 4 + o1, y1, u1, c, opt);
    else det(-5 - o1, y0, u0, -5 - o0, y1, u1, c, opt);
  };
  const facePt = (side, u, o) => (side === 'S' ? [u, 4 + o] : side === 'N' ? [u, -4 - o] : side === 'E' ? [4 + o, u] : [-5 - o, u]);

  // A window box: timber trough, dark leaves, cream flowers, a few leaves trailing over the front.
  const planter = (side, u0, u1, y, o0 = 0.05, o1 = 0.55) => {
    bo(side, u0, y, o0, u1, y + 0.4, o1, 'plank_dark');
    bo(side, u0 - 0.04, y + 0.12, o0 - 0.04, u1 + 0.04, y + 0.2, o1 + 0.04, 'iron');
    const n = Math.max(2, Math.floor((u1 - u0) / 0.45));
    for (let i = 0; i < n; i++) {
      const u = u0 + 0.2 + (i * (u1 - u0 - 0.4)) / (n - 1);
      const [px, pz] = facePt(side, u, (o0 + o1) / 2);
      bit(px, y + 0.4, pz, 0.42, 0.3, 0.38, 'leaf_dark');
      bit(px + (i % 2 ? 0.05 : -0.05), y + 0.64, pz, 0.24, 0.22, 0.24, 'flower_cream');
      const [qx, qz] = facePt(side, u + 0.1, o1 + 0.12);
      bit(qx, y + 0.16, qz, 0.16, 0.26, 0.1, 'leaf_dark');
    }
  };

  // A window w x h, set one block into the wall: lit glass, cream frame, mullion + transom, sill and head, shutters, box.
  const opening = (side, u, y, o = {}) => {
    const { w = 2, h = 2, shutters = null, box = false, trim = 'cream', sillC = 'cream', headC = 'cream' } = o;
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++) {
        put(side, u + i, y + j, 0, 'air');
        put(side, u + i, y + j, 1, 'window');
      }
    bo(side, u, y, -1, u + 0.2, y + h, 0, trim);
    bo(side, u + w - 0.2, y, -1, u + w, y + h, 0, trim);
    if (w >= 2) bo(side, u + w / 2 - 0.1, y, -1, u + w / 2 + 0.1, y + h, -0.45, trim);
    if (h >= 2) bo(side, u, y + h / 2 - 0.1, -1, u + w, y + h / 2 + 0.1, -0.45, trim);
    bo(side, u - 0.15, y + h, -0.1, u + w + 0.15, y + h + 0.25, 0.28, headC);
    if (!box) bo(side, u - 0.25, y - 0.25, -0.05, u + w + 0.25, y, 0.4, sillC);
    else bo(side, u - 0.2, y - 0.12, -0.05, u + w + 0.2, y, 0.62, sillC);
    if (shutters) {
      const sw = 0.48;
      for (const [a, b] of [[u - sw, u - 0.02], [u + w + 0.02, u + w + sw]]) {
        bo(side, a, y, 0, b, y + h, 0.2, shutters);
        for (let s = 1; s < h * 2; s++) bo(side, a + 0.06, y + s * 0.5 - 0.03, 0.2, b - 0.06, y + s * 0.5 + 0.03, 0.26, 'ink');
      }
    }
    if (box) planter(side, u - 0.15, u + w + 0.15, y - 0.52);
  };

  // ------------------------------------------------------------ ground: porch floor, body, plinth, quoins, beam, upper storey
  fill(4, -1, -5, 5, -1, 4, 'wet_plank'); // the porch deck (top of y = -1)
  fill(-5, 0, -4, 3, 3, 3, 'pier_stone');
  fill(-5, 4, -4, 3, 4, 3, 'timber'); // beam course = the floor between the storeys
  fill(-5, 5, -4, 3, 7, 3, 'plaster_blue');
  for (let x = -5; x <= 3; x++) for (const z of [-4, 3]) set(x, 0, z, 'rock'); // plinth course
  for (let z = -4; z <= 3; z++) for (const x of [-5, 3]) set(x, 0, z, 'rock');
  // corner quoins: long-and-short, alternating up the stone
  for (const [cx, cz, sx, sz] of [[-5, -4, 1, 1], [3, -4, -1, 1], [-5, 3, 1, -1], [3, 3, -1, -1]]) {
    for (const y of [1, 3]) {
      set(cx, y, cz, 'flagstone');
      set(cx + (y === 1 ? sx : 0), y, cz + (y === 3 ? sz : 0), 'flagstone');
    }
    set(cx + sx, 2, cz, 'flagstone');
    set(cx, 2, cz + sz, 'flagstone');
  }
  // timber corner posts on the plaster storey
  for (const [x, z] of [[-5, -4], [-5, 3], [3, -4], [3, 3]]) fill(x, 5, z, x, 7, z, 'timber');
  // the beam stands proud of the walls on S, N, W; a stone drip course sits under it
  bo('S', -5.25, 4, 0, 4.25, 5, 0.2, 'timber');
  bo('N', -5.25, 4, 0, 4.25, 5, 0.2, 'timber');
  bo('W', -4.25, 4, 0, 4.25, 5, 0.2, 'timber');
  bo('S', -5.15, 3.65, 0, 4.15, 4, 0.12, 'flagstone');
  bo('N', -5.15, 3.65, 0, 4.15, 4, 0.12, 'flagstone');
  bo('W', -4.15, 3.65, 0, 4.15, 4, 0.12, 'flagstone');

  // ------------------------------------------------------------ roof
  const hOf = (z) => 7 + Math.min(Math.min(z + 5, 4 - z), 4);
  for (let z = -5; z <= 4; z++) {
    const d = Math.min(z + 5, 4 - z);
    const h = hOf(z);
    for (let x = -6; x <= 5; x++) {
      if (d === 0 && x > -6 && x < 5) continue; // the eave rows are thin slabs (details), drawn below
      if (x === 5 && z === -5) continue; // the mast stands here
      const edge = d === 0 || x === -6 || x === 5;
      set(x, h, z, d === 4 || edge ? 'roof_slate_cap' : d === 2 ? 'pigeon_dark' : 'roof_slate');
      if (d > 0) add(x, h - 1, z, 'roof_slate');
      else if (x === -6 || x === 5) add(x, h - 1, z, 'roof_slate_cap');
    }
  }
  // eave: a half-block slab, raised so that it does not hide the upper windows from the game camera
  for (const [z0, z1] of [[-5, -4], [4, 5]])
    for (let x = -5; x <= 4; x++) {
      if (z0 === 4 && x >= -2 && x <= 1) continue; // the dormer wall comes down here
      det(x, 7.5, z0, x + 1, 8.0, z1, 'roof_slate_cap');
    }
  // gable triangles on the plaster storey, lit attic window west, lit transom east
  for (let z = -4; z <= 3; z++) for (let y = 8; y <= hOf(z) - 2; y++) for (const x of [-5, 3]) set(x, y, z, 'plaster_blue');
  for (const z of [-1, 0]) {
    set(-5, 8, z, 'window');
    set(3, 8, z, 'window');
  }
  bo('W', -1.15, 7.85, -0.05, 1.15, 8.0, 0.25, 'cream');
  bo('W', -1.15, 9.0, -0.05, 1.15, 9.2, 0.25, 'cream');
  bo('W', -0.1, 8.0, -0.3, 0.1, 9.0, 0.0, 'cream');
  bo('W', -1.15, 8.0, -0.05, -1.0, 9.0, 0.2, 'cream');
  bo('W', 1.0, 8.0, -0.05, 1.15, 9.0, 0.2, 'cream');
  // two roof vents on the south slope (slope cell z 1 tops out at y 11), a skylight on the north slope (cell z -3, top y 10)
  det(-4.95, 11.0, 1.2, -4.25, 11.55, 1.85, 'iron');
  det(-5.05, 11.55, 1.1, -4.15, 11.75, 1.95, 'roof_slate_cap');
  det(1.9, 11.0, 1.25, 2.55, 11.5, 1.85, 'iron');
  det(1.8, 11.5, 1.15, 2.65, 11.7, 1.95, 'roof_slate_cap');
  for (const x of [-1, 0]) set(x, 9, -3, 'window');
  det(-1.2, 10.0, -3.15, 1.2, 10.2, -2.85, 'timber');
  det(-1.2, 10.0, -2.15, 1.2, 10.2, -1.85, 'timber');
  det(-1.2, 10.0, -3.0, -1.0, 10.3, -2.0, 'timber');
  det(1.0, 10.0, -3.0, 1.2, 10.3, -2.0, 'timber');
  det(-0.08, 10.0, -3.0, 0.08, 10.3, -2.0, 'timber');

  // ------------------------------------------------------------ dormer on the south slope (x -2..1), a lit 2x2 window
  for (let x = -2; x <= 1; x++) {
    for (const y of [8, 9]) set(x, y, 3, 'plaster_blue');
  }
  for (const x of [-1, 0]) for (const y of [8, 9]) set(x, y, 3, 'window');
  for (const x of [-2, 1]) for (const y of [8, 9]) set(x, y, 3, 'timber');
  for (const x of [-1, 0]) set(x, 10, 3, 'plaster_blue');
  for (let z = 1; z <= 3; z++) {
    for (const x of [-2, 1]) set(x, 10, z, 'roof_slate');
    for (const x of [-1, 0]) {
      set(x, 11, z, 'roof_slate_cap');
      if (z < 3) add(x, 10, z, 'roof_slate');
    }
  }
  bo('S', -1.0, 7.8, -0.05, 1.0, 8.0, 0.3, 'cream');
  bo('S', -1.0, 9.95, -0.05, 1.0, 10.0, 0.25, 'cream');
  bo('S', -0.1, 8.0, -0.45, 0.1, 10.0, 0.0, 'cream');
  bo('S', -1.0, 8.0, -0.45, -0.85, 10.0, 0.0, 'cream');
  bo('S', 0.85, 8.0, -0.45, 1.0, 10.0, 0.0, 'cream');
  bo('S', -0.95, 8.95, -0.45, 0.95, 9.1, 0.0, 'cream');
  planter('S', -0.95, 0.95, 7.3, 0.05, 0.5);

  // ------------------------------------------------------------ chimney: brick on the ridge, stone cap, two flue pots (top 14.0)
  for (const x of [-4, -3]) for (const z of [-1, 0]) for (const y of [11, 12]) set(x, y, z, 'brick');
  det(-4.14, 13.0, -1.14, -1.86, 13.4, 1.14, 'pier_stone');
  det(-3.75, 13.4, -0.75, -3.25, 14.0, -0.25, 'iron');
  det(-2.75, 13.4, 0.25, -2.25, 14.0, 0.75, 'iron');

  // ------------------------------------------------------------ SOUTH face
  opening('S', -4, 1, { w: 2, h: 2, box: true, sillC: 'flagstone', headC: 'flagstone' });
  opening('S', -1, 1, { w: 2, h: 2, box: true, sillC: 'flagstone', headC: 'flagstone' });
  for (const u of [-4, -1, 2]) opening('S', u, 5, { w: 2, h: 2, box: true, shutters: 'container_teal' });
  // lifebuoy (oxblood corners, white sides) on a rope loop
  {
    const cx = 2.5;
    const cy = 2.2;
    const R = (u0, y0, u1, y1, c) => bo('S', u0, y0, 0.1, u1, y1, 0.32, c);
    for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) R(cx + (a < 0 ? -0.9 : 0.45), cy + (b < 0 ? -0.9 : 0.45), cx + (a < 0 ? -0.45 : 0.9), cy + (b < 0 ? -0.45 : 0.9), 'container_oxblood');
    R(cx - 0.45, cy + 0.45, cx + 0.45, cy + 0.9, 'white');
    R(cx - 0.45, cy - 0.9, cx + 0.45, cy - 0.45, 'white');
    R(cx - 0.9, cy - 0.45, cx - 0.45, cy + 0.45, 'white');
    R(cx + 0.45, cy - 0.45, cx + 0.9, cy + 0.45, 'white');
    bo('S', cx - 0.05, cy + 0.9, 0.1, cx + 0.05, cy + 1.35, 0.2, 'rope');
    bo('S', cx - 0.15, cy + 1.3, 0.05, cx + 0.15, cy + 1.45, 0.25, 'iron');
  }
  bo('S', -5.12, 0.3, 0.05, -4.88, 7.0, 0.3, 'iron'); // downpipe, south-west corner
  bo('S', -5.2, 6.8, 0.0, -4.8, 7.0, 0.45, 'iron');

  // ------------------------------------------------------------ NORTH face
  opening('N', -4, 1, { w: 2, h: 2, sillC: 'flagstone', headC: 'flagstone' });
  opening('N', 2, 1, { w: 2, h: 2, sillC: 'flagstone', headC: 'flagstone' });
  for (const u of [-4, -1, 2]) opening('N', u, 5, { w: 2, h: 2, box: u === -1, shutters: 'container_teal' });
  // back door: plank door, step, slate hood on brackets
  for (const u of [-1, 0]) {
    for (const y of [0, 1, 2]) {
      put('N', u, y, 0, 'air');
      put('N', u, y, 1, 'door');
    }
    set(u, 0, -5, 'pier_stone');
  }
  bo('N', -1.0, 0, -1, -0.8, 3, 0, 'timber');
  bo('N', 0.8, 0, -1, 1.0, 3, 0, 'timber');
  bo('N', -1.0, 2.9, -1, 1.0, 3.1, 0, 'timber');
  bo('N', -1.4, 3.35, 0, 1.4, 3.6, 0.7, 'roof_slate_cap');
  bo('N', -1.3, 3.1, 0, -1.1, 3.35, 0.55, 'timber');
  bo('N', 1.1, 3.1, 0, 1.3, 3.35, 0.55, 'timber');
  bo('N', 0.55, 1.2, -0.7, 0.75, 1.4, -0.45, 'brass');

  // ------------------------------------------------------------ WEST face (x = -5), woodpile under the overhang
  opening('W', -4, 1, { w: 2, h: 2, sillC: 'flagstone', headC: 'flagstone' });
  opening('W', -1, 1, { w: 2, h: 2, sillC: 'flagstone', headC: 'flagstone' });
  for (const u of [-3, 1]) opening('W', u, 5, { w: 2, h: 2, shutters: 'container_teal', box: true });
  // woodpile: a pyramid of round logs (6, 5, 4, 3, 2) between two stakes, against the west wall
  for (let row = 0; row < 5; row++)
    for (let i = 0; i < 6 - row; i++) {
      const z = 1.0 + row * 0.25 + i * 0.5;
      const y = row * 0.5;
      det(-5.9, y, z + 0.02, -5.0, y + 0.5, z + 0.48, 'log');
      det(-5.94, y + 0.04, z + 0.06, -5.9, y + 0.46, z + 0.44, 'log_end');
      det(-5.98, y + 0.15, z + 0.17, -5.94, y + 0.35, z + 0.33, 'plank_dark');
    }
  det(-6.0, 0.0, 0.85, -5.8, 2.7, 1.0, 'timber');
  det(-6.0, 0.0, 4.0, -5.8, 2.7, 4.15, 'timber');

  // ------------------------------------------------------------ EAST face: balcony over a porch
  fill(4, 4, -5, 5, 4, 4, 'plank'); // deck
  fill(5, 4, -5, 5, 4, 4, 'plank_dark'); // beam on the outer edge
  // porch posts (the mast takes the north-east one) and the upper posts up to the roof: 0.6 x 0.6 free boxes
  for (const z of [-2, 1, 4]) {
    det(5.2, 0, z + 0.2, 5.8, 4, z + 0.8, 'plank_dark');
    det(5.12, 3.4, z + 0.12, 5.88, 3.6, z + 0.88, 'plank_dark'); // capital under the beam
  }
  for (const z of [-2, 1]) det(5.2, 5, z + 0.2, 5.8, 9, z + 0.8, 'plank_dark');
  det(5.2, 5, 4.2, 5.8, 7, 4.8, 'plank_dark');
  // rail: top rail, lower rail, balusters, on the east edge and both ends
  const railZ = (z0, z1) => {
    det(5.7, 5.85, z0, 5.95, 6.1, z1, 'plank');
    det(5.78, 5.2, z0, 5.9, 5.32, z1, 'plank_dark');
    for (let z = z0 + 0.25; z < z1; z += 0.5) det(5.8, 5.32, z - 0.05, 5.9, 5.85, z + 0.05, 'plank_dark');
  };
  railZ(-4.0, 5.0);
  const railX = (zc, x1) => {
    det(4.0, 5.85, zc - 0.1, x1, 6.1, zc + 0.1, 'plank');
    det(4.0, 5.2, zc - 0.06, x1, 5.32, zc + 0.06, 'plank_dark');
    for (let x = 4.25; x < x1 - 0.1; x += 0.5) det(x - 0.05, 5.32, zc - 0.05, x + 0.05, 5.85, zc + 0.05, 'plank_dark');
  };
  railX(4.9, 5.7);
  railX(-4.9, 5.2);
  // ground door: oxblood leaves, recessed one block; brass pulls; stone step
  for (const u of [-1, 0])
    for (const y of [0, 1, 2, 3]) {
      put('E', u, y, 0, 'air');
      put('E', u, y, 1, y === 3 ? 'window' : 'container_oxblood');
    }
  bo('E', -1.0, 0, -1, -0.8, 4, 0, 'cream');
  bo('E', 0.8, 0, -1, 1.0, 4, 0, 'cream');
  bo('E', -1.0, 3.85, -0.2, 1.0, 4.0, 0.05, 'cream');
  bo('E', -0.06, 0.0, -1.0, 0.06, 3.0, -0.5, 'iron');
  bo('E', -0.28, 1.4, -0.5, -0.12, 1.7, -0.3, 'brass');
  bo('E', 0.12, 1.4, -0.5, 0.28, 1.7, -0.3, 'brass');
  bo('E', -1.3, 0, 0, 1.3, 0.5, 0.7, 'flagstone'); // doorstep slab
  opening('E', -4, 2, { w: 2, h: 2, sillC: 'flagstone', headC: 'flagstone' }); // window over the bench
  // bench: plank seat on timber legs, with a back rail
  det(4.05, 0.85, -4.0, 4.75, 1.0, -1.55, 'plank');
  det(4.05, 0.0, -3.95, 4.7, 0.85, -3.75, 'timber');
  det(4.05, 0.0, -1.8, 4.7, 0.85, -1.6, 'timber');
  det(4.05, 1.0, -4.0, 4.2, 1.5, -1.55, 'plank_dark');
  // barrel under the lifebuoy, on the south side: staves, iron hoops, lid
  det(2.95, 0.0, 4.08, 3.75, 1.15, 4.88, 'plank');
  det(2.9, 0.2, 4.03, 3.8, 0.3, 4.93, 'iron');
  det(2.9, 0.85, 4.03, 3.8, 0.95, 4.93, 'iron');
  det(3.03, 1.15, 4.16, 3.67, 1.22, 4.8, 'plank');
  // brass bell on an iron bracket, by the door
  det(4.0, 3.15, 2.42, 4.75, 3.3, 2.58, 'iron');
  det(4.6, 3.0, 2.42, 4.75, 3.15, 2.58, 'iron');
  det(4.5, 2.78, 2.35, 4.85, 3.0, 2.65, 'brass');
  det(4.4, 2.35, 2.25, 4.95, 2.78, 2.75, 'brass');
  det(4.3, 2.15, 2.15, 5.05, 2.35, 2.85, 'brass');
  det(4.62, 1.9, 2.47, 4.73, 2.15, 2.58, 'iron');
  det(4.64, 1.45, 2.49, 4.7, 1.9, 2.55, 'rope');
  // upper storey: lit window with shutters and box, balcony door (mustard leaves, lit panes), studs
  opening('E', -4, 5, { w: 2, h: 2, shutters: 'container_teal', box: true });
  for (const u of [-1, 0])
    for (const y of [5, 6, 7]) {
      put('E', u, y, 0, 'air');
      put('E', u, y, 1, y === 5 ? 'container_mustard' : 'window');
    }
  bo('E', -1.0, 5, -1, -0.8, 8, 0, 'cream');
  bo('E', 0.8, 5, -1, 1.0, 8, 0, 'cream');
  bo('E', -1.0, 7.85, -0.3, 1.0, 8.05, 0.1, 'cream');
  bo('E', -0.1, 5.0, -1.0, 0.1, 8.0, -0.45, 'cream');
  bo('E', -1.0, 6.45, -1.0, 1.0, 6.6, -0.45, 'cream');
  bo('E', -0.28, 5.45, -0.5, -0.12, 5.75, -0.3, 'brass');
  bo('E', 0.12, 5.45, -0.5, 0.28, 5.75, -0.3, 'brass');
  for (const u of [1.6, 3.4]) bo('E', u - 0.1, 5, 0, u + 0.1, 8, 0.1, 'timber');
  // the two wall lanterns, each on an iron arm
  for (const [lx, ly, lz] of [[4.55, 2.7, -1.55], [4.55, 6.4, 2.5]]) {
    kit.lantern(ax + lx, ly, az + lz);
    det(4.0, ly + 0.65, lz - 0.08, lx + 0.1, ly + 0.8, lz + 0.08, 'iron');
    det(4.0, ly - 0.2, lz - 0.14, 4.1, ly + 0.8, lz + 0.14, 'iron');
  }

  // ------------------------------------------------------------ FLAG MAST (NE corner cell), yard-arm, halyard, stay rope
  set(5, 0, -5, 'pier_stone');
  set(5, 1, -5, 'pier_stone');
  det(5.12, 2.0, -4.88, 5.88, 2.35, -4.12, 'pier_stone'); // stone collar
  det(5.2, 2.35, -4.8, 5.8, 14.0, -4.2, 'plank_dark'); // mast shaft 0.6 x 0.6
  det(5.275, 14.0, -4.725, 5.725, 15.7, -4.275, 'plank_dark'); // topmast, thinner
  det(5.12, 5.0, -4.88, 5.88, 5.2, -4.12, 'brass'); // bands
  det(5.12, 8.0, -4.88, 5.88, 8.2, -4.12, 'brass');
  det(5.12, 11.0, -4.88, 5.88, 11.2, -4.12, 'brass');
  det(3.0, 15.6, -4.65, 6.0, 15.85, -4.35, 'plank'); // yard-arm, pointing west over the roof (kept inside the footprint)
  det(3.0, 15.55, -4.7, 3.2, 15.9, -4.3, 'brass');
  det(5.8, 15.55, -4.7, 6.0, 15.9, -4.3, 'brass');
  det(5.3, 15.7, -4.7, 5.7, 16.0, -4.3, 'brass'); // truck cap: the top of the mast, 16.0
  det(5.78, 0.5, -4.55, 5.86, 15.6, -4.45, 'rope'); // halyard
  det(5.65, 3.0, -4.45, 5.95, 3.5, -4.15, 'plank'); // cleat for the halyard
  det(4.2, 0.0, -4.75, 5.0, 0.2, -4.0, 'rope'); // rope coil at the foot of the mast
  det(4.35, 0.2, -4.6, 4.85, 0.4, -4.15, 'rope');
  {
    const p0 = [5.5, 13.4, -4.5]; // the stay: mast to an iron eye on the ridge, sagging a little
    const p1 = [3.0, 12.15, -0.6];
    const N = 22;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = p0[0] + (p1[0] - p0[0]) * t;
      const y = p0[1] + (p1[1] - p0[1]) * t - 0.35 * 4 * t * (1 - t);
      const z = p0[2] + (p1[2] - p0[2]) * t;
      det(x - 0.05, y - 0.05, z - 0.05, x + 0.05, y + 0.05, z + 0.05, 'rope');
    }
    det(2.9, 12.0, -0.7, 3.2, 12.2, -0.5, 'iron');
  }

  // ------------------------------------------------------------ the flags, at rest (model origin = mast foot)
  if (opts.parts !== false) drawFlagsAtRest(kit, ax + MAST.x, az + MAST.z);

  // ------------------------------------------------------------ anchors, absolute
  const A = (n, x, y, z) => kit.anchor(n, ax + x, y, az + z);
  A('door', 4.5, 0, 0);
  A('balcony', 5.0, 5.0, 0);
  A('mastTip', MAST.x, 16.0, MAST.z);
  [15.5, 11.0, 6.5, 2.0].forEach((t, i) => A(`flag${i}`, MAST.x + 0.3, t, MAST.z));
  A('lantern0', 4.55, 2.7, -1.55);
  A('lantern1', 4.55, 6.4, 2.5);
  A('chimney', -3.0, 14.0, 0.0);
  A('perch', 5.5, 12.0, 0.0);
  kit.count('harbourmaster_house');
}

// Rest pose of the flag model: every box becomes one free box (the boxes never overlap, so no cell map is needed).
function drawFlagsAtRest(kit, fx, fz) {
  for (const part of Object.values(FLAG_PARTS.parts)) {
    const [px, py, pz] = part.pivot;
    for (const [x0, y0, z0, x1, y1, z1, c] of part.boxes) {
      kit.detail(fx + (px + x0) * 2, (py + y0) * 2, fz + (pz + z0) * 2, fx + (px + x1) * 2, (py + y1) * 2, fz + (pz + z1) * 2, c);
    }
  }
}
