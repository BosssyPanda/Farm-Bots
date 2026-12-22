// Ported as written from the founder-approved look sample (look-samples commit 8a8aeba, blocky/islands/archive/buildings/scribeCottage.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The Scribe's Cottage (island 05): two storeys, an oxblood slate roof, a porch, two flower boxes. Footprint 12 x 10 blocks (6 x 5 m;
// the walls are 12 x 8 and the roof eaves add one block north and south), ridge 11 blocks (5.5 m) measured. Front = SOUTH.
// build(kit, at, opts = {}): at = the centre cell (cells at.x-6 .. at.x+5, at.z-5 .. at.z+4).
// Anchors (relative to at): scribeCottage_door (-2, 0, 5.5), scribeCottage_chimney (3.5, 11, -1), scribeCottage_lantern0/1 (porch),
// scribeCottage_ridge (0, 11, 0). Lit: two lower windows, the door lantern pair, the upper windows, the porch lamps.

import { footprint, faceWindow } from '../lib.mjs';

export function build(kit, at) {
  const f = footprint(at, 12, 10);
  const w = { x0: f.x0, x1: f.x1, z0: f.z0 + 1, z1: f.z1 - 1 };
  kit.fill(w.x0, 0, w.z0, w.x1, 0, w.z1, 'stone');
  kit.fill(w.x0, 1, w.z0, w.x1, 5, w.z1, 'cream');
  // half timbering: corner posts and a floor beam on all four sides
  for (const x of [w.x0, w.x1]) for (const z of [w.z0, w.z1]) kit.fill(x, 1, z, x, 5, z, 'timber');
  for (let x = w.x0; x <= w.x1; x++) for (const z of [w.z0, w.z1]) kit.set(x, 3, z, 'timber');
  for (let z = w.z0; z <= w.z1; z++) for (const x of [w.x0, w.x1]) kit.set(x, 3, z, 'timber');
  // roof: ridge along x, five courses (y 6..10), eaves one block out north and south
  for (let k = 0; k < 5; k++) {
    kit.fill(w.x0, 6 + k, f.z0 + k, w.x1, 6 + k, f.z1 - k, k === 4 ? 'timber' : 'oxblood');
    if (k < 4) for (const x of [w.x0, w.x1]) kit.fill(x, 6 + k, f.z0 + k + 1, x, 6 + k, f.z1 - k - 1, k === 0 ? 'timber' : 'cream');
  }
  // south face
  const face = { axis: 'x', fixed: w.z1, dir: 1 };
  faceWindow(kit, face, w.x0 + 1, 1, 2, 2, { shutter: 'shutter_green' });
  faceWindow(kit, face, w.x0 + 8, 1, 2, 2, { shutter: 'shutter_green' });
  faceWindow(kit, face, w.x0 + 1, 4, 2, 2, { shutter: 'shutter_green', lintel: false, sill: 'plank_dark' });
  faceWindow(kit, face, w.x0 + 5, 4, 2, 2, { shutter: 'shutter_green', lintel: false, sill: 'plank_dark' });
  faceWindow(kit, face, w.x0 + 9, 4, 2, 2, { shutter: 'shutter_green', lintel: false, sill: 'plank_dark' });
  // flower boxes on the two outer upper windows, with flower bits
  for (const off of [1, 9]) {
    kit.detail(w.x0 + off - 0.2, 3.5, w.z1 + 1, w.x0 + off + 2.2, 4.2, w.z1 + 1.55, 'plank_dark');
    kit.detail(w.x0 + off - 0.1, 4.2, w.z1 + 1.05, w.x0 + off + 2.1, 4.45, w.z1 + 1.5, 'leaf_dark');
    for (let i = 0; i < 5; i++) kit.bit(w.x0 + off + 0.2 + i * 0.42, 4.5, w.z1 + 1.28, 0.3, 0.3, 0.3, ['flower_red', 'flower_yellow', 'flower_pink'][i % 3], 1);
  }
  // the door, 2 x 3, off-centre, under a porch: two posts, a lean-to slate hood, a step
  const dx = w.x0 + 4;
  kit.fill(dx, 0, w.z1, dx + 1, 2, w.z1, 'door');
  kit.fill(dx - 1, 0, w.z1 + 1, dx + 2, 0, w.z1 + 1, 'stone');
  for (const px of [dx - 1, dx + 2]) kit.detail(px + 0.1, 0.5, w.z1 + 1.9, px + 0.5, 4, w.z1 + 2.3, 'timber');
  kit.detail(dx - 1.5, 3.9, w.z1 + 0.9, dx + 3.5, 4.2, w.z1 + 2.5, 'oxblood');
  kit.detail(dx - 1.6, 3.7, w.z1 + 0.9, dx + 3.6, 3.9, w.z1 + 2.5, 'timber');
  kit.fill(dx - 1, 0, w.z1 + 2, dx + 2, 0, w.z1 + 2, 'stone'); // a second step; stays inside the 10-deep footprint
  kit.lantern(dx - 0.8, 3.2, w.z1 + 2.0);
  kit.lantern(dx + 2.8, 3.2, w.z1 + 2.0);
  kit.anchor('scribeCottage_lantern0', dx - 0.8, 3.2, w.z1 + 2.0);
  kit.anchor('scribeCottage_lantern1', dx + 2.8, 3.2, w.z1 + 2.0);
  // sides: a window each, west and east, and a back window pair
  faceWindow(kit, { axis: 'z', fixed: w.x0, dir: -1 }, at.z - 1, 1, 2, 2, { shutter: null });
  faceWindow(kit, { axis: 'z', fixed: w.x1, dir: 1 }, at.z - 1, 1, 2, 2, { shutter: null });
  faceWindow(kit, { axis: 'z', fixed: w.x0, dir: -1 }, at.z - 1, 4, 2, 2, { lintel: false, mullion: false });
  for (const off of [2, 8]) faceWindow(kit, { axis: 'x', fixed: w.z0, dir: -1 }, w.x0 + off, 2, 2, 2, {});
  // chimney on the east end
  const cx = w.x1 - 2;
  kit.fill(cx, 6, at.z - 1, cx + 1, 10, at.z, 'brick');
  kit.detail(cx - 0.2, 10.0, at.z - 1.2, cx + 2.2, 10.35, at.z + 1.2, 'stone');
  kit.detail(cx + 0.4, 10.35, at.z - 0.6, cx + 1.6, 11, at.z + 0.6, 'iron');
  // a dormer window on the south slope
  kit.fill(w.x0 + 5, 6, f.z1 - 1, w.x0 + 6, 7, f.z1 - 1, 'cream');
  kit.fill(w.x0 + 5, 6, f.z1, w.x0 + 6, 6, f.z1, 'window');
  kit.detail(w.x0 + 4.6, 7.0, f.z1 - 1.5, w.x0 + 7.4, 7.3, f.z1 + 0.5, 'timber');
  kit.anchor('scribeCottage_door', dx + 1, 0, f.z1 + 1.5);
  kit.anchor('scribeCottage_chimney', cx + 1, 11, at.z);
  kit.anchor('scribeCottage_ridge', at.x, 11, at.z);
  kit.count('scribe cottage');
}
