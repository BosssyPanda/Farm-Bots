// Ported from the founder-approved look sample (look-samples commit 59f111a, blocky/islands/hedge/buildings/cottage.js), option B only. Changes: D0 (imports end in .mjs, shared/ one level up). To re-sync: copy the file again and re-apply the named changes.
// The Gardener's cottage of the Hedge Maze island (brief: 5 x 4 m, 2 storeys, plaster, slate roof, chimney with smoke, porch lantern,
// 2 flower boxes). Footprint 10 x 8 blocks (x, z), 12 blocks tall (measured: chimney top included). The body is 8 x 6 blocks and
// stands in the middle of the footprint; the porch canopy, steps, flower boxes and roof overhang use the one-block margin round it.
// The FRONT (door, porch, lantern) faces SOUTH. The roof ridge runs east-west. The chimney stands in the EAST gable, smoke anchor on top.
// Anchors (absolute blocks, at added):
//   cottage_chimney      = [at.x + 3, 12, at.z - 1.5]  just above the chimney mouth
//   cottage_porchLantern = the lantern centre (absolute blocks)
//   cottage_door         = in front of the door, on the ground (absolute blocks)
// One block is half a metre. y = 0 is the first course above the ground; +z is south, +x is east.

import { faces } from './faces.mjs';

export function build(kit, at) {
  const x0 = at.x - 4; // body west cell
  const x1 = at.x + 3; // body east cell  (8 wide)
  const z0 = at.z - 3; // body north cell
  const z1 = at.z + 2; // body south cell (6 deep)
  const f = faces(kit, x0, x1, z0, z1);
  const cx = at.x; // door column pair is cx-1, cx

  // ------------------------------------------------------------ body: plinth, ground storey, upper storey, plate
  kit.walls(x0, 0, z0, x1, 0, z1, 'cobble');
  kit.fill(x0 + 1, 0, z0 + 1, x1 - 1, 0, z1 - 1, 'plank_dark');
  kit.walls(x0, 1, z0, x1, 4, z1, 'plaster');
  kit.walls(x0, 5, z0, x1, 7, z1, 'plaster');
  kit.walls(x0, 8, z0, x1, 8, z1, 'timber'); // wall plate
  kit.fill(x0 + 1, 8, z0 + 1, x1 - 1, 8, z1 - 1, 'plank');
  // timber frame: corner posts, a middle post on each long side, a belly band between the storeys
  for (const side of ['S', 'N']) for (const u of [x0, x0 + 3, x0 + 4, x1]) for (let y = 1; y <= 7; y++) f.put(side, u, y, 0, 'timber');
  for (const side of ['E', 'W']) for (const u of [z0, z1]) for (let y = 1; y <= 7; y++) f.put(side, u, y, 0, 'timber');
  for (const side of ['S', 'N', 'E', 'W']) {
    const [a, b] = side === 'S' || side === 'N' ? [x0, x1] : [z0, z1];
    for (let u = a; u <= b; u++) f.put(side, u, 5, 0, 'timber');
  }
  // cobble plinth stands out a hair on every side
  f.box('S', x0 - 0.2, 0, 0, x1 + 1.2, 0.7, 0.22, 'cobble');
  f.box('N', x0 - 0.2, 0, 0, x1 + 1.2, 0.7, 0.22, 'cobble');

  // ------------------------------------------------------------ south front: door and porch
  for (let i = 0; i < 2; i++) {
    for (let y = 1; y <= 4; y++) {
      f.put('S', cx - 1 + i, y, 0, 'air');
      f.put('S', cx - 1 + i, y, 1, 'door');
    }
  }
  f.box('S', cx - 1.3, 4.9, 0, cx + 1.3, 5.25, 0.3, 'timber'); // lintel
  f.box('S', cx - 1.25, 1, 0, cx - 1, 5, 0.2, 'timber'); // jambs
  f.box('S', cx + 1, 1, 0, cx + 1.25, 5, 0.2, 'timber');
  f.box('S', cx - 0.45, 2.4, -1, cx - 0.15, 2.7, -0.7, 'iron'); // handle
  f.box('S', cx - 0.95, 3.6, -1, cx + 0.95, 3.7, -0.95, 'iron'); // strap hinges
  f.box('S', cx - 0.95, 1.6, -1, cx + 0.95, 1.7, -0.95, 'iron');
  // the porch: two posts, a lean-to canopy in slate, a step, a hanging lantern
  const pz = z1 + 1; // outer surface z
  f.box('S', cx - 2.2, 0, 0.15, cx - 1.8, 5.2, 0.55, 'timber');
  f.box('S', cx + 1.8, 0, 0.15, cx + 2.2, 5.2, 0.55, 'timber');
  f.box('S', cx - 2.35, 5.2, 0, cx + 2.35, 5.45, 1.3, 'roof_slate_cap'); // beam
  for (let s = 0; s < 3; s++) f.box('S', cx - 2.5, 5.45 + s * 0.3, 0.1 + s * 0.15, cx + 2.5, 5.75 + s * 0.3, 1.5 - s * 0.35, s === 2 ? 'roof_slate_cap' : 'roof_slate');
  kit.fill(cx - 2, 0, pz, cx + 1, 0, pz + 1, 'flagstone'); // step and landing
  kit.fill(cx - 1, 0, pz + 2, cx, 0, pz + 2, 'flagstone');
  kit.detail(cx - 0.2, 4.2, pz + 0.55, cx + 0.2, 5.2, pz + 0.65, 'iron'); // lantern chain
  kit.lantern(cx, 3.7, pz + 0.6);
  kit.anchor('cottage_porchLantern', cx, 3.7, pz + 0.6);
  kit.anchor('cottage_door', cx, 0, pz + 2.2);
  // windows either side of the door, ground storey, with flower boxes
  f.opening('S', x0 + 1, 2, { w: 2, h: 2, shutter: 'shutter_blue' });
  f.opening('S', x1 - 2, 2, { w: 2, h: 2, shutter: 'shutter_blue' });
  for (const wx of [x0 + 1, x1 - 2]) {
    f.box('S', wx - 0.3, 1.3, 0, wx + 2.3, 2.05, 0.55, 'plank_dark'); // box
    for (let i = 0; i < 5; i++) {
      const fx = wx + 0.15 + i * 0.42;
      kit.bit(fx, 2.05, z1 + 1.3, 0.3, 0.28, 0.3, 'leaf', 0.6);
      kit.bit(fx, 2.3, z1 + 1.3, 0.12, 0.3, 0.12, 'stem', 0.8);
      kit.bit(fx, 2.6, z1 + 1.3, 0.3, 0.26, 0.3, ['flower_red', 'flower_cream', 'flower_pink', 'flower_yellow', 'flower_red'][i], 1.2);
    }
  }
  // upper storey: one window above the door with shutters, two small ones
  f.opening('S', cx - 1, 6, { w: 2, h: 2, shutter: 'shutter_blue' });
  f.opening('S', x0 + 1, 6, { w: 1, h: 2, shutters: false });
  f.opening('S', x1 - 1, 6, { w: 1, h: 2, shutters: false });

  // ------------------------------------------------------------ the other faces
  f.opening('W', z0 + 1, 2, { w: 2, h: 2, shutter: 'shutter_green' });
  f.opening('W', z0 + 3, 6, { w: 2, h: 2, shutters: false });
  f.opening('N', x0 + 1, 2, { w: 2, h: 2, shutter: 'shutter_blue' });
  f.opening('N', x1 - 2, 2, { w: 2, h: 2, shutter: 'shutter_blue' });
  f.opening('N', cx - 1, 6, { w: 2, h: 2, shutter: 'shutter_blue' });
  // a back door with a lantern, and a rain barrel under a downpipe
  for (let y = 1; y <= 4; y++) { f.put('N', x0 + 4, y, 0, 'air'); f.put('N', x0 + 4, y, 1, 'door'); }
  f.box('N', x0 + 3.6, 4.9, 0, x0 + 5.4, 5.2, 0.28, 'timber');
  kit.lantern(x0 + 5.8, 3.4, z0 - 0.45);
  f.box('N', x1 - 0.7, 0.8, 0, x1 - 0.45, 8, 0.25, 'iron'); // downpipe
  kit.fill(x1 - 1, 0, z0 - 1, x1 - 1, 1, z0 - 1, 'plank_dark');
  kit.detail(x1 - 1.05, 1.9, z0 - 1.05, x1 + 0.05, 2.1, z0 + 0.05, 'water');
  // east gable: the chimney, flush with the wall, brick
  kit.fill(x1 - 1, 1, at.z - 2, x1, 10, at.z - 1, 'brick');
  kit.anchor('cottage_chimney', x1 + 0.0, 12, at.z - 1.5);

  // ------------------------------------------------------------ roof: three slate courses and a ridge, ridge east-west
  kit.fill(x0, 9, z0, x1, 9, z1, 'roof_slate');
  kit.fill(x0, 10, z0 + 1, x1, 10, z1 - 1, 'roof_slate');
  kit.fill(x0, 11, z0 + 2, x1, 11, z1 - 2, 'roof_slate_cap');
  // the chimney pierces the roof
  kit.fill(x1 - 1, 9, at.z - 2, x1, 11, at.z - 1, 'brick');
  kit.fill(x1 - 1, 11, at.z - 2, x1, 11, at.z - 1, 'stone');
  kit.set(x1 - 1, 11, at.z - 2, 'iron');
  // eave overhang (0.5 block) and barge boards
  f.box('S', x0 - 0.5, 8.4, 0, x1 + 1.5, 9.25, 0.55, 'roof_slate');
  f.box('N', x0 - 0.5, 8.4, 0, x1 + 1.5, 9.25, 0.55, 'roof_slate');
  f.box('W', z0 - 0.3, 8.4, 0, z1 + 1.3, 9.25, 0.5, 'roof_slate');
  f.box('E', z0 - 0.3, 8.4, 0, z1 + 1.3, 9.25, 0.5, 'roof_slate');
  for (const side of ['W', 'E']) for (let s = 0; s < 3; s++) f.box(side, z0 + s - 0.1, 9 + s, 0, z1 - s + 1.1, 10 + s, 0.3, 'roof_slate_cap'); // gable edge boards
  // a dormer on the south slope: a little lit window under its own roof
  kit.fill(cx - 1, 9, z1 - 1, cx, 10, z1 - 1, 'plaster');
  kit.set(cx - 1, 9, z1 - 1, 'window');
  kit.set(cx, 9, z1 - 1, 'window');
  kit.fill(cx - 1, 11, z1 - 2, cx, 11, z1 - 1, 'roof_slate_cap');
  f.box('S', cx - 1, 10, -1, cx + 1, 10.25, -0.1, 'roof_slate_cap');
  // roof relief: two lighter courses, a vent and a weathervane stub on the ridge
  // light spilling from the windows, and one ground lamp by the step
  kit.light(cx, 3, pz + 1, 10);

  kit.count('cottage');
}
