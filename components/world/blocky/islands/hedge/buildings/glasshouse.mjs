// Ported from the founder-approved look sample (look-samples commit 59f111a, blocky/islands/hedge/buildings/glasshouse.js), option B only. Changes: D0 (imports end in .mjs, shared/ one level up). To re-sync: copy the file again and re-apply the named changes.
// The Glasshouse of the Hedge Maze island (brief: 8 x 5 m, 4 m to the ridge, pale glass with a verdigris frame, glows amber at dusk,
// 12 pots inside). Footprint 16 x 10 blocks (x, z), 8 blocks tall (measured). The body is 14 x 8 blocks inside a one-block margin that
// holds the step, the benches and the roof overhang. The long axis runs east-west; the FRONT (double door, step, lanterns) faces SOUTH.
// The glass is opaque pale blocks (the renderer has no transparency for blocks), so the glow comes from lit panes set in a pattern and
// from the open door, which shows the lit inside: a lantern, two benches and the 12 pots (6 + 6).
// Anchors (absolute blocks): glasshouse_door (on the ground in front of the door), glasshouse_lantern0/1 (the two door lanterns).
// One block is half a metre. y = 0 is the first course above the ground; +z is south, +x is east.

import { faces } from './faces.mjs';

export function build(kit, at) {
  const x0 = at.x - 7; // body west cell (14 wide)
  const x1 = at.x + 6; // body east cell
  const z0 = at.z - 4; // body north cell (8 deep)
  const z1 = at.z + 3; // body south cell
  const f = faces(kit, x0, x1, z0, z1);
  const cx = at.x; // door pair: cx-1, cx

  // plinth and floor
  kit.walls(x0, 0, z0, x1, 0, z1, 'pier_stone');
  kit.fill(x0 + 1, 0, z0 + 1, x1 - 1, 0, z1 - 1, 'flagstone');
  // glass walls, y 1..3, in bays of 3 between verdigris posts; a lit pane pattern so the whole thing glows amber at dusk
  for (const side of ['S', 'N', 'E', 'W']) {
    const [a, b] = side === 'S' || side === 'N' ? [x0, x1] : [z0, z1];
    for (let u = a; u <= b; u++) {
      const bay = Math.floor((u - a) / 3);
      const post = (u - a) % 3 === 0 || u === b;
      for (let y = 1; y <= 3; y++) {
        let name;
        if (post) name = 'verdigris';
        else if (y === 3) name = 'window';
        else name = (bay + y) % 2 === 0 ? 'window' : 'glass';
        f.put(side, u, y, 0, name);
      }
    }
  }
  // corners are verdigris all the way up; a rail at the head of the glass
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) kit.fill(x, 1, z, x, 4, z, 'verdigris');
  kit.walls(x0, 4, z0, x1, 4, z1, 'verdigris');
  // the south double door, 2 blocks wide and 4 high, standing open: the inside shows
  for (let y = 1; y <= 4; y++) for (const x of [cx - 1, cx]) kit.clear(x, y, z1, x, y, z1);
  f.box('S', cx - 1.4, 4.0, 0, cx + 1.4, 4.4, 0.3, 'verdigris');
  f.box('S', cx - 1.3, 1, 0, cx - 1, 4, 0.2, 'verdigris');
  f.box('S', cx + 1, 1, 0, cx + 1.3, 4, 0.2, 'verdigris');
  // open leaves, swung out 90 degrees
  kit.detail(cx - 1.0 - 0.1, 1, z1 + 1, cx - 1.0 + 0.1, 3.9, z1 + 2.5, 'glass');
  kit.detail(cx + 1.0 - 0.1, 1, z1 + 1, cx + 1.0 + 0.1, 3.9, z1 + 2.5, 'glass');
  kit.detail(cx - 1.0 - 0.14, 1, z1 + 1, cx - 1.0 + 0.14, 1.2, z1 + 2.5, 'verdigris');
  kit.detail(cx + 1.0 - 0.14, 1, z1 + 1, cx + 1.0 + 0.14, 1.2, z1 + 2.5, 'verdigris');
  kit.detail(cx - 1.14, 3.7, z1 + 1, cx - 0.86, 3.9, z1 + 2.5, 'verdigris');
  kit.detail(cx + 0.86, 3.7, z1 + 1, cx + 1.14, 3.9, z1 + 2.5, 'verdigris');
  // step and path stones
  kit.fill(cx - 2, 0, z1 + 1, cx + 1, 0, z1 + 1, 'flagstone');
  // two door lanterns on iron brackets
  for (const [i, lx] of [[0, cx - 2.2], [1, cx + 2.7]]) {
    kit.detail(lx - 0.1, 0, z1 + 1.2, lx + 0.1, 4.1, z1 + 1.4, 'iron');
    kit.lantern(lx, 3.6, z1 + 1.3);
    kit.anchor(`glasshouse_lantern${i}`, lx, 3.6, z1 + 1.3);
  }
  kit.anchor('glasshouse_door', cx, 0, z1 + 3);

  // ------------------------------------------------------------ inside: benches, 12 pots, a hanging lantern, light
  for (const [bz, side] of [[z0 + 1, 'N'], [z1 - 2, 'S']]) {
    kit.fill(x0 + 1, 1, bz, x1 - 1, 1, bz + 1, 'plank_dark');
    for (let k = 0; k < 6; k++) {
      const px = x0 + 2 + k * 2;
      kit.fill(px, 2, bz, px, 2, bz, 'roof_terra'); // clay pot
      kit.set(px, 3, bz, k % 3 === 0 ? 'flower_pink' : k % 3 === 1 ? 'flower_yellow' : 'leaf');
      kit.set(px + 1, 2, bz + 1, k % 2 ? 'leaf_light' : 'leaf');
    }
  }
  kit.lantern(at.x + 0.5, 3.2, at.z);
  kit.detail(at.x + 0.4, 3.7, at.z - 0.1, at.x + 0.6, 4.0, at.z + 0.1, 'iron');
  kit.light(at.x, 2, at.z, 13);
  kit.light(at.x - 4, 2, at.z, 11);
  kit.light(at.x + 4, 2, at.z, 11);

  // ------------------------------------------------------------ roof: glass courses with verdigris ribs, ridge cap, finials
  kit.fill(x0, 5, z0, x1, 5, z1, 'glass');
  kit.fill(x0 + 1, 6, z0 + 1, x1 - 1, 6, z1 - 1, 'glass');
  kit.fill(x0 + 2, 7, z0 + 2, x1 - 2, 7, z1 - 2, 'glass');
  // clear the inside of the roof so the lit interior is not a solid block (cheap: only the first two courses are shells)
  kit.clear(x0 + 1, 5, z0 + 1, x1 - 1, 5, z1 - 1);
  kit.clear(x0 + 2, 6, z0 + 2, x1 - 2, 6, z1 - 2);
  kit.fill(x0 + 2, 7, z0 + 2, x1 - 2, 7, z1 - 2, 'glass');
  // ribs every 3 blocks, running up the slope
  for (let u = x0; u <= x1; u += 3) {
    kit.fill(u, 5, z0, u, 5, z0, 'verdigris');
    kit.fill(u, 5, z1, u, 5, z1, 'verdigris');
    kit.fill(u, 6, z0 + 1, u, 6, z0 + 1, 'verdigris');
    kit.fill(u, 6, z1 - 1, u, 6, z1 - 1, 'verdigris');
    kit.fill(u, 7, z0 + 2, u, 7, z0 + 2, 'verdigris');
    kit.fill(u, 7, z1 - 2, u, 7, z1 - 2, 'verdigris');
  }
  // the ridge row is lit: one amber strip along the top of the glass, so the roof glows like the walls
  kit.fill(x0 + 3, 7, z0 + 3, x1 - 3, 7, z1 - 3, 'window');
  for (let u = x0; u <= x1; u += 3) kit.set(u, 7, at.z - 1 + (u % 2), 'verdigris');
  // eave overhang
  f.box('S', x0 - 0.4, 4.6, 0, x1 + 1.4, 5.1, 0.5, 'verdigris');
  f.box('N', x0 - 0.4, 4.6, 0, x1 + 1.4, 5.1, 0.5, 'verdigris');
  // gables: east and west end walls rise to the ridge in glass (the stepped end), framed
  for (const [gx, side] of [[x0, 'W'], [x1, 'E']]) {
    kit.fill(gx, 5, z0 + 1, gx, 5, z1 - 1, 'glass');
    kit.fill(gx, 6, z0 + 2, gx, 6, z1 - 2, 'glass');
    kit.fill(gx, 7, z0 + 3, gx, 7, z1 - 3, 'window');
    f.box(side, z0 + 0.5, 7.9, 0, z1 + 0.5, 8.0, 0.25, 'verdigris');
  }
  // ridge crest: a thin verdigris rail along the ridge and a finial at each end (the top, 8 blocks, is the crest)
  kit.detail(x0 + 2.5, 7.8, at.z - 0.9, x1 - 1.5, 8.0, at.z + 0.9, 'verdigris');
  kit.detail(x0 + 2.2, 7.0, at.z - 0.2, x0 + 2.6, 8.0, at.z + 0.2, 'verdigris');
  kit.detail(x1 - 1.6, 7.0, at.z - 0.2, x1 - 1.2, 8.0, at.z + 0.2, 'verdigris');

  // ------------------------------------------------------------ outside: a tool bench and two pots by the east end, a water barrel
  kit.fill(x1 + 1, 0, z0 + 1, x1 + 1, 0, z0 + 2, 'plank_dark');
  kit.fill(x1 + 1, 1, z0 + 1, x1 + 1, 1, z0 + 2, 'plank');
  kit.set(x1 + 1, 2, z0 + 1, 'roof_terra');
  kit.set(x1 + 1, 3, z0 + 1, 'flower_red');
  kit.set(x1 + 1, 2, z0 + 2, 'roof_terra');
  kit.set(x1 + 1, 3, z0 + 2, 'flower_cream');
  kit.fill(x0 - 1, 0, z1 - 1, x0 - 1, 1, z1 - 1, 'plank_dark');
  kit.detail(x0 - 1.1, 1.9, z1 - 1.1, x0 - 0.1, 2.05, z1 - 0.1, 'water');
  kit.count('glasshouse');
  kit.count('glasshouse pots', 12);
}
