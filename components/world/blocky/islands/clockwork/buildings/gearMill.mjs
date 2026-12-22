// Ported as written from the founder-approved look sample (look-samples commit b452884, blocky/islands/clockwork/buildings/gearMill.js, option B only). Changes: D0, CW6 (the sample's copper block is named copper_cw: Windmill Works owns copper). To re-sync: copy the file again and re-apply the named changes.
// CLOCKWORK WORKSHOP, option B landmark: the GEAR-AND-WATERWHEEL MILL (clear cold night: all warmth comes from the furnace chimney, the
// windows, the forge-lit cog studs and the lanterns).
// One block = 0.5 m. +z is SOUTH (toward the camera), +x EAST, y = 0 is the first course above the ground (grass is the top of y = -1).
// build(kit, at, opts): at = { x, z } is the block the HOUSE is centred on: the house covers cells at.x-5 .. at.x+4 and at.z-4 .. at.z+3
// (10 x 8 blocks). opts.parts === false leaves out the movable parts (the island plan does that and animates them itself).
//
// SILHOUETTE: where option A is one stepped vertical tower, this is wide and round: a slate-roofed stone-and-timber mill house, a GIANT
// COG (6 m across, a movable part) standing in front of the south wall, a WATERWHEEL (4 m, a movable part) on the east end fed by a
// raised flume from a stone pier with a copper standpipe, and a tall brick CHIMNEY on the west end with a glowing mouth: the one vertical line.
//
// MEASURED (node blocky/islands/clockwork/buildings/gearMillCheck.mjs), relative to at, in blocks: static mill incl. every detail x -8.3 .. 8.0,
// z -9.2 .. 5.0, y 0 .. 29 (16.3 x 14.2 x 29 = 8.2 x 7.1 x 14.5 m); with the movable parts at rest x -8.3 .. 8.1, z -9.2 .. 5.7 (the cog's
// studs stand 0.7 block in front of the wall frame). This is wider than the Gear Tower (12 x 12): the chimney is the 29-block line.
//
// STAGES (y = course): 0-5 pier_stone base (south door in a recess, a lit forge arch at x -4..-3, a lit slot, two lanterns, quoins); 6-13
// plaster_blue upper storey with a plank_dark frame and lit windows on every side; 14-18 slate roof (ridge along x, gables east and west with
// lit windows, two lit dormers, two north skylights, copper ridge finials and studs); chimney x -8..-6, z -2..0, y 0-28 (brick, stone quoins,
// iron bands at y 11 and 17, four glowing vent slits on the south face, a lit grate on the west face, a corbel at y 25, a glowing flue mouth
// y 26-28); stone basin with water (y 0) under the wheel; stone pier (x 6..7, z -9..-7, y 0-9) with a copper standpipe and a lit gauge,
// and a plank flume (floor y 10, water y 11) running south to the wheel top, held by two wall brackets.
//
// ANCHORS, ABSOLUTE block coordinates (kit.anchor). Relative to at they are exactly the numbers below (add at.x, at.z):
//   cogCentre     (0, 10, 5.1)     centre of the giant cog (axis along z; turns about it)
//   wheelCentre   (7, 5, -0.5)     centre of the waterwheel (axis along x)
//   flumeSpill    (7, 10, -0.5)    where the flume water falls onto the wheel
//   chimneyTop    (-7, 29, -1)     top of the chimney (smoke and sparks rise from here)
//   furnace       (-7, 1.5, 0.6)   the chimney foot, south face (small sparks)
//   forgeArch     (-3, 1.5, 4.2)   the lit forge arch in the south wall of the house (sparks and a glow)
//   door          (1, 0, 4.4)      foot of the south door
// Lit lanterns (kit.lantern): (-0.6,2.5,4.45) (2.6,2.5,4.45) beside the door, (6.5,3,-5.55) on the pier, (-5.5,2.4,1.45) on the chimney's south face.
//
// MOVABLE PARTS: MILL_PARTS = { height: 14.5, parts }, METRES, model origin = the centre of the HOUSE footprint on the ground. Boxes
// [x0,y0,z0,x1,y1,z1,colour,emissive?] relative to the part pivot, every edge on the 0.05 m lattice, no overlap inside one part.
//   cog        pivot [0, 5, 2.55]      20 teeth, tip radius 3.0 m, plate 0.5 m thick (z 2.3 .. 2.8), copper rim, iron spokes, brass hub with a
//                                      glowing forge ring and 12 glowing forge studs on the rim (emissive). Turns about z (one turn per 20 s, in 20 steps).
//   waterwheel pivot [3.5, 2.5, -0.25] 16 paddles between two plank rims, tip radius 2.0 m, x 3.0 .. 4.0 m; iron hub; the axle runs back to the
//                                      wall (x 2.5). Turns about x (one turn per 10 s); the paddles at the top catch the flume water.
// millModel() returns a fresh copy.

import { Raster, wheelBoxes, drawParts, splitDetails, deepCopy } from './landmarkKit.mjs';

// ---------------------------------------------------------------- the movable parts
function cogBoxes() {
  const w = wheelBoxes({ rTip: 3.0, rRoot: 2.55, teeth: 20, rim: 0.5, spokes: 6, spokeW: 0.3, hubR: 0.6, hubExtra: 0.15, thick: 0.5, phase: 0, rimColour: 'brass', hubColour: 'brass', spokeColour: 'iron', toothColour: 'brass' });
  // 12 glowing studs on the rim face (+x = the south face after the swap) and a glowing ring on the hub
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6 + Math.PI / 12;
    const z = Math.cos(a) * 2.3;
    const y = Math.sin(a) * 2.3;
    w.force(0.2, y - 0.1, z - 0.1, 0.3, y + 0.1, z + 0.1, 'forge', 1);
  }
  for (let j = -10; j < 10; j++)
    for (let k = -10; k < 10; k++) {
      const d = Math.hypot((j + 0.5) * 0.05, (k + 0.5) * 0.05);
      if (d > 0.27 && d < 0.43) w.force(0.2, (j) * 0.05, (k) * 0.05, 0.3, (j + 1) * 0.05, (k + 1) * 0.05, 'forge', 1);
    }
  w.force(-0.55, -0.15, -0.15, -0.25, 0.15, 0.15, 'iron'); // the axle back to the wall
  // the wheel was built with its plate thickness along x; the cog faces south, so swap x and z
  return w.boxes([0, 0, 0]).map(([x0, y0, z0, x1, y1, z1, c, e]) => (e === undefined ? [z0, y0, x0, z1, y1, x1, c] : [z0, y0, x0, z1, y1, x1, c, e]));
}

function waterwheelBoxes() {
  const r = new Raster();
  const R = 2.0;
  const lat = 42;
  for (let j = -lat; j < lat; j++)
    for (let k = -lat; k < lat; k++) {
      const yy = (j + 0.5) * 0.05;
      const zz = (k + 0.5) * 0.05;
      const d = Math.hypot(yy, zz);
      const a = Math.atan2(yy, zz);
      const cell = (x0, x1, c) => r.box(x0, yy - 0.025, zz - 0.025, x1, yy + 0.025, zz + 0.025, c);
      if (d <= 0.12) cell(-1.0, 0.5, 'iron'); // axle through to the wall (x -1.0 = the wall at 2.5 m)
      else if (d <= 0.28) cell(-0.55, 0.55, 'iron'); // hub
      else if (d <= 0.38) cell(-0.55, 0.55, 'copper_cw'); // hub band
      else {
        // 16 paddles: radial boards between the rims, radius 1.3 .. 1.7
        const f = (((a / (Math.PI / 8)) % 1) + 1) % 1;
        const tang = Math.min(f, 1 - f) * (Math.PI / 8) * d;
        if (d >= 1.45 && d <= 1.9 && tang <= 0.07) cell(-0.4, 0.4, 'plank_dark');
        // two rims and eight spokes on each side
        if (d >= 1.8 && d <= R) {
          cell(-0.5, -0.35, 'plank');
          cell(0.35, 0.5, 'plank');
        } else if (d < 1.8) {
          const g = (((a / (Math.PI / 4)) % 1) + 1) % 1;
          const tg = Math.min(g, 1 - g) * (Math.PI / 4) * d;
          if (tg <= 0.07) {
            cell(-0.5, -0.35, 'plank');
            cell(0.35, 0.5, 'plank');
          }
        }
      }
    }
  // copper straps on the rims at the paddle roots
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const y = Math.sin(a) * 1.9;
    const z = Math.cos(a) * 1.9;
    r.force(-0.52, y - 0.075, z - 0.075, -0.33, y + 0.075, z + 0.075, 'copper_cw');
    r.force(0.33, y - 0.075, z - 0.075, 0.52, y + 0.075, z + 0.075, 'copper_cw');
  }
  return r;
}

function makeParts() {
  return {
    height: 14.5,
    parts: {
      cog: { pivot: [0, 5, 2.55], boxes: cogBoxes() },
      waterwheel: { pivot: [3.5, 2.5, -0.25], boxes: waterwheelBoxes().boxes([0, 0, 0]) },
    },
  };
}

export const MILL_PARTS = makeParts();
export const millModel = () => deepCopy(MILL_PARTS);

// ---------------------------------------------------------------- the static mill
export function build(rawKit, at, opts = {}) {
  const kit = splitDetails(rawKit);
  const ax = at.x;
  const az = at.z;
  const S = (x, y, z, c) => kit.set(ax + x, y, az + z, c);
  const F = (x0, y0, z0, x1, y1, z1, c) => kit.fill(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c);
  const D = (x0, y0, z0, x1, y1, z1, c, o) => kit.detail(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c, o);
  const ringR = (y, x0, z0, x1, z1, c) => {
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (x === x0 || x === x1 || z === z0 || z === z1) S(x, y, z, c);
  };

  // ------------------------------------------------------------ house: base y 0..5, upper storey y 6..13 (cells x -5..4, z -4..3)
  F(-5, 0, -4, 4, 5, 3, 'pier_stone');
  ringR(0, -5, -4, 4, 3, 'cobble');
  for (let y = 0; y <= 5; y++)
    for (const [cx, cz] of [[-5, -4], [4, -4], [-5, 3], [4, 3]]) {
      S(cx, y, cz, y % 2 === 0 ? 'stone' : 'flagstone');
      if (y % 2 === 0) {
        S(cx === -5 ? -4 : 3, y, cz, 'flagstone');
        S(cx, y, cz === -4 ? -3 : 2, 'flagstone');
      }
    }
  ringR(5, -5, -4, 4, 3, 'stone'); // pale cap course under the timber
  F(-5, 6, -4, 4, 13, 3, 'plaster_blue');
  // timber frame: sill beam y 6, top beam y 13, posts at x -5, -2, 1, 4 (N, S) and z -4, -1, 2, 3 (E, W)
  ringR(6, -5, -4, 4, 3, 'plank_dark');
  ringR(13, -5, -4, 4, 3, 'plank_dark');
  for (let y = 7; y <= 12; y++) {
    for (const x of [-5, -2, 1, 4]) {
      S(x, y, -4, 'plank_dark');
      S(x, y, 3, 'plank_dark');
    }
    for (const z of [-4, -1, 2, 3]) {
      S(-5, y, z, 'plank_dark');
      S(4, y, z, 'plank_dark');
    }
  }

  // lit windows: each panel (between posts) gets a 2 x 3 block window on the south and north, 1 x 3 on east/west.
  const winS = (x0) => {
    for (let x = x0; x <= x0 + 1; x++) for (let y = 7; y <= 10; y++) S(x, y, 3, 'window');
    D(x0 - 0.1, 7.7, 4.0, x0 + 2.1, 8, 4.1, 'plank_dark'); // sill
    D(x0 - 0.1, 11, 4.0, x0 + 2.1, 11.2, 4.1, 'plank_dark'); // lintel
    D(x0 + 0.95, 8, 4.0, x0 + 1.05, 11, 4.08, 'plank_dark'); // mullion
    D(x0 - 0.1, 9.5, 4.0, x0 + 2.1, 9.6, 4.06, 'plank_dark'); // transom
  };
  winS(-4);
  winS(-1);
  winS(2);
  const winN = (x0) => {
    for (let x = x0; x <= x0 + 1; x++) for (let y = 8; y <= 10; y++) S(x, y, -4, 'window');
    D(x0 - 0.1, 7.7, -4.1, x0 + 2.1, 8, -4.0, 'plank_dark');
    D(x0 - 0.1, 11, -4.1, x0 + 2.1, 11.2, -4.0, 'plank_dark');
    D(x0 + 0.95, 8, -4.1, x0 + 1.05, 11, -4.0, 'plank_dark');
  };
  winN(-4);
  winN(-1);
  winN(2);
  for (const z of [-3, 0]) {
    // east panels (z -3..-2 and 0..1): 2 wide windows, partly behind the waterwheel and its axle
    for (let zz = z; zz <= z + 1; zz++) for (let y = 8; y <= 10; y++) S(4, y, zz, 'window');
    D(5.0, 7.7, z - 0.1, 5.1, 8, z + 2.1, 'plank_dark');
    D(5.0, 11, z - 0.1, 5.1, 11.2, z + 2.1, 'plank_dark');
  }
  for (const z of [-3, 0]) {
    for (let zz = z; zz <= z + 1; zz++) for (let y = 8; y <= 10; y++) S(-5, y, zz, 'window');
    D(-5.1, 7.7, z - 0.1, -5, 8, z + 2.1, 'plank_dark');
    D(-5.1, 11, z - 0.1, -5, 11.2, z + 2.1, 'plank_dark');
  }

  // South door (x 0..1), recessed one block, with a timber lintel, steps and two lit lanterns on iron arms.
  for (let y = 0; y <= 3; y++) for (const x of [0, 1]) S(x, y, 3, 'air');
  for (const x of [0, 1]) {
    for (let y = 0; y <= 3; y++) S(x, y, 2, 'door');
    S(x, 4, 3, 'plank_dark');
  }
  D(0.95, 0, 3.15, 1.05, 4, 3.25, 'brass');
  D(-0.1, 3.9, 3.0, 2.1, 4.1, 4.1, 'iron');
  for (const x of [-0.6, 2.6]) {
    D(x - 0.1, 3.0, 4.0, x + 0.1, 3.2, 4.35, 'iron');
    kit.lantern(ax + x, 2.5, az + 4.45);
  }
  // low lit slots in the base: south x -4..-3 and 3..? (one block deep), east and north
  for (const x of [-4, -3]) {
    for (let y = 0; y <= 2; y++) {
      S(x, y, 3, 'air');
      S(x, y, 2, 'forge');
    }
    S(x, 3, 3, 'iron');
  }
  D(-3.05, 0, 3.55, -2.95, 3, 3.6, 'iron');
  D(-4, 1.4, 3.55, -2, 1.5, 3.6, 'iron');
  kit.light(ax - 3, 1.5, az + 4.5, 13);
  for (const x of [3]) for (let y = 2; y <= 3; y++) S(x, y, 3, 'window');
  for (const x of [-3, 2]) for (let y = 2; y <= 3; y++) S(x, y, -4, 'window');

  // ------------------------------------------------------------ roof: ridge along x, y 14..18 (45 degrees)
  const rows = [[14, -5, 4], [15, -4, 3], [16, -3, 2], [17, -2, 1], [18, -1, 0]];
  for (const [y, z0, z1] of rows) {
    F(-5, y, z0, 4, y, z1, 'roof_slate');
    // gable faces: plaster inside, the sloping edge keeps the slate
    for (let z = z0 + 1; z <= z1 - 1; z++) {
      S(-5, y, z, 'plaster_blue');
      S(4, y, z, 'plaster_blue');
    }
    S(-5, y, z0, 'plank_dark');
    S(-5, y, z1, 'plank_dark');
    S(4, y, z0, 'plank_dark');
    S(4, y, z1, 'plank_dark');
  }
  F(-5, 18, -1, 4, 18, 0, 'roof_slate_cap');
  for (const x of [-5, 4]) {
    S(x, 18, -1, 'copper_cw');
    S(x, 18, 0, 'copper_cw');
  }
  for (let x = -4; x <= 3; x += 3) D(x + 0.2, 19, -0.2, x + 0.8, 19.4, 0.2, 'copper_cw'); // ridge studs
  // lit gable windows: east z -1..0, west z 1
  for (const [x, z] of [[4, -1], [4, 0], [-5, 1]]) for (const y of [15, 16]) S(x, y, z, 'window');
  // two lit dormers on the south slope (x -4..-3 and 2..3), two skylights on the north slope
  for (const x of [-4, -3, 2, 3]) {
    S(x, 15, 3, 'window');
    S(x, 16, 3, 'roof_slate_cap');
  }
  for (const x of [-4, 2]) D(x - 0.1, 14.95, 4.0, x + 2.1, 15.1, 4.1, 'plank_dark');
  for (const x of [-3, 2]) {
    S(x, 15, -4, 'window');
    S(x, 16, -4, 'roof_slate_cap');
  }

  // ------------------------------------------------------------ the chimney: x -8..-6, z -2..0, y 0..28
  F(-8, 0, -2, -6, 24, 0, 'brick');
  ringR(0, -8, -2, -6, 0, 'cobble');
  for (let y = 0; y <= 24; y++) {
    for (const [cx, cz] of [[-8, -2], [-6, -2], [-8, 0], [-6, 0]]) if (y % 3 === 0) S(cx, y, cz, 'stone');
  }
  for (const y of [11, 17]) for (let x = -8; x <= -6; x++) for (let z = -2; z <= 0; z++) S(x, y, z, 'iron'); // iron bands
  for (let x = -8; x <= -6; x++) for (let z = -2; z <= 0; z++) S(x, 5, z, 'stone');
  // a lit grate low on the west face (z = -1) and a lantern on the south face
  for (let y = 1; y <= 2; y++) S(-8, y, -1, 'forge');
  D(-8.15, 0.9, -1.4, -8, 3, -1.3, 'iron');
  D(-8.15, 0.9, -0.7, -8, 3, -0.6, 'iron');
  kit.light(ax - 9, 1.5, az - 1, 13);
  D(-5.65, 3.0, 1.0, -5.35, 3.2, 1.5, 'iron');
  kit.lantern(ax - 5.5, 2.4, az + 1.45);
  // two glowing vent slits high on the south face, y 14..15 and 20..21
  for (const y of [14, 15, 20, 21]) S(-7, y, 0, 'forge');
  // corbel, mouth: y 25 iron slab with a flare detail, y 26..27 brick with the glowing flue, y 28 iron cap ring with the flue open
  F(-8, 25, -2, -6, 25, 0, 'iron');
  D(-8.3, 24.9, -2.3, -5.7, 25.0, 0.3, 'iron');
  ringR(26, -8, -2, -6, 0, 'brick');
  ringR(27, -8, -2, -6, 0, 'brick');
  S(-7, 26, -1, 'forge');
  S(-7, 27, -1, 'forge');
  ringR(28, -8, -2, -6, 0, 'iron');
  S(-7, 28, -1, 'forge');
  kit.light(ax - 7, 28.5, az - 1, 12);

  // ------------------------------------------------------------ the waterwheel side (east): basin, axle bearing, flume, cistern
  // stone basin under the wheel with water, x 5..8, z -3..2
  F(5, 0, -3, 7, 0, 2, 'pier_stone');
  F(6, 0, -2, 7, 0, 1, 'water');
  D(4.95, 4.4, -1.0, 5.45, 5.0, 0.0, 'iron'); // bearing block on the wall at wheel height
  // the flume: plank floor (y 10), water (y 11), plank side boards; it starts on a stone pier at the NE (z -9..-7) with a copper standpipe
  // and runs south to the wheel top (z -0.5), held by two brackets from the house wall
  F(6, 0, -9, 7, 9, -7, 'pier_stone');
  for (const y of [3, 6, 9]) F(6, y, -9, 7, y, -7, 'stone');
  F(6, 10, -9, 7, 10, -1, 'plank_dark');
  F(6, 11, -8, 7, 11, -1, 'water');
  D(5.85, 11, -9, 6.05, 12, -0.9, 'plank_dark');
  D(7.85, 11, -9, 8.0, 12, -0.9, 'plank_dark');
  D(5.85, 11, -9.0, 8.0, 12, -8.85, 'plank_dark');
  for (const z of [-3.5, -2.2]) D(5.0, 9.1, z - 0.1, 6.0, 10.0, z + 0.1, 'plank_dark'); // brackets from the wall to the flume end
  D(5.0, 8.4, -3.6, 6.0, 9.1, -3.4, 'plank_dark');
  D(5.0, 8.4, -2.3, 6.0, 9.1, -2.1, 'plank_dark');
  D(6.4, 3.6, -6.0, 6.6, 3.8, -5.6, 'iron');
  kit.lantern(ax + 6.5, 3.0, az - 5.55); // lit lantern on the pier
  // the standpipe: copper, brass collars, an elbow that pours into the flume; a lit gauge
  for (let y = 11; y <= 15; y++) S(6, y, -9, y === 12 || y === 15 ? 'brass' : 'copper_cw');
  S(6, 15, -8, 'copper_cw');
  S(6, 14, -8, 'water');
  S(6, 13, -8, 'water');
  S(6, 12, -8, 'water');
  S(7, 12, -9, 'window'); // lit gauge on the pier
  D(6.3, 15.0, -9.2, 6.7, 15.4, -7.8, 'brass');

  // ------------------------------------------------------------ the giant cog's frame on the south wall (the cog itself is a part)
  D(-5.8, 9.8, 4.0, 5.8, 10.2, 4.45, 'iron'); // horizontal beam behind the cog
  D(-0.2, 4.2, 4.0, 0.2, 15.8, 4.45, 'iron'); // vertical beam
  D(-0.6, 9.4, 4.0, 0.6, 10.6, 4.3, 'brass'); // axle bearing

  // ------------------------------------------------------------ anchors and the movable parts
  kit.anchor('cogCentre', ax, 10, az + 5.1);
  kit.anchor('wheelCentre', ax + 7, 5, az - 0.5);
  kit.anchor('flumeSpill', ax + 7, 10, az - 0.5);
  kit.anchor('chimneyTop', ax - 7, 29, az - 1);
  kit.anchor('furnace', ax - 7, 1.5, az + 0.6);
  kit.anchor('forgeArch', ax - 3, 1.5, az + 4.2);
  kit.anchor('door', ax + 1, 0, az + 4.4);
  if (opts.parts !== false) drawParts(kit, at, MILL_PARTS);
}
