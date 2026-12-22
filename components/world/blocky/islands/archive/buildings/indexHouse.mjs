// Ported as written from the founder-approved look sample (look-samples commit 8a8aeba, blocky/islands/archive/buildings/indexHouse.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The Index House (island 05): a small wooden card-catalogue of a building with 20 drawers on its south face. Footprint 10 x 8 blocks
// (5 x 4 m), 9 blocks (4.5 m) tall measured to the top of the brass parapet. Front = SOUTH. build(kit, at, opts = {}): at = the centre
// cell (cells at.x-5 .. at.x+4, at.z-4 .. at.z+3).
// Drawers: 5 columns x 4 rows, each front 1.8 x 1.65 blocks, rows from y 1 to y 8. One drawer stands open 1 block (row 2, column 3);
// opts.open = [row, col] chooses another, opts.open === null shows all closed. The scene animates a drawer by moving its detail boxes:
// kit.anchor('indexHouse_drawer<row>_<col>') = front-face centre of every drawer (absolute blocks).
// Anchors (relative to at): indexHouse_door (5.5, 0, 0) east side; indexHouse_lantern0 (4.6, 6.3, 4.8); indexHouse_roof (0, 9, 0).
// Lit: east door lantern, a west window, a roof lantern, two glowing drawer labels (the open drawer and one more).

import { footprint, faceWindow } from '../lib.mjs';

export function build(kit, at, opts = {}) {
  const f = footprint(at, 10, 8);
  const open = opts.open === undefined ? [2, 3] : opts.open;
  kit.fill(f.x0, 0, f.z0, f.x1, 0, f.z1, 'stone');
  kit.fill(f.x0, 1, f.z0, f.x1, 7, f.z1, 'plank_dark');
  kit.fill(f.x0, 8, f.z0, f.x1, 8, f.z1, 'strata_slate');
  // brass parapet, a 0.3 block rim round the roof, and corner studs
  const e = 0.35;
  kit.detail(f.x0, 8.9, f.z0, f.x1 + 1, 9, f.z0 + e, 'brass');
  kit.detail(f.x0, 8.9, f.z1 + 1 - e, f.x1 + 1, 9, f.z1 + 1, 'brass');
  kit.detail(f.x0, 8.9, f.z0, f.x0 + e, 9, f.z1 + 1, 'brass');
  kit.detail(f.x1 + 1 - e, 8.9, f.z0, f.x1 + 1, 9, f.z1 + 1, 'brass');
  kit.detail(f.x0 - 0.15, 8.0, f.z0 - 0.15, f.x1 + 1.15, 8.9, f.z1 + 1.15, 'brass', {});
  // drawers on the south face
  const zf = f.z1 + 1;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) {
      const x = f.x0 + c * 2;
      const y = 1.05 + r * 1.74;
      const isOpen = open && open[0] === r && open[1] === c;
      const out = isOpen ? 1.0 : 0;
      kit.detail(x + 0.05, y, zf, x + 1.95, y + 1.64, zf + 0.12, 'plank_dark'); // the drawer's frame
      if (isOpen) {
        // the drawer box slides out: front, two sides, a floor and a stack of cards
        kit.detail(x + 0.12, y + 0.08, zf + out, x + 1.88, y + 1.55, zf + out + 0.22, 'plank');
        kit.detail(x + 0.14, y + 0.1, zf, x + 0.3, y + 1.0, zf + out, 'plank');
        kit.detail(x + 1.7, y + 0.1, zf, x + 1.86, y + 1.0, zf + out, 'plank');
        kit.detail(x + 0.14, y + 0.1, zf, x + 1.86, y + 0.24, zf + out, 'plank');
        kit.detail(x + 0.3, y + 0.24, zf + 0.1, x + 1.7, y + 0.95, zf + out - 0.05, 'parchment');
        kit.detail(x + 0.4, y + 0.95, zf + 0.2, x + 1.6, y + 1.05, zf + out - 0.15, 'oxblood');
      } else {
        kit.detail(x + 0.14, y + 0.08, zf + 0.12, x + 1.86, y + 1.56, zf + 0.3, 'plank');
        kit.detail(x + 0.45, y + 0.95, zf + 0.3, x + 1.55, y + 1.1, zf + 0.4, 'brass'); // the pull
        kit.detail(x + 0.5, y + 0.28, zf + 0.3, x + 1.5, y + 0.62, zf + 0.37, 'parchment'); // the label card
      }
      const lit = (r === 1 && c === 1) || isOpen;
      if (lit) kit.detail(x + 0.6, y + 0.36, zf + out + 0.37, x + 1.4, y + 0.52, zf + out + 0.44, 'glow_amber', { emissive: 1 });
      kit.anchor(`indexHouse_drawer${r}_${c}`, x + 1, y + 0.8, zf + out);
    }
  }
  // base: a stone plinth lip and two steps to the east door
  kit.detail(f.x0 - 0.2, 0, f.z0 - 0.2, f.x1 + 1.2, 0.55, f.z1 + 1.2, 'stone');
  // east door (2 x 3), a lantern, a bench-height step
  kit.fill(f.x1, 1, at.z - 1, f.x1, 3, at.z, 'door');
  kit.fill(f.x1 + 1, 0, at.z - 1, f.x1 + 1, 0, at.z, 'stone');
  kit.detail(f.x1 + 1, 0, at.z - 1.3, f.x1 + 1.3, 4.0, at.z - 1, 'timber');
  kit.detail(f.x1 + 1, 0, at.z + 1, f.x1 + 1.3, 4.0, at.z + 1.3, 'timber');
  kit.detail(f.x1 + 1, 3.9, at.z - 1.3, f.x1 + 1.45, 4.2, at.z + 1.3, 'timber');
  kit.lantern(f.x1 + 1.9, 4.9, at.z + 1.9);
  kit.detail(f.x1 + 1.0, 5.3, at.z + 1.85, f.x1 + 2.05, 5.42, at.z + 1.95, 'iron');
  kit.anchor('indexHouse_lantern0', f.x1 + 1.9, 4.9, at.z + 1.9);
  // west and north windows, small and lit
  faceWindow(kit, { axis: 'z', fixed: f.x0, dir: -1 }, at.z - 1, 3, 2, 3, { shutter: 'shutter_blue', mullion: false });
  for (const off of [2, 6]) faceWindow(kit, { axis: 'x', fixed: f.z0, dir: -1 }, f.x0 + off, 3, 2, 3, { shutter: null });
  // roof: a skylight, a roof lantern post and a brass quill vane
  kit.fill(at.x - 2, 8, at.z - 1, at.x - 1, 8, at.z, 'window');
  kit.detail(f.x1 - 0.3, 9, f.z0 + 0.6, f.x1 + 0.1, 9, f.z0 + 1, 'iron');
  kit.anchor('indexHouse_door', f.x1 + 2.5, 0, at.z);
  kit.anchor('indexHouse_roof', at.x, 9, at.z);
  kit.count('index house');
}
