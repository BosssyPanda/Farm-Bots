// The Granary of Windmill Works (island 07): a plank grain store on six staddle stones under a slate roof, with a loft door and a hoist
// beam on the east gable, a flour chute on the north-west corner, a stair of four treads to the south door and a lantern each side.
// One block = 0.5 m. y = 0 is the first course above the ground. +z is south, +x is east. FRONT = SOUTH (toward the camera and the mill yard).
//
// FOOTPRINT (measured by the check script): 16 blocks (x) x 12 blocks (z) x 14 blocks (y 0..13, top at 14.0).
//   cells x = at.x-8 .. at.x+7, z = at.z-6 .. at.z+5. Staddle stones y 0..2 (stem 1 x 1, flat cap 2 x 2 at y 2), floor y 3,
//   plank walls y 4..9 (6 blocks), slate gable roof y 10..13 with the ridge along x (slopes face north and south), overhang 1 block.
// ANCHORS (absolute blocks, at already added; relative to at in brackets):
//   door   (0.5, 0, 6.8) [at.x+0.5, 0, at.z+6.8]   the foot of the steps, on the ground
//   hoist  (9.2, 8.5, 0) [at.x+9.2, 8.5, at.z]      the pulley at the end of the east hoist beam
//   chute  (-9, 3.4, -6.5) [at.x-9, 3.4, at.z-6.5] the lip of the flour chute (flour pours from here toward the north-west)
//   chimney none. lantern0..1: the two lanterns beside the south door.
//   roofRidge (0, 14, 0) [at.x, 14, at.z]           where the cat lies (the mill cat's roof perch, 1 x 1 block of flat roof cap)
// MOVABLE PARTS: none (the loft hoist rope and the flour fall are drawn static / by the island life).
// COLOURS: stone, cobble, plank, plank_dark, timber, roof_slate, roof_slate_cap, window, shutter_blue, rope, iron, brass, flour, flagstone.

import { gable, sack, splitKit } from '../kitx.mjs';

export function build(rawKit, at) {
  const kit = splitKit(rawKit);
  const { x, z } = at;
  const x0 = x - 8;
  const x1 = x + 7;
  const z0 = z - 6;
  const z1 = z + 5;

  // ---- six staddle stones (3 along the long sides x 2 rows): stem + overhanging cap, the cap is the mouse stopper
  const stones = [];
  for (const sx of [x0 + 1, x + 0, x1 - 2]) for (const sz of [z0 + 1, z1 - 2]) stones.push([sx, sz]);
  for (const [sx, sz] of stones) {
    kit.fill(sx, 0, sz, sx, 0, sz, 'cobble');
    kit.fill(sx, 1, sz, sx, 1, sz, 'stone');
    kit.fill(sx - 1, 2, sz - 1, sx + 1, 2, sz + 1, 'stone');
    kit.fill(sx, 2, sz, sx, 2, sz, 'cobble');
    kit.detail(sx - 1.05, 2.0, sz - 1.05, sx + 2.05, 2.15, sz + 2.05, 'cobble');
  }
  // under-floor: a dark shadow board on the front so the stilts read as stilts
  kit.fill(x0 + 2, 2, z0 + 1, x1 - 2, 2, z1 - 1, 'plank_dark');
  // ---- floor and the walls
  kit.fill(x0, 3, z0, x1, 3, z1, 'plank_dark');
  kit.walls(x0, 4, z0, x1, 9, z1, 'plank');
  // vertical battens: every fourth block a timber post on the faces, and a sill band
  for (let i = x0; i <= x1; i += 3) {
    kit.fill(i, 4, z1, i, 9, z1, 'timber');
    kit.fill(i, 4, z0, i, 9, z0, 'timber');
  }
  for (let i = z0; i <= z1; i += 3) {
    kit.fill(x0, 4, i, x0, 9, i, 'timber');
    kit.fill(x1, 4, i, x1, 9, i, 'timber');
  }
  kit.fill(x0, 4, z0, x1, 4, z0, 'timber');
  kit.fill(x0, 4, z1, x1, 4, z1, 'timber');
  kit.fill(x0, 9, z0, x1, 9, z0, 'timber');
  kit.fill(x0, 9, z1, x1, 9, z1, 'timber');
  // ---- roof: ridge along x, 16 + 2 long; slate with a darker eave course, ridge cap, vents and a skylight
  const top = gable(kit, { x0, x1, z0, z1, y: 10, ridge: 'x', over: 1, mat: 'roof_copper', cap: 'roof_copper_cap', fill: 'plank', trim: 'roof_copper_cap' });
  void top;
  // roof vents: two small louvre boxes on the south slope, and a skylight of lit glass
  kit.detail(x - 4.0, 11.9, z + 1.0, x - 2.6, 12.5, z + 2.4, 'timber');
  kit.detail(x - 3.9, 12.5, z + 1.1, x - 2.7, 12.7, z + 2.3, 'roof_slate_cap');
  kit.detail(x + 2.2, 11.9, z + 1.0, x + 3.6, 12.5, z + 2.4, 'timber');
  kit.detail(x + 2.3, 12.5, z + 1.1, x + 3.5, 12.7, z + 2.3, 'roof_slate_cap');
  kit.detail(x - 0.6, 11.55, z + 1.0, x + 0.6, 12.15, z + 1.9, 'window');
  kit.detail(x - 0.8, 11.45, z + 0.85, x + 0.8, 11.6, z + 2.05, 'timber');
  // ridge finials at both ends
  kit.detail(x0 - 1.0, 13.9, z - 0.2, x0 - 0.7, 14.9, z + 0.2, 'iron');
  kit.detail(x1 + 1.8, 13.9, z - 0.2, x1 + 2.1, 14.9, z + 0.2, 'iron');

  // ---- south front: door, steps, two windows, lanterns
  const dx = x - 1; // door cells dx..dx+1
  kit.fill(dx, 4, z1, dx + 1, 7, z1, 'door');
  kit.detail(dx - 0.2, 8.0, z1 + 1.0, dx + 2.2, 8.3, z1 + 1.35, 'timber');
  kit.detail(dx - 0.2, 4.0, z1 + 1.0, dx + 0.0, 8.0, z1 + 1.2, 'timber');
  kit.detail(dx + 2.0, 4.0, z1 + 1.0, dx + 2.2, 8.0, z1 + 1.2, 'timber');
  kit.detail(dx + 1.65, 5.2, z1 + 1.0, dx + 1.85, 5.6, z1 + 1.2, 'brass');
  // porch: stair of four treads, 3 wide, down to the ground
  for (let k = 0; k < 4; k++) kit.fill(dx - 1, 3 - k, z1 + 1 + k, dx + 2, 3 - k, z1 + 1 + k, k % 2 ? 'plank' : 'plank_dark');
  kit.detail(dx - 1.4, 0.5, z1 + 1, dx - 1.1, 3.8, z1 + 5, 'timber');
  kit.detail(dx + 3.1, 0.5, z1 + 1, dx + 3.4, 3.8, z1 + 5, 'timber');
  // a rise to the loft hatch, windows
  for (const wx of [x - 6, x + 5]) {
    kit.fill(wx, 6, z1, wx, 7, z1, 'window');
    kit.detail(wx - 0.5, 6.0, z1 + 1.0, wx + 1.5, 6.25, z1 + 1.3, 'timber');
    kit.detail(wx - 0.6, 6.2, z1 + 1.0, wx - 0.1, 8.0, z1 + 1.2, 'shutter_blue');
    kit.detail(wx + 1.1, 6.2, z1 + 1.0, wx + 1.6, 8.0, z1 + 1.2, 'shutter_blue');
  }
  kit.detail(dx - 1.9, 5.2, z1 + 1.0, dx - 1.7, 5.9, z1 + 1.1, 'iron');
  kit.lantern(dx - 1.5, 5.6, z1 + 1.4);
  kit.lantern(dx + 3.4, 5.6, z1 + 1.4);
  kit.light(dx + 0.5, 4, z1 + 3, 13);

  // ---- east gable: loft door, a hoist beam out over the yard, a pulley and a hanging rope with a sack
  kit.fill(x1, 6, z - 1, x1, 8, z, 'door');
  kit.detail(x1 + 1.0, 5.7, z - 1.4, x1 + 1.2, 9.0, z - 1.2, 'timber');
  kit.detail(x1 + 1.0, 5.7, z + 1.2, x1 + 1.2, 9.0, z + 1.4, 'timber');
  kit.detail(x1 + 1.0, 8.9, z - 1.4, x1 + 1.2, 9.1, z + 1.4, 'timber');
  kit.detail(x1 + 1, 11.1, z - 0.25, x1 + 4.4, 11.5, z + 0.25, 'timber');
  kit.detail(x1 + 1.4, 10.6, z - 0.2, x1 + 2.8, 11.1, z + 0.2, 'plank_dark');
  kit.detail(x1 + 4.0, 10.55, z - 0.35, x1 + 4.6, 11.1, z + 0.35, 'brass');
  kit.detail(x1 + 4.25, 6.1, z - 0.04, x1 + 4.35, 10.55, z + 0.04, 'rope');
  sack(kit, x1 + 3.5, 4.5, z - 0.7, 'flour', { w: 1.5, d: 1.4, h: 1.6 });
  kit.detail(x1 + 4.25, 6.1, z - 0.04, x1 + 4.35, 6.2, z + 0.04, 'rope');

  // ---- north-west corner: the flour chute, a wooden trough that steps out and down off the rim side
  kit.detail(x0 - 0.2, 3.0, z0 - 0.2, x0 + 1.4, 3.4, z0 + 1.4, 'plank_dark');
  for (let i = 0; i < 5; i++) {
    const cx = x0 - 0.5 - i * 0.8;
    const cz = z0 - 0.5 - i * 0.8;
    const cy = 3.2 - i * 0.55;
    kit.detail(cx - 0.55, cy, cz - 0.55, cx + 0.55, cy + 0.18, cz + 0.55, 'plank');
    kit.detail(cx - 0.6, cy + 0.18, cz - 0.6, cx - 0.45, cy + 0.6, cz + 0.6, 'plank_dark');
    kit.detail(cx + 0.45, cy + 0.18, cz - 0.6, cx + 0.6, cy + 0.6, cz + 0.6, 'plank_dark');
  }
  // north face: a shuttered window and the stacked bags under the eave
  kit.fill(x - 3, 6, z0, x - 3, 7, z0, 'window');
  kit.detail(x - 3.6, 6.0, z0 - 0.3, x - 1.9, 6.25, z0, 'timber');
  kit.detail(x - 3.55, 6.2, z0 - 0.2, x - 3.05, 8.0, z0, 'shutter_blue');
  kit.detail(x - 1.95, 6.2, z0 - 0.2, x - 1.45, 8.0, z0, 'shutter_blue');
  // west face: a plain door with a ladder prop is done by the plan; two windows
  for (const wz of [z - 3, z + 2]) {
    kit.fill(x0, 6, wz, x0, 7, wz, 'window');
    kit.detail(x0 - 0.3, 6.0, wz - 0.5, x0, 6.25, wz + 1.5, 'timber');
    kit.detail(x0 - 0.2, 6.2, wz - 0.55, x0, 8.0, wz - 0.05, 'shutter_blue');
    kit.detail(x0 - 0.2, 6.2, wz + 1.05, x0, 8.0, wz + 1.55, 'shutter_blue');
  }
  // sacks at the foot of the steps and a flour dust skirt on the stones
  sack(kit, dx - 4.2, 0, z1 + 2.2, 'flour', { w: 1.5, d: 1.4, h: 1.5 });
  sack(kit, dx - 2.6, 0, z1 + 2.6, 'barley', { w: 1.5, d: 1.4, h: 1.5 });
  sack(kit, dx + 4.0, 0, z1 + 2.2, 'flour', { w: 1.5, d: 1.4, h: 1.5 });
  kit.detail(dx + 5.6, 0, z1 + 2.8, dx + 6.4, 0.2, z1 + 3.5, 'flour');

  kit.anchor('granary', x, 0, z);
  kit.anchor('granary_door', x + 0.5, 0, z + 6.8);
  kit.anchor('granary_hoist', x + 9.2, 8.5, z);
  kit.anchor('granary_chute', x - 9, 3.4, z - 6.5);
  kit.anchor('granary_roof', x, 14, z);
  kit.count('granary');
}
