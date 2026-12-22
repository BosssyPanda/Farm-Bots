// The Forge of Windmill Works (island 07): a brick smithy on a stone base with a wide open bay facing south, a glowing hearth and anvil
// inside, a slate roof with a copper ridge, and a 12 m brick stack at the north-east corner that carries the smoke and the sparks.
// One block = 0.5 m. y = 0 is the first course above the ground. +z is south, +x is east. FRONT = SOUTH.
//
// FOOTPRINT (measured): 12 blocks (x) x 10 blocks (z) x 24 blocks (y 0..23, top at 24.0; the building itself is 10 tall, the stack 24).
//   cells x = at.x-6 .. at.x+5, z = at.z-5 .. at.z+4. Stone base y 0..1, brick walls y 2..5, slate gable roof y 6..9 with the ridge along x
//   (cap in copper), overhang 1 block. The bay is x at.x-5 .. at.x (6 wide), y 0..3 open to the south; the hearth stands against the north
//   wall. The stack is 3 x 3 (x at.x+3 .. at.x+5, z at.z-5 .. at.z-3), brick with copper bands, an iron cap ring at y 23.
// ANCHORS (absolute blocks, at already added; relative to at in brackets):
//   forge_door (-2.5, 0, 5.8)   the ground point in front of the bay
//   forge_stack (4.5, 24, -3.5) the centre of the stack mouth (smoke starts here)
//   forge_hearth (-2.5, 2.5, -3.5) the glowing coals (sparks start here)
//   forge_spark (6.6, 4, 0)     the east wall, where sparks fall toward the rim
//   lantern0..1 beside the bay.
// COLOURS: cobble, stone, brick, roof_slate, copper, iron, coal, ember, plank_dark, timber, metal, water, crate, window, rope.

import { gable, splitKit } from '../kitx.mjs';

export function build(rawKit, at) {
  const kit = splitKit(rawKit);
  const { x, z } = at;
  const x0 = x - 6;
  const x1 = x + 5;
  const z0 = z - 5;
  const z1 = z + 4;

  kit.fill(x0, 0, z0, x1, 1, z1, 'cobble');
  kit.fill(x0 + 1, 0, z0 + 1, x1 - 1, 1, z1 - 1, 'stone');
  kit.walls(x0, 2, z0, x1, 5, z1, 'brick');
  // clear the interior of the bay (hollow room) and the floor
  kit.fill(x0 + 1, 0, z0 + 1, x1 - 1, 5, z1 - 1, 'air');
  kit.fill(x0 + 1, -1, z0 + 1, x1 - 1, -1, z1 - 1, 'cobble');
  // dividing wall: the bay is x0+1..x+0; east of it a closed store room
  kit.fill(x + 1, 0, z0, x + 1, 5, z1, 'brick');
  kit.fill(x + 1, 0, z0, x + 1, 1, z1, 'cobble');
  // the bay: an opening 6 wide x 4 tall in the south wall
  kit.fill(x - 5, 0, z1, x, 3, z1, 'air');
  kit.fill(x - 5, 0, z1, x, 0, z1, 'cobble');
  // east end store room gets a floor
  kit.fill(x + 2, -1, z0 + 1, x1 - 1, -1, z1 - 1, 'plank_dark');
  // lintel beam over the bay, with corbels
  kit.fill(x - 6, 4, z1, x + 1, 4, z1, 'timber');
  kit.detail(x - 5.3, 3.0, z1 + 0.0, x - 4.4, 4.0, z1 + 0.5, 'timber');
  kit.detail(x + 0.4, 3.0, z1 + 0.0, x + 1.3, 4.0, z1 + 0.5, 'timber');
  // brick courses with a lighter band
  for (let xx = x0; xx <= x1; xx++) { kit.set(xx, 3, z0, 'stone'); }
  kit.fill(x0, 3, z0, x0, 3, z1, 'stone');
  kit.fill(x1, 3, z0, x1, 3, z1, 'stone');
  kit.fill(x + 1, 3, z1, x1, 3, z1, 'stone');

  // roof
  gable(kit, { x0, x1, z0, z1, y: 6, ridge: 'x', over: 1, mat: 'roof_slate', cap: 'copper', fill: 'brick', trim: 'roof_slate_cap' });
  // the gable ends read dark under the eave: a smoke louvre on the south slope
  kit.detail(x - 3.0, 8.0, z + 2.0, x - 1.6, 8.5, z + 3.2, 'timber');
  kit.detail(x - 2.9, 8.5, z + 2.1, x - 1.7, 8.7, z + 3.1, 'iron');
  kit.detail(x + 1.0, 7.9, z + 1.6, x + 2.0, 8.5, z + 2.4, 'timber');

  // ---- the stack: 3 x 3, 24 tall, NE corner
  const sx0 = x + 3;
  const sz0 = z - 5;
  for (let y = 0; y < 18; y++) {
    const band = y === 8 || y === 13 || y === 16;
    const mat = y === 17 ? 'iron' : band ? 'copper' : y < 2 ? 'cobble' : 'brick';
    kit.fill(sx0, y, sz0, sx0 + 2, y, sz0 + 2, mat);
  }
  kit.set(sx0 + 1, 17, sz0 + 1, 'coal'); // the dark mouth
  kit.detail(sx0 - 0.2, 15.8, sz0 - 0.2, sx0 + 3.2, 16.2, sz0 + 3.2, 'iron');
  // a little brick buttress on the south face of the stack at the roof line
  kit.fill(sx0 + 1, 6, sz0 + 3, sx0 + 1, 9, sz0 + 3, 'brick');
  kit.fill(sx0 + 1, 10, sz0 + 3, sx0 + 1, 10, sz0 + 3, 'cobble');

  // ---- inside the bay: hearth, bellows, anvil, quench trough
  const hx = x - 4;
  const hz = z0 + 1;
  kit.fill(hx, 0, hz, hx + 3, 1, hz + 1, 'brick'); // hearth bed
  kit.fill(hx, 2, hz, hx + 3, 2, hz, 'brick');
  kit.fill(hx + 1, 2, hz + 1, hx + 2, 2, hz + 1, 'ember');
  kit.fill(hx + 1, 3, hz + 1, hx + 2, 3, hz + 1, 'ember');
  kit.set(hx, 2, hz + 1, 'coal');
  kit.set(hx + 3, 2, hz + 1, 'coal');
  kit.fill(hx, 3, hz, hx + 3, 4, hz, 'brick'); // hood
  kit.detail(hx - 0.2, 4.0, hz - 0.2, hx + 4.2, 4.4, hz + 1.2, 'iron');
  // bellows: a leather and plank wedge on the hearth's west flank
  kit.detail(hx - 1.5, 1.0, hz + 0.1, hx - 0.1, 1.6, hz + 1.6, 'plank_dark');
  kit.detail(hx - 1.4, 1.6, hz + 0.2, hx - 0.2, 2.2, hz + 1.5, 'door');
  kit.detail(hx - 2.2, 1.9, hz + 0.7, hx - 1.4, 2.1, hz + 1.0, 'iron');
  // anvil on a stump
  const ax = x - 3;
  const az = z - 0;
  kit.fill(ax, 0, az, ax, 1, az, 'log');
  kit.detail(ax - 0.1, 2.0, az - 0.05, ax + 1.2, 2.45, az + 1.05, 'iron');
  kit.detail(ax + 0.25, 2.45, az + 0.15, ax + 0.85, 2.7, az + 0.85, 'iron');
  kit.detail(ax + 1.2, 2.25, az + 0.3, ax + 1.9, 2.4, az + 0.7, 'iron');
  // a bar glowing on the anvil
  kit.detail(ax + 0.2, 2.7, az + 0.4, ax + 1.0, 2.85, az + 0.6, 'ember');
  // quench trough
  kit.fill(x - 1, 0, z - 3, x - 1, 1, z - 3, 'plank_dark');
  kit.detail(x - 1.0, 0.0, z - 3.9, x + 0.0, 0.95, z - 1.1, 'plank_dark');
  kit.detail(x - 0.9, 0.95, z - 3.8, x - 0.1, 1.0, z - 1.2, 'water');
  // tools on the back wall: hammer, tongs
  kit.detail(x - 4.5, 2.6, z0 + 0.95, x - 3.7, 2.8, z0 + 1.05, 'metal');
  kit.detail(x - 4.2, 2.1, z0 + 0.95, x - 4.1, 2.7, z0 + 1.05, 'timber');
  // lighting
  for (let k = 0; k < 3; k++) kit.light(hx + 1 + (k & 1), 3, hz + 2, 15);
  rawKit.glows.push([hx + 2, 3.2, hz + 1.6]);
  rawKit.glows.push([hx + 1.2, 3.0, hz + 2.4]);
  kit.lantern(x - 6.5, 3.2, z1 + 0.6);
  kit.lantern(x + 1.8, 3.2, z1 + 0.6);
  kit.detail(x - 6.8, 2.8, z1 + 0.3, x - 6.5, 3.3, z1 + 0.8, 'iron');
  kit.detail(x + 1.6, 2.8, z1 + 0.3, x + 1.9, 3.3, z1 + 0.8, 'iron');

  // ---- store room: a small lit window on the south wall, coal bin at the east end, window on the east wall
  kit.fill(x + 3, 2, z1, x + 3, 3, z1, 'window');
  kit.detail(x + 2.4, 1.8, z1 + 0.0, x + 4.6, 2.0, z1 + 0.3, 'timber');
  kit.detail(x + 2.3, 2.0, z1 + 0.0, x + 2.7, 4.0, z1 + 0.2, 'timber');
  kit.detail(x + 4.3, 2.0, z1 + 0.0, x + 4.7, 4.0, z1 + 0.2, 'timber');
  kit.fill(x1, 2, z, x1, 3, z, 'window');
  kit.detail(x1, 1.8, z - 0.6, x1 + 0.3, 2.0, z + 1.6, 'timber');
  // outside, east wall: a coal heap and a barrel, sparks fall from here toward the rim
  kit.detail(x1 + 0.9, 0.0, z + 2.2, x1 + 3.2, 0.9, z + 4.3, 'coal');
  kit.detail(x1 + 1.3, 0.9, z + 2.6, x1 + 2.7, 1.4, z + 3.8, 'coal');
  // north face: lean-to woodpile
  kit.detail(x - 4, 0, z0 - 1.2, x + 2, 1.8, z0 - 0.1, 'log');
  kit.detail(x - 4.2, 1.8, z0 - 1.4, x + 2.2, 2.0, z0 + 0.0, 'plank_dark');

  kit.anchor('forge', x, 0, z);
  kit.anchor('forge_door', x - 2.5, 0, z + 5.8);
  kit.anchor('forge_stack', x + 4.5, 18, z - 3.5);
  kit.anchor('forge_hearth', hx + 2, 3, hz + 1);
  kit.anchor('forge_spark', x + 6.6, 4, z);
  kit.count('forge');
}
