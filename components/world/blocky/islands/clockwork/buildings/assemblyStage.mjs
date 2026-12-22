// Ported as written from the founder-approved look sample (look-samples commit b452884, blocky/islands/clockwork/buildings/assemblyStage.js, option B only). Changes: D0, CW6 (the sample's copper block is named copper_cw: Windmill Works owns copper). To re-sync: copy the file again and re-apply the named changes.
// Clockwork Workshop: the Assembly Floor (the stage). `at` is the ISLAND ORIGIN block (0,0); every coordinate below is relative to it,
// in blocks (0.5 m), +z south, +x east, y 0 = first course above the ground (ground top = y -1).
//   test bed   12 x 8 tiles, 1 m each: cells x -12..11, z 2..17 (m x -6..6, z 1..9), soil, brass kerb (1 block wide, 1 high) on the
//              west, east and south sides with a 4-cell south gate (x -2..1) between two iron gate posts with lanterns
//   parking strip   z 0..1 (m 0..1): 12 plates of 2 x 2 cells, alternating brass and steel, x -12..11
//   Assembly Bench  x -6..5, z -7..-4 (6 x 2 m), top 1 m (y 1), parts rack on the north side (z -9..-8), blueprint sheet on the top
//   Gantry hoist    arch x -14..13 (14 m), z -3..-2, legs and beam to y 8 (4.5 m), static trolley, chain and hook at x 0
//   Blueprint wall  x -8..8, z -11, y 0..8 (4.5 m), 'blueprint' blue with 'paper' chalk lines: UML class box (3 compartments) on the
//                   left, the static counter (two 3 x 5 digits "00") on the right; timber frame, two draughtsman lamps
// ANCHORS (absolute blocks): bench (0,0,-5.5), hoist (0.5, 5, -2), wall (0,0,-10), counter0 (3.5, 4, -10), counter1 (7.5, 4, -10),
//   plate0..11 (x + 1, -1, 1), gate (0, 0, 18), tile00 (-11.5, 0, 2.5)
// Movable parts: none drawn separately here (the hoist trolley and hook are baked at rest; machines and digits belong to the demo).

import { wrap } from '../kitUtil.mjs';

export function build(rawKit, at = { x: 0, z: 0 }) {
  const kit = wrap(rawKit);
  const X = (v) => at.x + v;
  const Z = (v) => at.z + v;
  const fill = (x0, y0, z0, x1, y1, z1, c) => kit.fill(X(x0), y0, Z(z0), X(x1), y1, Z(z1), c);
  const det = (x0, y0, z0, x1, y1, z1, c, o) => kit.detail(X(x0), y0, Z(z0), X(x1), y1, Z(z1), c, o);

  // ------------------------------------------------------------ the test bed: tilled soil, brass kerb, south gate
  for (let r = 0; r < 8; r++) for (let c = 0; c < 12; c++) fill(-12 + c * 2, -1, 2 + r * 2, -11 + c * 2, -1, 3 + r * 2, (c + r) % 2 ? 'dirt' : 'soil'); // 1 m tiles, checked
  // grown crops on part of the bed (they stand until the run replaces them): wheat on two of every five tiles, corn on one
  for (let r = 0; r < 8; r++) for (let c = 0; c < 12; c++) {
    const k = (c * 7 + r * 3) % 5;
    if (k > 2) continue;
    const x0 = -12 + c * 2;
    const z0 = 2 + r * 2;
    for (const [dx, dz] of [[0.3, 0.3], [1.1, 0.3], [0.3, 1.1], [1.1, 1.1]]) {
      if (k < 2) {
        kit.bit(X(x0 + dx), 0, Z(z0 + dz), 0.22, 0.9, 0.22, 'wheat', 0.9);
        kit.bit(X(x0 + dx - 0.04), 0.8, Z(z0 + dz - 0.04), 0.3, 0.3, 0.3, 'wheat', 1.1);
      } else {
        kit.bit(X(x0 + dx), 0, Z(z0 + dz), 0.22, 1.3, 0.22, 'leaf', 0.8);
        kit.bit(X(x0 + dx + 0.04), 0.7, Z(z0 + dz - 0.1), 0.26, 0.4, 0.26, 'flower_yellow', 0.8);
      }
    }
  }
  fill(-13, 0, 2, -13, 0, 18, 'brass_lit');
  fill(12, 0, 2, 12, 0, 18, 'brass_lit');
  for (let x = -13; x <= 12; x++) if (x < -2 || x > 1) kit.set(X(x), 0, Z(18), 'brass_lit');
  // a thin glowing edge on the kerb tops (about a quarter strength) frames the 12 x 8 m bed, north side included
  const edge = { emissive: 0.25 };
  det(-13, 1, 2, -12.7, 1.12, 18, 'brass_lit', edge);
  det(12, 1, 2, 12.3, 1.12, 18, 'brass_lit', edge);
  for (const [a, b] of [[-13, -2], [2, 13]]) det(a, 1, 18, b, 1.12, 18.3, 'brass_lit', edge);
  det(-13, 1, 1.7, 13, 1.12, 2, 'brass_lit', edge);
  // four floor lamps at the bed corners, 2 m tall, warm
  for (const [lx, lz] of [[-13.5, 1.5], [12.5, 1.5], [-13.5, 18.5], [12.5, 18.5]]) {
    det(lx - 0.2, 0, lz - 0.2, lx + 0.2, 3.6, lz + 0.2, 'iron');
    det(lx - 0.45, 0, lz - 0.45, lx + 0.45, 0.4, lz + 0.45, 'iron');
    kit.lantern(X(lx), 4.3, Z(lz));
    det(lx - 0.3, 4.9, lz - 0.3, lx + 0.3, 5.1, lz + 0.3, 'brass_lit');
  }
  fill(-13, -1, 2, -13, -1, 18, 'iron');
  fill(12, -1, 2, 12, -1, 18, 'iron');
  fill(-13, -1, 18, 12, -1, 18, 'iron');
  fill(-2, -1, 18, 1, -1, 19, 'cobble'); // the gate's threshold
  for (const gx of [-3, 2]) {
    fill(gx, 0, 18, gx, 5, 18, 'iron');
    det(gx - 0.2, 5, 17.8, gx + 1.2, 5.4, 19.2, 'brass');
  }
  kit.lantern(X(-2.5), 6.2, Z(18.5));
  kit.lantern(X(2.5), 6.2, Z(18.5));
  det(-2.5, 5.7, 18.4, 3.5, 5.95, 18.7, 'iron');
  // tile corner studs: a brass stud every 2 cells along the kerb tops, so the 1 m tiles read
  for (let z = 4; z <= 16; z += 2) { det(-13, 1, z + 0.35, -12.35, 1.2, z + 0.65, 'brass'); det(11.35, 1, z + 0.35, 12, 1.2, z + 0.65, 'brass'); }

  // ------------------------------------------------------------ the parking strip: 12 plates
  for (let i = 0; i < 12; i++) {
    const x0 = -12 + i * 2;
    const c = i % 2 === 0 ? 'brass_lit' : 'steel_lit';
    fill(x0, -1, 0, x0 + 1, -1, 1, c);
    det(x0 + 0.15, 0, 0.3, x0 + 1.85, 0.06, 1.85, c, { emissive: 0.2 }); // a lit plate top
    det(x0 + 0.1, 0, 0.1, x0 + 1.9, 0.12, 0.2, 'iron'); // a rivet line along the back edge of each plate
    kit.anchor(`plate${i}`, X(x0 + 1), -1, Z(1));
  }
  fill(-13, -1, 0, -13, -1, 1, 'iron');
  fill(12, -1, 0, 12, -1, 1, 'iron');

  // ------------------------------------------------------------ the Assembly Bench: 6 x 2 m, top 1 m
  fill(-6, 1, -7, 5, 1, -4, 'plank'); // top
  det(-6.15, 0.55, -7.15, 6.15, 1, -3.85, 'plank_dark'); // skirt under the top
  for (const [lx, lz] of [[-6, -7], [5, -7], [-6, -4], [5, -4]]) fill(lx, 0, lz, lx, 0, lz, 'timber');
  det(-5, 0.1, -6.55, 5, 0.4, -6.2, 'plank_dark'); // stretcher
  det(-5, 0.1, -4.8, 5, 0.4, -4.45, 'plank_dark');
  for (let x = -6; x <= 5; x += 2) det(x + 0.1, 2, -7, x + 0.35, 2.12, -4, 'plank_dark'); // top boards read as boards
  // the blueprint sheet, unrolled over most of the top, with chalk lines; a rolled sheet at the east end
  det(-5, 2, -6.7, 3.2, 2.08, -4.3, 'paper');
  for (const z of [-6.2, -5.4, -4.7]) det(-4.6, 2.08, z, 2.9, 2.12, z + 0.1, 'blueprint');
  det(-4.6, 2.08, -6.5, -4.5, 2.12, -4.5, 'blueprint');
  det(2.9, 2.08, -6.5, 3.0, 2.12, -4.5, 'blueprint');
  det(3.6, 2, -6.5, 5.7, 2.9, -5.0, 'paper'); // the roll
  det(3.6, 2.1, -6.5, 3.75, 2.8, -5.0, 'cream');
  det(5.55, 2.1, -6.5, 5.7, 2.8, -5.0, 'cream');
  det(0.5, 2, -6.0, 1.3, 2.35, -5.6, 'brass'); // dividers
  det(-3.8, 2, -4.4, -2.6, 2.2, -4.2, 'steel'); // a rule
  // parts rack, north side: chassis, 4 wheels, engine, tag
  for (const x of [-6, 0, 5]) fill(x, 0, -9, x, 5, -9, 'timber');
  fill(-6, 3, -9, 5, 3, -9, 'plank_dark');
  fill(-6, 1, -9, 5, 1, -9, 'plank_dark');
  fill(-6, 5, -9, 5, 5, -9, 'plank_dark');
  det(-5.5, 1.5, -9.4, -2.2, 2.2, -8.8, 'steel_blue'); // chassis
  det(-5.3, 2.2, -9.3, -2.4, 2.4, -8.9, 'iron');
  for (let i = 0; i < 4; i++) { // wheels, on the shelf above
    const wx = -5.4 + i * 1.3;
    det(wx, 3.5, -9.45, wx + 1.0, 4.5, -8.85, 'iron');
    det(wx + 0.35, 3.85, -9.5, wx + 0.65, 4.15, -9.45, 'brass');
  }
  det(0.9, 1.5, -9.45, 2.6, 2.9, -8.8, 'copper_cw'); // engine block
  det(1.3, 2.9, -9.3, 1.6, 3.0, -9.0, 'iron');
  det(2.0, 2.6, -9.5, 2.35, 2.75, -8.7, 'steel');
  det(3.2, 1.5, -9.4, 4.8, 2.3, -8.9, 'brass'); // the number tags
  det(3.5, 3.5, -9.4, 4.4, 4.2, -8.95, 'cloth_red');
  det(4.35, 3.5, -9.4, 4.45, 4.9, -9.3, 'iron');

  // ------------------------------------------------------------ the gantry hoist: 14 m arch, 4.5 m tall
  for (const lx of [-14, 12]) {
    fill(lx, 0, -3, lx + 1, 6, -2, 'steel_blue');
    fill(lx, 7, -3, lx + 1, 7, -2, 'brass'); // cap
    det(lx - 0.15, 0, -3.15, lx + 2.15, 0.35, -1.85, 'iron'); // foot plate
    det(lx + 0.35, 1, -3.1, lx + 0.65, 6, -3, 'steel'); // rivet strip down the south face
  }
  fill(-14, 7, -3, 13, 8, -2, 'steel_blue'); // the beam
  det(-14, 8.9, -3.1, 14, 9.1, -1.9, 'iron'); // top rail
  fill(-14, 8, -3, 13, 8, -3, 'steel_blue');
  for (const [a, b] of [[-12, -9], [11, 8]]) kit.line(X(a), 6, Z(-2), X(b), 7, Z(-2), 'steel_blue'); // knee braces (north row only)
  for (let x = -12; x <= 12; x += 3) det(x, 7.05, -3.15, x + 0.4, 7.9, -3, 'steel'); // rivets
  // trolley, chain, hook at x 0
  fill(-1, 5, -3, 2, 6, -2, 'iron');
  det(-1.2, 6.9, -3.2, 2.2, 7.1, -1.8, 'brass');
  det(0.35, 3.6, -2.6, 0.65, 5, -2.4, 'iron'); // chain
  for (let y = 3.7; y < 5; y += 0.45) det(0.2, y, -2.7, 0.8, y + 0.2, -2.3, 'steel');
  det(0.05, 3.1, -2.7, 0.95, 3.6, -2.3, 'brass');
  det(0.3, 2.7, -2.6, 0.7, 3.1, -2.4, 'brass');

  // ------------------------------------------------------------ the blueprint wall (the class): 4.5 m tall
  fill(-9, 0, -11, 9, 0, -11, 'stone'); // plinth
  fill(-8, 1, -11, 8, 8, -11, 'blueprint');
  for (const px of [-9, 9]) fill(px, 1, -11, px, 9, -11, 'timber'); // posts
  fill(-9, 9, -11, 9, 9, -11, 'plank_dark'); // top rail
  det(-9.3, 9.9, -11.3, 9.3, 10.1, -9.6, 'iron'); // cap
  fill(-9, 10, -11, 9, 10, -11, 'timber');
  det(-9.2, 0, -10, 9.2, 0.3, -9.7, 'stone'); // skirting
  // chalk lines, drawn on the south face (z = -10 is the face; details sit 0..0.1 in front of it)
  const chalk = (x0, y0, x1, y1) => det(x0, y0, -10.12, x1, y1, -10, 'paper', { emissive: 0.7 });
  // UML class box: x -7..0, y 2..8 in three compartments
  chalk(-7, 2.0, 0, 2.2); chalk(-7, 4.0, 0, 4.2); chalk(-7, 6.0, 0, 6.2); chalk(-7, 8.0, 0, 8.2);
  chalk(-7, 2.0, -6.8, 8.2); chalk(-0.2, 2.0, 0, 8.2);
  chalk(-5.7, 7.0, -1.3, 7.25); // the class name
  chalk(-6.3, 6.3, -3.0, 6.5); // "ClassName" small caption
  for (const [i, w] of [[0, 4.8], [1, 3.6], [2, 5.0]]) chalk(-6.4, 5.35 - i * 0.55, -6.4 + w, 5.55 - i * 0.55); // fields
  for (const [i, w] of [[0, 5.2], [1, 4.0], [2, 4.6]]) chalk(-6.4, 3.35 - i * 0.55, -6.4 + w, 3.55 - i * 0.55); // methods
  // the static counter: a board with two digits "00", 3 x 5 blocks each
  fill(2, 1, -10, 9, 8, -10, 'iron');
  fill(3, 2, -10, 8, 7, -10, 'ink');
  for (const dx of [3.5, 6.5]) {
    const x0 = Math.round(dx - 0.5);
    for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 3; xx++) {
      const ring = xx === 0 || xx === 2 || yy === 0 || yy === 4;
      if (ring) fill(x0 + xx, 2 + yy, -9, x0 + xx, 2 + yy, -9, 'paper');
    }
  }
  // flip-board hinge line and a brass plate under the board
  det(3, 4.45, -9.0, 9, 4.6, -8.9, 'ink');
  det(3.2, 1.2, -9.92, 7.8, 1.55, -9.85, 'brass');
  kit.anchor('counter0', X(3.5), 4, Z(-9));
  kit.anchor('counter1', X(7.0), 4, Z(-9));
  // chalk plan view bottom right, a T-square and a hanging rule (relief on the blank part of the wall)
  chalk(-7, 1.2, 0.4, 1.35);
  det(0.8, 0.4, -10.3, 1.0, 7.6, -10, 'plank');
  det(0.8, 7.4, -10.3, 3.2, 7.6, -10, 'plank');
  // two draughtsman lamps over the wall
  for (const lx of [-6, 6]) {
    det(lx - 0.1, 10.1, -10.5, lx + 0.1, 11, -10.2, 'iron');
    det(lx - 0.1, 11, -10.5, lx + 0.1, 11.2, -9.2, 'iron');
    kit.lantern(X(lx), 10.3, Z(-9.4));
  }
  // buttress posts behind (north face finish)
  for (const bx of [-8, -3, 3, 8]) fill(bx, 0, -12, bx, 6, -12, 'timber');
  fill(-8, 0, -12, 8, 0, -12, 'stone');

  kit.anchor('bench', X(0), 0, Z(-5.5));
  kit.anchor('hoist', X(0.5), 5, Z(-2));
  kit.anchor('wall', X(0), 0, Z(-10));
  kit.anchor('gate', X(0), 0, Z(18));
  kit.anchor('tile00', X(-11.5), 0, Z(2.5));
  kit.count('assembly stage');
}
