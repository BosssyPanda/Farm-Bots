// Ported as written from the founder-approved look sample (look-samples commit 8a8aeba, blocky/islands/archive/buildings/pressHouse.js). Changes: D0, D22. To re-sync: copy the file again and re-apply the named changes.
// The Press House (island 05): a brick print shop with an open front bay and a hand press that stamps every 4 s. Footprint 14 x 10
// blocks (7 x 5 m; the walls are 14 x 8 and the roof eaves add one block north and south), ridge 11 blocks (5.5 m) measured.
// Front = SOUTH. build(kit, at, opts = {}): at = the centre cell (cells at.x-7 .. at.x+6, at.z-5 .. at.z+4).
// The press is part of the blocks here (rest pose, platen up); the scene moves it by anchor: pressHouse_platen (the platen centre,
// absolute blocks) drops 1.5 blocks to stamp; opts.platenDown = true draws it down.
// Anchors (relative to at): pressHouse_door (0, 0, 5.5) in front of the bay, pressHouse_platen, pressHouse_sheets (the stack),
// pressHouse_chimney (-4.5, 11, -1.5), pressHouse_lantern0/1. Lit: the bay (two lanterns and a lamp over the press), two windows, the side door.

import { footprint, faceWindow } from '../lib.mjs';

export function build(kit, at, opts = {}) {
  const f = footprint(at, 14, 10);
  const w = { x0: f.x0, x1: f.x1, z0: f.z0 + 1, z1: f.z1 - 1 };
  kit.fill(w.x0, 0, w.z0, w.x1, 0, w.z1, 'stone');
  kit.fill(w.x0, 1, w.z0, w.x1, 5, w.z1, 'brick');
  // plinth stones and a timber band under the eaves
  for (let x = w.x0; x <= w.x1; x++) for (const z of [w.z0, w.z1]) kit.set(x, 5, z, 'timber');
  for (let z = w.z0; z <= w.z1; z++) for (const x of [w.x0, w.x1]) kit.set(x, 5, z, 'timber');
  // stepped roof, ridge along x: five courses y 6..10
  for (let k = 0; k < 5; k++) {
    kit.fill(w.x0, 6 + k, f.z0 + k, w.x1, 6 + k, f.z1 - k, k === 4 ? 'roof_slate_cap' : 'roof_slate');
    if (k < 4) for (const x of [w.x0, w.x1]) kit.fill(x, 6 + k, f.z0 + k + 1, x, 6 + k, f.z1 - k - 1, 'brick');
  }
  // the open bay: 6 wide x 4 tall, recessed two blocks, in the middle of the south wall
  const b0 = at.x - 3;
  const b1 = at.x + 2;
  for (let x = b0; x <= b1; x++) for (let y = 0; y <= 3; y++) for (const z of [w.z1, w.z1 - 1]) kit.set(x, y, z, 'air');
  kit.fill(b0, 0, w.z1 - 1, b1, 0, w.z1, 'plank'); // the bay floor
  kit.fill(b0, 1, w.z1 - 2, b1, 3, w.z1 - 2, 'plaster'); // a pale back wall so the press reads
  kit.detail(b0 - 0.2, 4, w.z1 + 0.85, b1 + 1.2, 4.9, w.z1 + 1.2, 'timber'); // lintel beam
  for (const x of [b0 - 0.2, b1 + 0.8]) kit.detail(x, 0, w.z1 + 0.85, x + 0.4, 4, w.z1 + 1.2, 'timber'); // jambs
  // a striped awning over the bay: oxblood and parchment
  for (let i = 0; i < 7; i++) kit.detail(b0 - 0.5 + i * 1.0, 4.9, w.z1 + 0.9, b0 + 0.5 + i * 1.0, 5.3, w.z1 + 2.0, i % 2 ? 'parchment' : 'oxblood');
  for (let i = 0; i < 7; i++) kit.detail(b0 - 0.5 + i * 1.0, 4.5, w.z1 + 1.9, b0 + 0.5 + i * 1.0, 4.95, w.z1 + 2.0, i % 2 ? 'parchment' : 'oxblood');
  // the hand press: bed, two posts, a crossbeam, an iron screw with a bar, the platen, a stack of paper and a tray of ink
  const px = at.x - 1;
  const pz = w.z1 - 1;
  kit.detail(px - 0.2, 1, pz - 0.2, px + 2.2, 1.9, pz + 1.6, 'plank_dark'); // table
  kit.detail(px + 0.2, 1.9, pz + 0.1, px + 1.8, 2.15, pz + 1.3, 'iron'); // bed
  for (const x of [px - 0.1, px + 1.7]) kit.detail(x, 1.9, pz - 0.1, x + 0.4, 5.6 - 1.2, pz + 0.5, 'timber'); // posts
  kit.detail(px - 0.1, 4.0, pz - 0.1, px + 2.1, 4.5, pz + 0.5, 'timber'); // crossbeam
  kit.detail(px + 0.85, 2.9, pz + 0.05, px + 1.15, 4.0, pz + 0.35, 'iron'); // screw
  kit.detail(px + 0.0, 3.4, pz + 0.05, px + 2.0, 3.55, pz + 0.3, 'iron'); // bar
  const drop = opts.platenDown ? 1.5 : 0;
  // D22: `opts.platen === false` leaves the platen out: the world draws it as a part that stamps (the anchor below is still where it rests).
  if (opts.platen !== false) {
    kit.detail(px + 0.25, 2.6 - drop, pz + 0.1, px + 1.75, 2.9 - drop, pz + 1.2, 'iron'); // platen
    kit.detail(px + 0.9, 2.9 - drop, pz + 0.1, px + 1.1, 3.0, pz + 0.3, 'iron');
  }
  kit.detail(px + 2.4, 1.9, pz + 0.0, px + 3.4, 2.5, pz + 1.0, 'parchment'); // the stack of fresh sheets
  kit.detail(px + 2.4, 2.5, pz + 0.0, px + 3.4, 2.6, pz + 1.0, 'ink_blue');
  kit.detail(px - 1.5, 1.9, pz + 0.1, px - 0.4, 2.1, pz + 1.0, 'iron'); // ink tray
  kit.detail(px - 1.4, 2.1, pz + 0.2, px - 0.5, 2.2, pz + 0.9, 'ink_blue');
  kit.lantern(px + 1, 3.0 + 1.4, pz + 1.7);
  // prints hanging on a line across the back of the bay
  kit.detail(b0 + 0.1, 3.5, w.z1 - 1.6, b1 + 0.9, 3.55, w.z1 - 1.55, 'rope');
  for (const [i, x] of [[0, b0 + 0.3], [1, b0 + 1.8], [2, b0 + 3.3], [3, b0 + 4.6]]) {
    kit.detail(x, 2.6 - (i % 2) * 0.2, w.z1 - 1.6, x + 0.9, 3.5, w.z1 - 1.55, 'parchment');
    kit.detail(x + 0.15, 3.0 - (i % 2) * 0.2, w.z1 - 1.55, x + 0.7, 3.12 - (i % 2) * 0.2, w.z1 - 1.5, 'ink_blue');
  }
  // lanterns either side of the bay
  kit.lantern(b0 - 1.3, 3.8, w.z1 + 1.5);
  kit.lantern(b1 + 2.3, 3.8, w.z1 + 1.5);
  kit.anchor('pressHouse_lantern0', b0 - 1.3, 3.8, w.z1 + 1.5);
  kit.anchor('pressHouse_lantern1', b1 + 2.3, 3.8, w.z1 + 1.5);
  // south wall: two windows, one each side of the bay
  const face = { axis: 'x', fixed: w.z1, dir: 1 };
  faceWindow(kit, face, w.x0 + 1, 1, 2, 3, { shutter: 'shutter_blue' });
  faceWindow(kit, face, w.x1 - 2, 1, 2, 3, { shutter: 'shutter_blue' });
  // east gable: a window up in the triangle; west gable: a side door with a lamp
  faceWindow(kit, { axis: 'z', fixed: w.x1, dir: 1 }, at.z - 1, 6, 2, 2, { lintel: false, mullion: false });
  kit.fill(w.x0, 0, at.z, w.x0, 2, at.z + 1, 'door');
  kit.fill(w.x0 - 1, 0, at.z, w.x0 - 1, 0, at.z + 1, 'stone');
  kit.lantern(w.x0 - 0.8, 3.6, at.z - 0.6);
  // north: two small windows
  for (const off of [3, 10]) faceWindow(kit, { axis: 'x', fixed: w.z0, dir: -1 }, w.x0 + off, 2, 2, 2, {});
  // the tall chimney, 2 x 2, with a stone cap, within the ridge height
  const cx = w.x0 + 2;
  const cz = at.z - 1;
  kit.fill(cx, 6, cz, cx + 1, 10, cz + 1, 'brick');
  kit.detail(cx - 0.25, 10.0, cz - 0.25, cx + 2.25, 10.4, cz + 2.25, 'stone');
  kit.detail(cx + 0.35, 10.4, cz + 0.35, cx + 1.65, 11, cz + 1.65, 'iron');
  // a skylight on the south roof and a weather vane at the ridge end
  kit.fill(at.x + 3, 8, f.z1 - 2, at.x + 4, 8, f.z1 - 2, 'window');
  kit.detail(w.x1 - 0.2, 10, at.z - 0.05, w.x1 + 0.2, 11, at.z + 0.05, 'iron');
  kit.anchor('pressHouse_door', at.x, 0, f.z1 + 1.5);
  kit.anchor('pressHouse_platen', px + 1, 2.75 - drop, pz + 0.65);
  kit.anchor('pressHouse_sheets', px + 2.9, 2.6, pz + 0.5);
  kit.anchor('pressHouse_chimney', cx + 1, 11, cz + 1);
  kit.count('press house');
}
