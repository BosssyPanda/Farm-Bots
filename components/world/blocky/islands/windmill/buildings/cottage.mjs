// The small houses of Windmill Works (island 07): the Miller's cottage (cottage), the Wheelwright's shed (wheelwright) and the Bake house
// (bakehouse). All three are plaster walls in a timber frame on a stone foot under a slate roof with the ridge along x; they differ in size,
// storeys, door and what stands outside. One block = 0.5 m. y = 0 is the first course above the ground. +z is south, +x is east. FRONT = SOUTH.
//
// FOOTPRINTS (measured by the check script; all numbers relative to at):
//   cottage     12 (x) x 10 (z) x 13 (y; chimney top at 13.0, ridge at 12.0): cells x at.x-6 .. at.x+5, z at.z-5 .. at.z+4. Two storeys
//               (walls y 0..7), roof y 8..11 (cap row y 11), porch with a lantern, flower boxes, 5 lit windows, chimney on the east gable.
//   wheelwright 12 x 10 x 10: walls y 0..5, roof y 6..9; wide barn doors, a spare sail and three grindstones leaning outside.
//   bakehouse   10 x 10 x 10: cells x at.x-5 .. at.x+4; walls y 0..5, roof y 6..9; a brick oven bulge on the east wall, chimney, a loaf board.
// ANCHORS (absolute blocks, at already added): <name>, <name>_door (front, ground), <name>_chimney (top of the chimney, centre).
// COLOURS: plaster, cream, timber, stone, cobble, roof_slate, roof_slate_cap, window, shutter_blue, door, brick, leaf, flower_red, flower_yellow,
//   lantern, plank, plank_dark, iron, brass, sail_indigo, flagstone, bread.

import { gable, windowAt, sack, splitKit } from '../kitx.mjs';

// shared body: returns the geometry numbers
function body(kit, { x, z, w, d, hWall, plaster = 'plaster', foot = 2 }) {
  const x0 = x - Math.floor(w / 2);
  const x1 = x0 + w - 1;
  const z0 = z - Math.floor(d / 2);
  const z1 = z0 + d - 1;
  kit.fill(x0, 0, z0, x1, foot - 1, z1, 'cobble');
  kit.fill(x0 + 1, 0, z0 + 1, x1 - 1, foot - 1, z1 - 1, 'stone');
  kit.walls(x0, foot, z0, x1, hWall - 1, z1, plaster);
  // timber frame: corner posts, plates and a few studs
  for (const [cx, cz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) kit.fill(cx, foot, cz, cx, hWall - 1, cz, 'timber');
  kit.fill(x0, hWall - 1, z0, x1, hWall - 1, z0, 'timber');
  kit.fill(x0, hWall - 1, z1, x1, hWall - 1, z1, 'timber');
  kit.fill(x0, hWall - 1, z0, x0, hWall - 1, z1, 'timber');
  kit.fill(x1, hWall - 1, z0, x1, hWall - 1, z1, 'timber');
  kit.fill(x0, foot, z1, x1, foot, z1, 'timber');
  kit.fill(x0, foot, z0, x1, foot, z0, 'timber');
  return { x0, x1, z0, z1 };
}

function flowerBox(kit, x, y, z, face, colour) {
  // a box 2 blocks long hanging under a window, with a row of leaf cubes and flower heads
  if (face === 's') {
    kit.detail(x - 0.3, y, z + 1.0, x + 1.8, y + 0.45, z + 1.5, 'plank_dark');
    for (let i = 0; i < 4; i++) {
      kit.bit(x - 0.05 + i * 0.5 + 0.2, y + 0.45, z + 1.25, 0.4, 0.4, 0.35, 'leaf', 1);
      kit.bit(x - 0.05 + i * 0.5 + 0.2, y + 0.85, z + 1.25, 0.28, 0.25, 0.28, i % 2 ? colour : 'flower_cream', 1.4);
    }
  }
}

export function build(rawKit, at) {
  const kit = splitKit(rawKit);
  const { x, z } = at;
  const { x0, x1, z0, z1 } = body(kit, { x, z, w: 12, d: 10, hWall: 8 });
  // storey band between the floors
  kit.fill(x0 + 1, 4, z1, x1 - 1, 4, z1, 'timber');
  kit.fill(x0 + 1, 4, z0, x1 - 1, 4, z0, 'timber');
  kit.detail(x0 - 0.2, 3.85, z1 + 1.0, x1 + 1.2, 4.15, z1 + 1.15, 'timber');
  gable(kit, { x0, x1, z0, z1, y: 8, ridge: 'x', over: 1, mat: 'roof_verd', cap: 'roof_verd_cap', fill: 'plaster', trim: 'roof_verd_cap' });
  // south face: door at x+0..x+1, windows ground and upper
  kit.fill(x, 2, z1, x + 1, 3, z1, 'door');
  kit.fill(x, 0, z1, x + 1, 1, z1, 'stone');
  kit.detail(x - 0.2, 4.0, z1 + 1.0, x + 2.2, 4.2, z1 + 1.35, 'timber');
  kit.detail(x + 1.65, 2.6, z1 + 1.0, x + 1.85, 2.9, z1 + 1.2, 'brass');
  // porch: two posts, a small lean-to roof, a lantern, three steps
  kit.detail(x - 1.1, 0.0, z1 + 2.0, x - 0.8, 4.0, z1 + 2.3, 'timber');
  kit.detail(x + 2.8, 0.0, z1 + 2.0, x + 3.1, 4.0, z1 + 2.3, 'timber');
  kit.fill(x - 1, 4, z1 + 1, x + 2, 4, z1 + 2, 'roof_slate');
  kit.fill(x - 1, 5, z1 + 1, x + 2, 5, z1 + 1, 'roof_slate_cap');
  kit.detail(x - 1.3, 3.9, z1 + 1.0, x + 3.3, 4.25, z1 + 3.0, 'roof_slate_cap');
  kit.fill(x - 1, 0, z1 + 1, x + 2, 0, z1 + 2, 'flagstone');
  kit.lantern(x + 0.5, 3.0, z1 + 2.0);
  kit.detail(x + 0.4, 3.5, z1 + 1.9, x + 0.6, 4.0, z1 + 2.1, 'iron');
  kit.light(x + 0.5, 2, z1 + 3, 13);
  // windows: ground floor two, upper three
  for (const wx of [x - 4, x + 4]) windowAt(kit, wx, 2, z1, 's');
  for (const wx of [x - 4, x, x + 4]) windowAt(kit, wx, 5, z1, 's');
  for (const wx of [x - 4, x + 4]) flowerBox(kit, wx, 1.4, z1, 's', wx < x ? 'flower_red' : 'flower_yellow');
  for (const wx of [x - 4, x + 4]) flowerBox(kit, wx, 4.4, z1, 's', wx < x ? 'flower_yellow' : 'flower_red');
  // north face: two windows, east and west gables: one window each, upper
  for (const wx of [x - 3, x + 3]) windowAt(kit, wx, 2, z0, 'n', { lit: false });
  windowAt(kit, x, 5, z0, 'n');
  windowAt(kit, x0, 5, z, 'w', { lit: true });
  windowAt(kit, x1, 5, z - 2, 'e', { lit: true });
  // chimney on the east gable's ridge side: brick 2 x 2, rising above the ridge to 13.0, a cap and a smoke pot
  const cx = x1 - 2;
  const cz = z + 0;
  kit.fill(cx, 6, cz, cx + 1, 12, cz + 1, 'brick');
  kit.fill(cx, 12, cz, cx + 1, 12, cz + 1, 'cobble');
  kit.detail(cx - 0.2, 12.9, cz - 0.2, cx + 2.2, 13.0, cz + 2.2, 'iron');
  kit.detail(cx + 0.2, 12.5, cz + 0.2, cx + 1.8, 12.9, cz + 1.8, 'coal');
  // a weathered brick shoulder
  kit.detail(cx - 0.3, 8.8, cz - 0.1, cx, 10.0, cz + 2.1, 'brick');
  // east gable: a trellis with climbing leaf, and a rain barrel
  kit.detail(x1 + 1.0, 0.0, z + 1.4, x1 + 1.9, 1.7, z + 2.8, 'plank_dark');
  kit.detail(x1 + 1.05, 1.7, z + 1.45, x1 + 1.85, 1.8, z + 2.75, 'iron');
  kit.detail(x1 + 1.05, 0, z - 2.5, x1 + 1.3, 5.0, z - 0.5, 'plank');
  for (let k = 0; k < 6; k++) kit.bit(x1 + 1.5, 0.5 + k * 0.8, z - 1.6 + (k % 2) * 0.5, 0.4, 0.5, 0.4, k % 3 === 0 ? 'flower_pink' : 'leaf', 1.2);
  // a mounting stone and a bench by the door
  kit.detail(x - 5.8, 0.0, z1 + 1.5, x - 2.6, 0.7, z1 + 2.6, 'plank');
  kit.detail(x - 5.7, 0.7, z1 + 1.6, x - 2.7, 0.9, z1 + 2.5, 'plank_dark');
  kit.anchor('cottage', x, 0, z);
  kit.anchor('cottage_door', x + 0.5, 0, z1 + 4);
  kit.anchor('cottage_chimney', cx + 1, 13, cz + 1);
  kit.count('cottage');
}

export function wheelwright(rawKit, at) {
  const kit = splitKit(rawKit);
  const { x, z } = at;
  const { x0, x1, z0, z1 } = body(kit, { x, z, w: 12, d: 10, hWall: 6, plaster: 'plank', foot: 1 });
  gable(kit, { x0, x1, z0, z1, y: 6, ridge: 'x', over: 1, mat: 'roof_copper', cap: 'roof_copper_cap', fill: 'plank', trim: 'roof_copper_cap' });
  // wide barn doors, 4 x 4 blocks, two leaves, with an iron strap
  kit.fill(x - 2, 1, z1, x + 1, 4, z1, 'door');
  kit.fill(x - 2, 4, z1, x + 1, 4, z1, 'timber');
  for (const dx of [-2, 0]) {
    kit.detail(x + dx + 0.05, 1.1, z1 + 1.0, x + dx + 1.95, 1.3, z1 + 1.15, 'iron');
    kit.detail(x + dx + 0.05, 3.2, z1 + 1.0, x + dx + 1.95, 3.4, z1 + 1.15, 'iron');
  }
  kit.detail(x - 0.1, 1.0, z1 + 1.0, x + 0.1, 4.0, z1 + 1.1, 'timber');
  // windows: small lit panes on the east and west walls and the south corners
  windowAt(kit, x - 5, 3, z1, 's');
  windowAt(kit, x + 3, 3, z1, 's');
  windowAt(kit, x0, 3, z, 'w');
  windowAt(kit, x1, 3, z - 1, 'e');
  // loft hatch in the gable and a lifting beam
  kit.fill(x, 7, z1, x, 8, z1, 'door');
  kit.detail(x - 0.4, 6.7, z1 + 1.0, x + 1.4, 6.9, z1 + 1.3, 'timber');
  kit.detail(x - 0.1, 9.1, z1 + 1.0, x + 1.1, 9.3, z1 + 3.2, 'timber');
  kit.detail(x + 0.4, 6.8, z1 + 3.1, x + 0.6, 9.2, z1 + 3.2, 'rope');
  // chimney, small, brick, west end
  kit.fill(x0 + 2, 6, z - 1, x0 + 3, 9, z, 'brick');
  kit.detail(x0 + 1.8, 9.9, z - 1.2, x0 + 3.2, 10.0, z + 0.2, 'iron');
  // outside: a spare sail leaning on the east wall (a lattice of four bars and cross slats), three grindstones in a row
  kit.line(x1 + 1, 0, z + 3, x1 + 1, 8, z + 1, 'timber');
  for (let k = 0; k < 6; k++) {
    const y = 0.5 + k * 1.2;
    kit.detail(x1 + 0.7, y, z + 3.1 - k * 0.3, x1 + 1.3, y + 0.2, z + 3.5 - k * 0.3 + 1.2, 'timber');
  }
  kit.detail(x1 + 1.0, 0.0, z + 3.0, x1 + 1.6, 9.0, z + 3.3, 'timber');
  kit.detail(x1 + 1.0, 0.0, z + 1.4, x1 + 1.6, 9.0, z + 1.7, 'timber');
  for (let k = 0; k < 7; k++) kit.detail(x1 + 0.95, 0.7 + k * 1.2, z + 1.4, x1 + 1.65, 0.95 + k * 1.2, z + 3.3, 'sail_indigo');
  for (let k = 0; k < 3; k++) {
    const gx = x - 5 + k * 3.4;
    kit.cyl(gx + 1.2, z1 + 3.3, 0, 0, 1.4, 'flagstone');
    kit.cyl(gx + 1.2, z1 + 3.3, 1, 1, 0.9, 'stone');
    kit.set(Math.floor(gx + 1), 1, Math.floor(z1 + 3), 'iron');
  }
  kit.lantern(x - 2.8, 3.4, z1 + 0.7);
  kit.detail(x - 3.0, 3.0, z1 + 0.35, x - 2.7, 3.5, z1 + 0.85, 'iron');
  kit.anchor('wheelwright', x, 0, z);
  kit.anchor('wheelwright_door', x - 0.5, 0, z1 + 5);
  kit.count('wheelwright');
}

export function bakehouse(rawKit, at) {
  const kit = splitKit(rawKit);
  const { x, z } = at;
  const { x0, x1, z0, z1 } = body(kit, { x, z, w: 10, d: 10, hWall: 6, plaster: 'plaster_rose', foot: 1 });
  gable(kit, { x0, x1, z0, z1, y: 6, ridge: 'x', over: 1, mat: 'roof_slate', cap: 'roof_slate_cap', fill: 'plaster_rose', trim: 'roof_slate_cap' });
  kit.fill(x - 1, 1, z1, x, 4, z1, 'door');
  kit.fill(x - 1, 4, z1, x, 4, z1, 'timber');
  kit.detail(x - 1.3, 4.9, z1 + 1.0, x + 1.3, 5.0, z1 + 1.3, 'timber');
  windowAt(kit, x - 4, 2, z1, 's');
  windowAt(kit, x + 3, 2, z1, 's');
  windowAt(kit, x0, 2, z - 1, 'w');
  // brick oven bulge on the east wall: a dome of brick with a lit mouth, and the chimney above it
  kit.fill(x1 + 1, 0, z - 2, x1 + 3, 1, z + 1, 'brick');
  kit.fill(x1 + 1, 2, z - 1, x1 + 2, 2, z, 'brick');
  kit.fill(x1 + 1, 2, z - 2, x1 + 3, 2, z - 2, 'cobble');
  kit.fill(x1 + 1, 2, z + 1, x1 + 3, 2, z + 1, 'cobble');
  kit.fill(x1 + 3, 2, z - 1, x1 + 3, 2, z, 'brick');
  kit.fill(x1 + 3, 0, z - 1, x1 + 3, 1, z, 'ember');
  kit.light(x1 + 3, 1, z, 14);
  kit.fill(x1 - 1, 6, z - 1, x1, 9, z, 'brick');
  kit.detail(x1 - 1.2, 9.9, z - 1.2, x1 + 1.2, 10.0, z + 1.2, 'iron');
  // loaf sign: a board on a bracket, with a plain round loaf shape
  kit.detail(x + 2.4, 4.6, z1 + 1.0, x + 3.0, 4.7, z1 + 2.6, 'iron');
  kit.detail(x + 2.3, 3.0, z1 + 2.5, x + 3.1, 4.6, z1 + 2.7, 'plank_dark');
  kit.detail(x + 2.45, 3.25, z1 + 2.7, x + 2.95, 3.55, z1 + 2.8, 'bread');
  kit.detail(x + 2.35, 3.55, z1 + 2.7, x + 3.05, 4.15, z1 + 2.8, 'bread');
  // a flour sack and a rack of loaves
  sack(kit, x - 5.8, 0, z1 + 1.8, 'flour', { w: 1.5, d: 1.4, h: 1.5 });
  kit.detail(x - 4.0, 0.0, z1 + 1.5, x - 2.2, 0.9, z1 + 2.6, 'plank_dark');
  for (let k = 0; k < 3; k++) kit.detail(x - 3.9 + k * 0.6, 0.9, z1 + 1.7, x - 3.5 + k * 0.6, 1.3, z1 + 2.4, 'bread');
  kit.lantern(x + 2.3, 3.1, z1 + 0.7);
  kit.detail(x + 2.1, 2.7, z1 + 0.4, x + 2.4, 3.2, z1 + 0.9, 'iron');
  kit.anchor('bakehouse', x, 0, z);
  kit.anchor('bakehouse_door', x - 0.5, 0, z1 + 4);
  kit.anchor('bakehouse_chimney', x1, 10, z);
  kit.count('bakehouse');
}
