// Ported as written from the founder-approved look sample (look-samples commit 8a8aeba, blocky/islands/archive/ledger.js). Changes: D0, D21, D27. To re-sync: copy the file again and re-apply the named changes.
// The Ledger Floor (island 05's stage), the Result Wall and the folder rack. Everything is drawn at its final place on the island
// (blocks; +z south): the floor is 12 x 8 tiles of 1 m (x -12..11, z 2..17 as block cells, rows numbered from the north), a 1 m border,
// a brass rail, a south gate at x -2..1. Zones from the west: Files (tiles 0..3), table `crops` (4..7), table `harvests` (8..11).
// Table cells are 1 m = 2 x 2 blocks on a 1-block slab with a coloured cap; the stage shows colour and height, the values are in the
// inspector. This still scene shows 6 of the 8 rows filled in each table; rows 7 and 8 are the empty slots the next INSERT rises in.
//
// Exports: ledgerFloor(kit, land), resultWall(kit), folderRack(kit). Anchors (absolute blocks): stageCentre, stageNW (centre of tile
// (0,0) at y 0), gateLeft, gateRight, resultWall (the wall's centre on its south face), rackOpenDrawer, lampLeft/lampRight are the plan's.
// Measured: floor 24 x 16 cells, rail 28 x 20 incl. border; Result Wall 16 x 7 cells (18.6 x 8 blocks with the frame, 0.6 block over
// the brief's 7); the tallest table bar is 5 blocks (the brief allows 8; at the 50 degree camera a bar that tall hides the rows behind).

import { paveRect, paveBorder } from '../../land.mjs';

export const FLOOR = { x0: -12, x1: 11, z0: 2, z1: 17 }; // block cells, inclusive
const tileX = (tx) => FLOOR.x0 + tx * 2;
const tileZ = (tz) => FLOOR.z0 + tz * 2;

// deterministic, varied-looking sample data (rows, columns) in 1..4 pips and 1..5 bars
const PIPS = [[2, 3, 1, 4, 2, 3], [1, 2, 3, 2, 4, 1]];
const CROP_TICKS = [3, 5, 2, 4, 5, 3];
const CROP_PRICE = [2, 4, 1, 5, 3, 4];
const HARV_QTY = [4, 2, 5, 3, 1, 4];
const HARV_DAY = [1, 1, 2, 2, 3, 3];
const HARV_CROP = ['patina', 'patina', 'patina', 'patina', 'patina', 'patina'];

export function ledgerFloor(kit, land) {
  const { x0, x1, z0, z1 } = FLOOR;
  // floor and border: cobble flagstones, a light flagstone ring one metre wide
  paveBorder(land, x0, z0, x1, z1, 2, 'flagstone');
  paveRect(land, x0, z0, x1, z1, 'cobble');
  // D27: the file's strips and the table cells are the `ledger` layer: finish() meshes them apart from the island, so a database task (the SQL floor) can hide them.
  const stage = (x0, y0, z0, x1, y1, z1, colour, opts = {}) => kit.detail(x0, y0, z0, x1, y1, z1, colour, { ...opts, layer: 'ledger' });
  // ---- the file: 8 parchment strips, one per row, ink dashes for the words
  const lines = [[2, 1, 3, 1], [1, 2, 1, 1, 2], [3, 1, 2], [2, 2, 1, 2], [1, 1, 2, 1, 1], [3, 2], [1, 3, 1, 1], [2, 1, 1]];
  // D21: no line is lifted and no brass clip sits on one: the game's floor shows no read in progress that the player's code did not make.
  const lifted = -1;
  for (let r = 0; r < 8; r++) {
    const sx = tileX(0) + 0.1;
    const sz = tileZ(r) + 0.14;
    const y = r === lifted ? 1.0 : 0;
    stage(sx, y, sz, sx + 7.8, y + 0.22, sz + 1.72, 'parchment');
    if (r === lifted) stage(sx + 0.1, 0, sz + 0.1, sx + 7.7, 1.0, sz + 1.62, 'plank_dark'); // its shadowed edge shows under the lift
    let cx = sx + 0.45;
    let k = 0;
    for (const w of lines[r]) {
      const lit = r === lifted && k < 3;
      stage(cx, y + 0.22, sz + 0.58, cx + w * 0.9, y + 0.4, sz + 1.14, lit ? 'glow_amber' : 'ink_blue', lit ? { emissive: 1 } : {});
      cx += w * 0.9 + 0.5;
      k++;
    }
  }
  // ---- the tables
  const cell = (tx, tz, capColour, content) => {
    const x = tileX(tx);
    const z = tileZ(tz);
    stage(x + 0.07, 0, z + 0.07, x + 1.93, 1, z + 1.93, 'strata_slate');
    stage(x + 0.12, 1, z + 0.12, x + 1.88, 1.25, z + 1.88, capColour);
    if (content?.pips) {
      for (let i = 0; i < content.pips; i++) stage(x + 0.34 + (i % 2) * 0.62, 1.25, z + 0.46 + Math.floor(i / 2) * 0.55, x + 0.66 + (i % 2) * 0.62, 1.4, z + 0.84 + Math.floor(i / 2) * 0.55, 'ink_blue');
    }
    if (content?.bar) {
      const h = content.bar;
      stage(x + 0.55, 1.25, z + 0.55, x + 1.45, 1.25 + h, z + 1.45, content.barColour || 'glow_amber');
      stage(x + 0.5, 1.25 + h, z + 0.5, x + 1.5, 1.25 + h + 0.12, z + 1.5, 'brass');
    }
    if (content?.dot) stage(x + 0.5, 1.25, z + 0.5, x + 1.5, 1.4, z + 1.5, content.dot);
  };
  const empty = (tx, tz) => {
    const x = tileX(tx);
    const z = tileZ(tz);
    stage(x + 0.12, 0, z + 0.12, x + 1.88, 0.14, z + 1.88, 'strata_slate');
  };
  for (let r = 0; r < 8; r++) {
    if (r >= 6) { for (let c = 4; c < 12; c++) empty(c, r); continue; }
    // crops: id (brass), name (parchment + pips), grow ticks (amber bar), price (amber bar)
    // polish pass: one strong cap colour per zone (Files parchment, crops brass, harvests patina), so the three read apart from the hero
    cell(4, r, 'brass', { dot: null });
    cell(5, r, 'brass', { pips: PIPS[0][r] });
    cell(6, r, 'brass', { bar: CROP_TICKS[r] * 0.8 });
    cell(7, r, 'brass', { bar: CROP_PRICE[r] * 0.8 });
    // harvests: id (brass), crop_id (patina, the foreign key), qty, day
    cell(8, r, 'patina');
    cell(9, r, HARV_CROP[r]);
    cell(10, r, 'patina', { bar: HARV_QTY[r] * 0.8 });
    cell(11, r, 'patina', { bar: HARV_DAY[r] * 0.8 });
  }
  // the primary-key number plates on the id caps: one small ink dash each
  for (let r = 0; r < 6; r++) for (const tx of [4, 8]) stage(tileX(tx) + 0.7, 1.25, tileZ(r) + 0.8, tileX(tx) + 1.3, 1.36, tileZ(r) + 1.2, 'ink_blue');
  // ---- brass rail: posts every 4 blocks, two rails, west / east / south sides, a 4-block gate gap in the south
  const rx0 = x0 - 2;
  const rx1 = x1 + 2;
  const rz1 = z1 + 2;
  const post = (px, pz) => {
    kit.detail(px + 0.3, 0, pz + 0.3, px + 0.7, 2.3, pz + 0.7, 'brass');
    kit.detail(px + 0.22, 2.3, pz + 0.22, px + 0.78, 2.55, pz + 0.78, 'brass');
  };
  const railZ = (px, za, zb) => {
    for (const y of [1.0, 1.85]) kit.detail(px + 0.4, y, za, px + 0.6, y + 0.14, zb, 'brass');
  };
  const railX = (pz, xa, xb) => {
    for (const y of [1.0, 1.85]) kit.detail(xa, y, pz + 0.4, xb, y + 0.14, pz + 0.6, 'brass');
  };
  for (let pz = z0; pz <= rz1; pz += 4) { post(rx0, pz); post(rx1, pz); }
  post(rx0, rz1); post(rx1, rz1);
  railZ(rx0, z0, rz1 + 1);
  railZ(rx1, z0, rz1 + 1);
  for (let px = rx0; px <= rx1; px += 4) if (px < -2 || px > 1) post(px, rz1);
  post(-3, rz1); post(2, rz1); // gate posts, taller below
  railX(rz1, rx0, -3);
  railX(rz1, 3, rx1 + 1);
  for (const gx of [-3, 2]) {
    kit.detail(gx + 0.2, 2.5, rz1 + 0.2, gx + 0.8, 3.6, rz1 + 0.8, 'brass');
    kit.detail(gx + 0.28, 3.6, rz1 + 0.28, gx + 0.72, 3.85, rz1 + 0.72, 'oxblood');
    kit.lantern(gx + 0.5, 4.5, rz1 + 0.5);
  }
  kit.detail(-2.4, 3.7, rz1 + 0.35, 2.4, 3.9, rz1 + 0.65, 'brass'); // the gate arch: one bar across, a parchment plate hanging
  kit.detail(-0.6, 2.7, rz1 + 0.4, 0.6, 3.7, rz1 + 0.6, 'parchment');
  kit.detail(-0.35, 3.0, rz1 + 0.6, 0.35, 3.15, rz1 + 0.66, 'ink_blue');
  kit.detail(-0.35, 3.3, rz1 + 0.6, 0.2, 3.45, rz1 + 0.66, 'ink_blue');
  kit.anchor('stageCentre', 0, 0, (z0 + z1 + 1) / 2);
  kit.anchor('stageNW', tileX(0) + 1, 0, tileZ(0) + 1);
  kit.anchor('gateLeft', -2.5, 0, rz1 + 0.5);
  kit.anchor('gateRight', 2.5, 0, rz1 + 0.5);
  kit.count('ledger floor');
}

// ---- the Result Wall: x -8..7 (16 cells), z -2 (one block thick), 7 rows of 0.5 m cells from y 1 to 7, brass frame, two stone feet.
export function resultWall(kit) {
  const x0 = -8;
  const z = -2;
  kit.fill(x0 - 1, 0, z, x0 + 16, 0, z + 1, 'stone'); // plinth, one course
  kit.fill(x0, 1, z, x0 + 15, 7, z, 'strata_slate'); // the board
  // cells proud of the board by 0.22 of a block: results build downward from the top row
  const rows = [
    ['parchment', 'parchment', 'wheat', 'wheat', 'brass', 'patina', 'wheat', 'wheat', 'parchment', 'parchment', 'wheat', 'wheat', 'brass', 'patina', 'wheat', 'wheat'],
    ['parchment', 'parchment', 'wheat', 'wheat', 'brass', 'patina', 'wheat', 'wheat', 'parchment', 'parchment', 'wheat', 'wheat', 'brass', 'patina', 'wheat', 'wheat'],
    ['parchment', 'parchment', 'wheat', 'wheat', 'brass', 'patina', 'wheat', 'wheat', 'parchment', 'parchment', 'wheat', 'wheat', 'brass', 'patina', 'wheat', 'wheat'],
  ];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 16; c++) kit.detail(x0 + c + 0.08, 7 - r - 1 + 0.08, z + 1, x0 + c + 0.92, 7 - r - 1 + 0.92, z + 1.2, rows[r][c] === 'wheat' ? 'glow_amber' : rows[r][c], rows[r][c] === 'wheat' ? { emissive: 1 } : {});
  // two faint empty-slot outlines on rows 4, 5
  for (let r = 3; r < 5; r++) for (let c = 0; c < 16; c++) kit.detail(x0 + c + 0.12, 7 - r - 1 + 0.12, z + 1, x0 + c + 0.88, 7 - r - 1 + 0.88, z + 1.07, 'roof_slate_cap');
  // brass frame: top beam, bottom rail, two posts, little finials; a hanging label plate above
  kit.detail(x0 - 0.45, 7.95, z - 0.2, x0 + 16.45, 8.35, z + 1.35, 'brass');
  kit.detail(x0 - 0.45, 0.95, z - 0.2, x0 + 16.45, 1.0, z + 1.35, 'brass');
  for (const px of [x0 - 0.45, x0 + 16]) kit.detail(px, 1.0, z - 0.2, px + 0.45, 8.0, z + 1.35, 'brass');
  for (const px of [x0 - 0.5, x0 + 15.95]) kit.detail(px, 8.35, z - 0.1, px + 0.55, 8.75, z + 1.25, 'brass');
  kit.detail(x0 + 6, 8.35, z + 0.2, x0 + 10, 9.3, z + 0.8, 'parchment');
  kit.detail(x0 + 6.2, 8.5, z + 0.8, x0 + 9.8, 9.1, z + 0.86, 'ink_blue');
  kit.detail(x0 + 6.45, 8.65, z + 0.86, x0 + 9.55, 8.95, z + 0.92, 'parchment');
  // two lit lamps on the beam
  kit.lantern(x0 + 2.5, 9.0, z + 0.6);
  kit.lantern(x0 + 13.5, 9.0, z + 0.6);
  kit.anchor('resultWall', x0 + 8, 4, z + 1.2);
  kit.count('result wall');
}

// ---- the folder rack outside the west rail: 3 drawer boxes (the Archive's virtual folder), the middle one open
export function folderRack(kit) {
  const x = -19;
  kit.fill(x - 1, 0, 5, x + 3, 0, 12, 'stone');
  for (let i = 0; i < 3; i++) {
    const z = 6 + i * 2;
    const open = i === 1;
    kit.detail(x, 0.5, z + 0.05, x + 2.4, 2.7, z + 1.95, 'plank_dark');
    kit.detail(x + 2.4, 0.7, z + 0.15, x + 2.55 + (open ? 1.2 : 0), 2.5, z + 1.85, open ? 'plank' : 'plank');
    kit.detail(x + 2.55 + (open ? 1.2 : 0), 1.4, z + 0.6, x + 2.68 + (open ? 1.2 : 0), 1.65, z + 1.4, 'brass');
    kit.detail(x + 2.58 + (open ? 1.2 : 0), 0.85, z + 0.5, x + 2.66 + (open ? 1.2 : 0), 1.15, z + 1.5, 'parchment');
    if (open) {
      kit.detail(x + 2.4, 2.5, z + 0.15, x + 3.7, 2.62, z + 1.85, 'plank');
      kit.detail(x + 2.5, 2.62, z + 0.3, x + 3.6, 2.86, z + 1.7, 'parchment');
      kit.detail(x + 2.8, 2.86, z + 0.5, x + 3.4, 3.0, z + 1.5, 'ink_blue');
    }
  }
  kit.detail(x - 0.1, 0, 5.9, x + 0.15, 3.0, 12.1, 'timber');
  kit.anchor('rackOpenDrawer', x + 3.2, 1.5, 9);
  kit.count('folder rack');
}
