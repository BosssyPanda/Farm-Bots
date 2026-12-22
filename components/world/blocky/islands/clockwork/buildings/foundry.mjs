// Ported as written from the founder-approved look sample (look-samples commit b452884, blocky/islands/clockwork/buildings/foundry.js, option B only). Changes: D0, CW1 (the belt's five parts are drawn and moved by the world, not baked). To re-sync: copy the file again and re-apply the named changes.
// Clockwork Workshop: the Foundry. 14 x 8 m = 28 x 16 blocks (x, z), brick, three saw-tooth roofs to 6.5 m (13 blocks), two brick
// smokestacks to 9 m (18 blocks), four forge-lit arches in the south face, a 12 m conveyor in front of it.
// FOOTPRINT (relative to at, at = centre block; x -14..13, z -8..7 cells): the building proper is 28 x 16; the conveyor stands 2..5
// cells in front (south) of it and the whole is 28 wide (x) by 22 deep (z -8..13); height 18 blocks (the stack caps).
// ANCHORS (absolute blocks): stackA, stackB (the stack mouths, for smoke), arch0..arch3 (centres of the forge mouths, for sparks),
//   door (west door, where the rail enters: x -14, z 0), belt0 (belt west end) belt1 (east end), roofVent0..2
// Movable parts: none (the belt slats are baked; the scene may add a moving belt later).

import { wrap } from '../kitUtil.mjs';

const W = 28;
const D = 16;

export function build(rawKit, at, opts = {}) {
  const kit = wrap(rawKit);
  const x0 = at.x - 14;
  const z0 = at.z - 8;
  const x1 = x0 + W - 1;
  const z1 = z0 + D - 1; // south edge row
  const F = (a, b, c, d, e, f, n) => kit.fill(a, b, c, d, e, f, n);

  // stone plinth and brick walls to y 7 (4 m); brick is a 'mix', so give it courses with two iron bands
  F(x0, 0, z0, x1, 0, z1, 'stone');
  kit.walls(x0, 1, z0, x1, 7, z1, 'brick');
  F(x0 + 1, 0, z0 + 1, x1 - 1, 0, z1 - 1, 'iron'); // the floor
  for (const y of [3, 7]) {
    for (let x = x0; x <= x1; x++) { kit.set(x, y, z1, 'iron'); kit.set(x, y, z0, 'iron'); }
    for (let z = z0; z <= z1; z++) { kit.set(x0, y, z, 'iron'); kit.set(x1, y, z, 'iron'); }
  }
  // brick piers on the south face every 6 cells, one block proud
  const archX = [x0 + 2, x0 + 9, x0 + 15, x0 + 22]; // 4-wide arches at cells 2..5, 9..12, 15..18, 22..25 (piers 2, 3, 2, 3, 2 wide)
  const pillars = [[x0, x0 + 1], [x0 + 6, x0 + 8], [x0 + 13, x0 + 14], [x0 + 19, x0 + 21], [x0 + 26, x0 + 27]];
  for (const [a, b] of pillars) F(a, 1, z1 + 1, b, 7, z1 + 1, 'brick');
  for (const [a, b] of pillars) F(a, 8, z1 + 1, b, 8, z1 + 1, 'stone'); // cornice caps
  // forge arches: opening 4 wide x 5 tall (y 1..5) with a rounded top (y 5 uses 2 centre cells), forge glow set one block inside
  archX.forEach((ax, i) => {
    F(ax, 1, z1, ax + 3, 4, z1, 'air');
    F(ax + 1, 5, z1, ax + 2, 5, z1, 'air');
    F(ax, 1, z1 - 1, ax + 3, 4, z1 - 1, 'forge');
    F(ax + 1, 5, z1 - 1, ax + 2, 5, z1 - 1, 'forge');
    F(ax + 1, 1, z1 - 1, ax + 2, 1, z1 - 1, 'forge');
    // lit furnace body behind the mouth: darker iron box with a bright slot, so it reads as a furnace not a wall
    F(ax, 1, z1 - 2, ax + 3, 5, z1 - 2, 'iron');
    F(ax + 1, 2, z1 - 2, ax + 2, 3, z1 - 2, 'forge');
    // arch frame: iron on both jambs and the keystone
    for (const x of [ax - 1, ax + 4]) F(x, 1, z1, x, 5, z1, 'iron');
    F(ax, 6, z1, ax + 3, 6, z1, 'iron');
    F(ax + 1, 5, z1, ax + 2, 5, z1, 'air');
    kit.set(ax, 5, z1, 'iron');
    kit.set(ax + 3, 5, z1, 'iron');
    // forge light on the ground in front: a few warm cells and a lit mouth
    F(ax, -1, z1 + 1, ax + 3, -1, z1 + 2, 'iron');
    kit.light(ax + 2, 2, z1 + 1, 13);
    kit.anchor(`arch${i}`, ax + 2, 3, z1 + 0.6);
    // a brass nameplate above each arch and a small lit window above that
    kit.detail(ax + 0.5, 7.0, z1 + 1.0, ax + 3.5, 7.7, z1 + 1.12, 'brass');
    // hot-glow ledge: ash and a coal bucket
    kit.detail(ax + 0.4, 0, z1 + 0.8, ax + 1.4, 0.5, z1 + 1.5, 'iron');
  });
  // a row of small lit windows high in the south wall between the arches' cornice and the saw-tooth (y 7 is the iron band)
  // west and east walls: tall arched windows, lit, and a big west door for the rail (x0, z mid)
  for (const z of [z0 + 3, z0 + 12]) for (const x of [x0, x1]) {
    F(x, 3, z, x, 5, z + 1, 'window');
    kit.detail(x === x0 ? x - 0.12 : x + 1, 2.6, z - 0.2, x === x0 ? x : x + 1.12, 2.9, z + 1.2 + 0.0, 'stone');
  }
  F(x0, 1, z0 + 7, x0, 5, z0 + 8, 'air'); // west door: the rail enters here (2 wide, 5 tall)
  F(x0 + 1, 1, z0 + 7, x0 + 1, 5, z0 + 8, 'forge'); // lit interior beyond
  F(x0, 6, z0 + 6, x0, 6, z0 + 9, 'iron');
  for (const z of [z0 + 6, z0 + 9]) F(x0, 1, z, x0, 5, z, 'iron');
  // north wall: three round windows (lit) under the saw-tooth
  for (const x of [x0 + 5, x0 + 14, x0 + 22]) F(x, 4, z0, x + 1, 5, z0, 'window');

  // saw-tooth roof: three bays along x (9, 9, 10 cells). Each bay rises from the wall top (y 8) to y 13 toward the east and ends in a
  // vertical lit glazing face (north-light style, here east-facing) that is 3 blocks tall: the silhouette from the south is three teeth.
  const bays = [[0, 8], [9, 17], [18, 27]];
  bays.forEach(([a, b], bi) => {
    const len = b - a;
    for (let i = 0; i <= len; i++) {
      const top = 8 + Math.round((i / len) * 4); // 8..12
      const x = x0 + a + i;
      for (let z = z0; z <= z1; z++) {
        for (let y = 8; y <= top; y++) kit.set(x, y, z, y === top ? (z === z0 || z === z1 ? 'roof_slate_cap' : 'roof_slate') : 'iron');
      }
      // the roof sheet is a shell: hollow the inside
      for (let z = z0 + 1; z <= z1 - 1; z++) for (let y = 8; y < top; y++) kit.set(x, y, z, 'air');
    }
    // vertical glazing on the tall end of the tooth (east face of the bay, 3 tall, lit)
    const gx = x0 + b;
    for (let z = z0 + 1; z <= z1 - 1; z++) {
      F(gx, 8, z, gx, 9, z, 'iron');
      F(gx, 10, z, gx, 12, z, (z - z0) % 4 < 2 ? 'forge' : 'iron');
    }
    F(gx, 8, z0, gx, 12, z0, 'brick');
    F(gx, 8, z1, gx, 12, z1, 'brick');
    // gable end bricks (south and north) follow the sloped profile (already set as roof/iron); finish with brick facing south below the slope
    for (let i = 0; i <= len; i++) {
      const top = 8 + Math.round((i / len) * 4);
      for (let y = 8; y < top; y++) kit.set(x0 + a + i, y, z1, 'brick');
      kit.set(x0 + a + i, top, z1, 'stone');
    }
    // roof vent on each tooth
    const vx = x0 + a + Math.floor(len / 2);
    const vz = z0 + 5 + bi * 3;
    const vy = 8 + Math.round((Math.floor(len / 2) / len) * 4) + 1;
    F(vx, vy, vz, vx + 1, vy + 1, vz + 1, 'iron');
    kit.detail(vx - 0.2, vy + 2, vz - 0.2, vx + 2.2, vy + 2.25, vz + 2.2, 'roof_slate_cap');
    kit.anchor(`roofVent${bi}`, vx + 1, vy + 2, vz + 1);
  });

  // two smokestacks (3 x 3, brick, to y 17) at the north corners, banded, with a flared lip and a dark mouth
  for (const [i, sx] of [[0, x0 + 3], [1, x1 - 5]]) {
    const sz = z0 + 1;
    F(sx, 8, sz, sx + 2, 15, sz + 2, 'brick');
    F(sx, 16, sz, sx + 2, 16, sz + 2, 'iron');
    F(sx, 17, sz, sx + 2, 17, sz + 2, 'stone');
    F(sx + 1, 17, sz + 1, sx + 1, 17, sz + 1, 'iron');
    for (const y of [10, 13]) kit.detail(sx - 0.15, y, sz - 0.15, sx + 3.15, y + 0.5, sz + 3.15, 'iron');
    F(sx - 1, 8, sz - 1, sx + 3, 8, sz + 3, 'stone'); // foot
    kit.detail(sx - 0.2, 17.95, sz - 0.2, sx + 3.2, 18.0, sz + 3.2, 'iron');
    kit.anchor(`stack${i ? 'B' : 'A'}`, sx + 1.5, 18, sz + 1.5);
  }

  // conveyor in front: 12 m (24 blocks) long, x0+3 .. x0+26, 2 cells wide, belt at y 1 (0.5..1 m) on trestles
  const cz = z1 + 4;
  const bx0 = x0 + 2;
  const bx1 = x0 + 25;
  F(bx0, 1, cz, bx1, 1, cz + 1, 'iron');
  for (let x = bx0; x <= bx1; x++) if ((x - bx0) % 2 === 0) kit.detail(x, 1.9, cz + 0.1, x + 0.8, 2.0, cz + 0.9, 'steel');
  for (const x of [bx0, bx0 + 6, bx0 + 12, bx0 + 18, bx1]) { F(x, 0, cz, x, 0, cz, 'iron'); F(x, 0, cz + 1, x, 0, cz + 1, 'iron'); }
  F(bx0 - 1, 1, cz, bx0 - 1, 2, cz + 1, 'brass'); // end rollers
  F(bx1 + 1, 1, cz, bx1 + 1, 2, cz + 1, 'brass');
  kit.detail(bx0, 2.0, cz - 0.1, bx1 + 1, 2.4, cz, 'iron'); // side guard rails
  kit.detail(bx0, 2.0, cz + 2, bx1 + 1, 2.4, cz + 2.1, 'iron');
  // parts riding the belt: little steel plates, gears and brass blocks, spaced
  // CW1: the five parts are not baked: the world moves them along the belt (world.mjs BELT_PARTS), from these same places.
  kit.anchor('belt0', bx0, 2, cz + 1);
  kit.anchor('belt1', bx1, 2, cz + 1);
  kit.anchor('door', x0, 0, z0 + 8);
  kit.count('foundry');
  void opts;
}
