// Ported as written from the founder-approved look sample (look-samples commit 8a8aeba, blocky/islands/archive/buildings/readingHall.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The Reading Hall (island 05), a long slate-roofed hall of six tall lit windows. Footprint 22 x 12 blocks (11 x 6 m, long side along
// x; the walls are 22 x 10 and the roof eaves add one block north and south), ridge 13 blocks (6.5 m) measured. Front = SOUTH.
// build(kit, at, opts = {}): at = the centre cell of the 22 x 12 footprint (cells at.x-11 .. at.x+10, at.z-6 .. at.z+5).
//
// Anchors (kit.anchor, absolute blocks; relative to `at` in brackets):
//   readingHall_door (0, 0, 5.5)  the ground in front of the door      readingHall_ridge (0, 13, 0)  centre of the ridge
//   readingHall_owlPerch0 (-5, 13, 0) and readingHall_owlPerch1 (5, 13, 0)   flat spots on the ridge where an owlet sits
//   readingHall_chimney (-9.5, 13, -1)   top of the chimney (smoke)          readingHall_lantern0..2  the three wall lanterns
// No movable parts. Lit: 6 tall windows on the south, 3 on the north, a door light, 2 dormer windows, gable window, 3 lanterns.

import { footprint, faceWindow } from '../lib.mjs';

export function build(kit, at) {
  const f = footprint(at, 22, 12);
  const w = { x0: f.x0, x1: f.x1, z0: f.z0 + 1, z1: f.z1 - 1 };
  // walls: a stone base course, plaster above, solid
  kit.fill(w.x0, 0, w.z0, w.x1, 0, w.z1, 'stone');
  kit.fill(w.x0, 1, w.z0, w.x1, 6, w.z1, 'plaster');
  // stepped slate roof: ridge along x, one block of eave to the north and south, six courses, y 7..12
  for (let k = 0; k < 6; k++) {
    const z0 = f.z0 + k;
    const z1 = f.z1 - k;
    kit.fill(w.x0, 7 + k, z0, w.x1, 7 + k, z1, k === 5 ? 'roof_slate_cap' : 'roof_slate');
    // the gable triangles: plaster
    if (k < 5) for (const x of [w.x0, w.x1]) kit.fill(x, 7 + k, f.z0 + k + 1, x, 7 + k, f.z1 - k - 1, 'plaster');
  }
  // gable ends carry a timber trim up the slope and a round-ish window in the triangle
  for (const [x, dir] of [[w.x0, -1], [w.x1, 1]]) {
    faceWindow(kit, { axis: 'z', fixed: x, dir }, at.z - 1, 8, 2, 2, { glass: 'window', lintel: false, mullion: false, sill: 'stone' });
  }
  // south face: six tall windows (2 x 5) in two groups of three, the door between, timber pilasters in the rhythm
  const face = { axis: 'x', fixed: w.z1, dir: 1 };
  const gx = w.x0;
  for (const off of [1, 4, 7, 13, 16, 19]) faceWindow(kit, face, gx + off, 1, 2, 5, { shutter: 'shutter_blue' });
  for (const off of [0, 3, 6, 9, 12, 15, 18, 21]) kit.detail(gx + off + 0.1, 0, w.z1 + 1, gx + off + 0.85, 6.4, w.z1 + 1.28, 'timber');
  // the door, 2 x 4, with a stone stoop and a small hood
  const dx = gx + 10;
  kit.fill(dx, 0, w.z1, dx + 1, 3, w.z1, 'door');
  kit.fill(dx - 1, 0, w.z1 + 1, dx + 2, 0, w.z1 + 1, 'stone');
  kit.detail(dx - 0.25, 0, w.z1 + 0.82, dx, 4.2, w.z1 + 1.1, 'timber');
  kit.detail(dx + 2, 0, w.z1 + 0.82, dx + 2.25, 4.2, w.z1 + 1.1, 'timber');
  kit.detail(dx - 0.25, 4.0, w.z1 + 0.82, dx + 2.25, 4.45, w.z1 + 1.15, 'timber');
  kit.detail(dx - 0.6, 4.45, w.z1 + 0.8, dx + 2.6, 4.75, w.z1 + 1.35, 'roof_slate_cap');
  kit.detail(dx + 1.3, 1.5, w.z1 + 1.0, dx + 1.55, 1.8, w.z1 + 1.12, 'brass'); // handle
  // three lanterns on brackets
  for (const [i, lx] of [[0, dx - 1.5], [1, dx + 3.5], [2, w.x0 - 0.7]]) {
    const lz = i === 2 ? w.z1 + 0.5 : w.z1 + 1.55;
    kit.detail(i === 2 ? lx + 0.2 : lx - 0.1, 4.7, lz - 0.05, i === 2 ? w.x0 + 0.1 : lx + 0.1, 4.82, i === 2 ? lz + 0.05 : w.z1 + 1.0, 'iron');
    kit.lantern(lx, 4.1, lz);
    kit.anchor(`readingHall_lantern${i}`, lx, 4.1, lz);
  }
  // north face: three windows and a back door
  const nface = { axis: 'x', fixed: w.z0, dir: -1 };
  for (const off of [3, 8, 14, 18]) faceWindow(kit, nface, gx + off, 2, 2, 3, { shutter: 'shutter_blue' });
  kit.fill(gx + 10, 0, w.z0, gx + 11, 3, w.z0, 'door');
  kit.fill(gx + 9, 0, w.z0 - 1, gx + 12, 0, w.z0 - 1, 'stone');
  kit.lantern(gx + 12.8, 4.2, w.z0 - 0.7);
  // two dormers on the south slope: a 3 x 3 box, a window, a little slate hood
  for (const off of [5, 15]) {
    const x = gx + off;
    kit.fill(x, 7, f.z1 - 2, x + 2, 9, f.z1 - 1, 'plaster');
    kit.fill(x + 1, 8, f.z1 - 1, x + 1, 9, f.z1 - 1, 'window');
    kit.detail(x - 0.3, 9.95, f.z1 - 2.1, x + 3.3, 10.25, f.z1 - 0.5, 'roof_slate_cap');
    kit.detail(x + 0.8, 7.85, f.z1 - 0.95, x + 2.2, 8, f.z1 - 0.75, 'stone');
  }
  // chimney at the west end, a cap and a clay pot, inside the ridge height
  const cx = w.x0 + 2;
  const cz = at.z - 1;
  kit.fill(cx, 7, cz, cx + 1, 12, cz + 1, 'brick');
  kit.detail(cx - 0.25, 12.0, cz - 0.25, cx + 2.25, 12.4, cz + 2.25, 'stone');
  kit.detail(cx + 0.3, 12.4, cz + 0.3, cx + 1.7, 13, cz + 1.7, 'iron');
  // two small north skylights on the north slope
  for (const off of [6, 15]) kit.fill(gx + off, 9, f.z0 + 2, gx + off + 2, 9, f.z0 + 2, 'window');
  // ridge ends: a timber post and a brass ball
  for (const x of [w.x0, w.x1]) {
    kit.detail(x + 0.4, 12, at.z - 0.1, x + 0.6, 13, at.z + 0.1, 'timber');
  }
  // a low stone buttress on each gable corner, for depth
  for (const x of [w.x0 - 1, w.x1 + 1]) for (const z of [w.z0, w.z1]) kit.fill(x, 0, z, x, 2, z, 'stone');
  // window flower: a row of book spines in the south window boxes would clutter the tall panes; a cat-sized sill ledge stays plain
  kit.anchor('readingHall_door', at.x, 0, f.z1 + 1.5);
  kit.anchor('readingHall_ridge', at.x, 13, at.z);
  kit.anchor('readingHall_owlPerch0', at.x - 5, 13, at.z);
  kit.anchor('readingHall_owlPerch1', at.x + 5, 13, at.z);
  kit.anchor('readingHall_chimney', cx + 1, 13, cz + 1);
  kit.count('reading hall');
}
