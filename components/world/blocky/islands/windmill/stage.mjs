// The Mill Floor, Windmill Works' stage (island 07): the oak plank work deck where the player's code plays out, drawn at rest. Brief section 2.
// Blocks (0.5 m): 1 m tile = 2 blocks. The deck is x -14..13, z 2..17 (28 x 16 blocks = 14 x 8 m), flush with the grass; +z is south.
// Everything here is blocks and free boxes. NOTHING MOVES YET: the sacks, plates, ring and dial are the rest pose; stage 2 (the run) will
// replace them with pooled parts at the anchors below. Words: none; the count plates carry tally strokes, not numerals, and the ciphers
// carry alternating colours, not letters (no glyph font exists for blocks this small).
//
// ZONES (blocks, inclusive cells)         what is drawn
//   Tape Rails    x -14..13, z 2..5       upper beam z 2..3 with 14 flour sacks (one per 2-block tile, 4 colours: run lengths 3,4,2,3,2);
//                                         lower beam z 4..5 with 5 brass count plates (x -14..-3), ending 10 blocks short of the upper tape
//   Millstone Lane x -14..11, z 5..10     belt x -14..1, z 7..8 (coal) between iron rails z 6 and 9; 6 job sacks, height 1..6 blocks, priority
//                                         stripe ember / brass / none; millstone disc 6 across at (9, 8) with a hopper over it; dial clock
//                                         4 across on a post at (9, 4)
//   Cipher Gate   x -13..-5, z 10..18     flat brass wheel 8 across at (-9, 14): outer ring 26 cells, inner ring 26 cells; a message crate beside
//   Vault, Hatch  vault x 7..12, z 12..17 stone vault 6 x 6 x 7 with an open gold padlock and an iron key on a hook; hatch x -4..1, z 12..17
//                                         with a flour sieve
//   South rail    z 17.6..18              brass rail on posts, x -14..13
// ANCHORS (absolute blocks; the deck is centred on (0, 0, 10)): stage (0,0,10), bossy (-13, 0, 3), tapeUpper0..13 (tile centres, y 1, z 3),
//   tapeLower0..4, lane0..7 (slot centres x -13 + 2 i, y 1, z 7.5), stone (9, 0, 8), hopper (9, 7, 8), dial (9, 10, 4.4), cipherCentre (-9, 0.4, 14),
//   vault (9.5, 0, 14.5), padlock, keyHook, hatch (-1, 0, 14.5), crate (-13, 0, 16.5).

import { sack, splitKit } from './kitx.mjs';
import { hash2 } from '../../shared/util.mjs';

export const DECK = { x0: -14, z0: 2, x1: 13, z1: 17 };
export const REST_RUNS = [3, 4, 2, 3, 2];
export const TAPE = ['flour', 'flour', 'flour', 'wheat', 'wheat', 'wheat', 'wheat', 'barley', 'barley', 'sail_indigo', 'sail_indigo', 'sail_indigo', 'flour', 'flour'];
export const SACK_COLOUR = { flour: 'flour', wheat: 'hay', barley: 'barley', sail_indigo: 'sail_indigo' };
export const JOBS = [[4, 'ember'], [2, null], [5, 'brass'], [3, null], [6, 'ember'], [1, 'brass']]; // [burst (blocks tall), priority stripe]

// D21: `moving` (the game's default) leaves out what the run moves: the 14 tape sacks and their notches, the count plates, the job sacks with
// their stripes and arrival dots, and the cipher wheel's inner ring. moveStage.mjs draws them as movable parts, at rest in this same pose.
export function build(rawKit, at = { x: 0, z: 0 }, { moving = true } = {}) {
  const kit = splitKit(rawKit);
  const { x0, z0, x1, z1 } = DECK;

  // ---- the deck: 1 m tiles in two plank shades, a dark frame
  for (let z = z0; z <= z1; z++) {
    for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 || z === z0 || z === z1;
      const tile = (((x - x0) >> 1) + ((z - z0) >> 1)) & 1;
      kit.set(x, -1, z, edge ? 'plank_dark' : tile ? 'deck_light2' : 'deck_light');
    }
  }
  // seam lines between the boards: a dark course every 2 blocks along z inside each tile would be noise; instead one dark line per 4 blocks
  for (let x = x0 + 4; x <= x1 - 4; x += 4) for (let z = z0 + 1; z <= z1 - 1; z++) kit.set(x, -1, z, 'plank_dark');
  // frame skirt: the deck edge stands one half block proud on the south and east/west sides
  for (let x = x0 - 1; x <= x1 + 1; x++) kit.detail(x, -0.5, z1 + 1, x + 1, 0.0, z1 + 1.3, 'plank_dark');

  // glowing brass outline, 0.25 m wide, just inside the deck's rim so the 14 x 8 m rectangle reads from far away
  {
    const t = 0.25;
    const ya = 0.0;
    const yb = 0.14;
    kit.detail(x0, ya, z0, x1 + 1, yb, z0 + t, 'brass_glow');
    kit.detail(x0, ya, z1 + 1 - t, x1 + 1, yb, z1 + 1, 'brass_glow');
    kit.detail(x0, ya, z0, x0 + t, yb, z1 + 1, 'brass_glow');
    kit.detail(x1 + 1 - t, ya, z0, x1 + 1, yb, z1 + 1, 'brass_glow');
  }

  // ---- south brass rail on posts
  for (let x = x0; x <= x1; x += 4) {
    kit.detail(x + 0.35, 0, z1 + 0.55, x + 0.65, 1.3, z1 + 0.85, 'plank_dark');
    kit.detail(x + 0.3, 1.3, z1 + 0.5, x + 0.7, 1.45, z1 + 0.9, 'brass');
  }
  kit.detail(x0, 1.0, z1 + 0.62, x1 + 1, 1.2, z1 + 0.78, 'brass');
  kit.detail(x0, 0.45, z1 + 0.66, x1 + 1, 0.55, z1 + 0.74, 'brass');
  // side rails, short
  for (const sx of [x0 - 0.2, x1 + 1.0]) {
    kit.detail(sx, 1.0, z1 - 3, sx + 0.2, 1.2, z1 + 1, 'brass');
    kit.detail(sx, 0, z1 - 3, sx + 0.2, 1.2, z1 - 2.8, 'plank_dark');
    kit.detail(sx, 0, z1 + 0.8, sx + 0.2, 1.2, z1 + 1, 'plank_dark');
  }

  // ---- Tape Rails
  // upper beam with trestle feet, 14 flour sacks
  kit.fill(x0, 0, 2, x1, 0, 3, 'plank_dark');
  kit.detail(x0, 0.95, 2.0, x1 + 1, 1.15, 3.95, 'timber');
  for (let i = 0; i < 14; i++) {
    const x = x0 + i * 2;
    if (!moving) sack(kit, x + 0.25, 1.15, 2.55, SACK_COLOUR[TAPE[i]], { w: 1.5, d: 1.3, h: 1.5 });
    kit.anchor(`tapeUpper${i}`, x + 1, 1, 3);
    // a run boundary shows as a thin dark notch under the beam
    if (!moving && i > 0 && TAPE[i] !== TAPE[i - 1]) kit.detail(x - 0.06, 0.25, 2.0, x + 0.06, 0.95, 4.0, 'iron');
  }
  // lower beam with five brass count plates, ending short of the upper tape
  kit.fill(x0, 0, 4, x1 - 10, 0, 5, 'plank_dark');
  kit.detail(x0, 0.95, 4.2, x1 - 9, 1.15, 5.8, 'timber');
  const RUNS = REST_RUNS;
  let px = x0 + 0.3;
  RUNS.forEach((n, i) => {
    if (moving) {
      kit.anchor(`tapeLower${i}`, px + 0.95, 1.15, 5);
      px += 2.4;
      return;
    }
    kit.detail(px, 1.15, 4.9, px + 1.9, 2.55, 5.15, 'brass');
    kit.detail(px + 0.1, 2.55, 4.95, px + 1.8, 2.65, 5.1, 'copper');
    // tally strokes in ink on the south face
    for (let k = 0; k < n; k++) kit.detail(px + 0.22 + k * (1.45 / Math.max(n, 2)) , 1.45, 5.15, px + 0.34 + k * (1.45 / Math.max(n, 2)), 2.25, 5.22, 'ink');
    kit.detail(px + 0.85, 1.15, 4.55, px + 1.05, 1.3, 4.9, 'iron');
    kit.anchor(`tapeLower${i}`, px + 0.95, 1.15, 5);
    px += 2.4;
  });

  // ---- Millstone Lane
  kit.fill(x0, 0, 6, 1, 0, 6, 'iron');
  kit.fill(x0, 0, 9, 1, 0, 9, 'iron');
  kit.fill(x0, 0, 7, 1, 0, 8, 'coal');
  for (let x = x0; x <= 1; x += 2) kit.detail(x + 0.1, 0.05, 7.0, x + 0.25, 0.55, 9.0, 'metal');
  kit.detail(x0, 0.5, 6.0, 2, 0.8, 6.3, 'iron');
  kit.detail(x0, 0.5, 9.7, 2, 0.8, 10.0, 'iron');
  // end rollers
  kit.detail(x0 - 0.7, 0, 6.2, x0, 1.0, 9.8, 'metal');
  JOBS.forEach(([n, stripe], i) => {
    const x = x0 + i * 2 + 0.25;
    if (moving) {
      kit.anchor(`lane${i}`, x + 0.75, 0.5, 7.7);
      return;
    }
    const h = n;
    const H = h * 1.2; // job sacks drawn 1.5 times bigger (1.9 wide, 1.9 deep, 1.2 times taller), proportions kept
    kit.detail(x - 0.2, 0.5, 7.0, x + 1.7, 0.5 + H * 0.8, 8.9, 'flour');
    kit.detail(x, 0.5 + H * 0.8, 7.2, x + 1.5, 0.5 + H, 8.7, 'flour');
    kit.detail(x + 0.3, 0.5 + H, 7.45, x + 1.2, 0.7 + H, 8.4, 'flour');
    kit.detail(x - 0.25, 0.5 + H * 0.8 - 0.1, 6.95, x + 1.75, 0.5 + H * 0.8 + 0.18, 8.95, 'rope');
    if (stripe) kit.detail(x - 0.24, 0.5 + H * 0.4, 8.88, x + 1.74, 0.5 + H * 0.4 + 0.8, 8.95, stripe);
    // arrival number: dots on the floor tile in front of the belt
    for (let d = 0; d <= i % 4; d++) kit.detail(x + 0.2 + d * 0.32, -0.02, 10.2, x + 0.4 + d * 0.32, 0.04, 10.4, 'ink');
    kit.anchor(`lane${i}`, x + 0.75, 0.5, 7.7);
  });
  // millstone with its hopper (disc 6 across at (9, 8))
  kit.cyl(9, 8, 0, 0, 3.1, 'brass');
  kit.cyl(9, 8, 1, 1, 2.75, 'stone');
  kit.cyl(9, 8, 1, 1, 1.0, 'cobble');
  for (let a = 0; a < 12; a++) {
    const t = (a / 12) * Math.PI * 2;
    kit.detail(9 + Math.cos(t) * 2.95 - 0.15, 0.02, 8 + Math.sin(t) * 2.95 - 0.15, 9 + Math.cos(t) * 2.95 + 0.15, 0.12, 8 + Math.sin(t) * 2.95 + 0.15, 'flour');
  }
  // four timber posts, then the hopper: an inverted pyramid of planks with copper bands, over the north half of the stone so the south
  // half of the disc stays in view from the camera (a hopper h blocks tall hides a point d blocks behind it when d < 0.84 h)
  for (const [px2, pz2] of [[7.3, 5.0], [10.7, 5.0], [7.3, 8.9], [10.7, 8.9]]) kit.detail(px2 - 0.3, 2, pz2 - 0.3, px2 + 0.3, 3.6, pz2 + 0.3, 'timber');
  const hop = [[3.4, 2.4], [3.9, 2.9], [4.4, 3.4], [4.9, 3.9]];
  hop.forEach(([y, w], i) => {
    const h2 = w / 2;
    kit.detail(9 - h2, y, 6.4 - h2, 9 + h2, y + 0.5, 6.4 + h2, i % 2 ? 'plank_dark' : 'plank');
  });
  kit.detail(9 - 2.05, 5.4, 6.4 - 2.05, 9 + 2.05, 5.55, 6.4 + 2.05, 'copper');
  kit.detail(9 - 1.5, 4.3, 6.4 - 1.5, 9 + 1.5, 4.45, 6.4 + 1.5, 'copper');
  kit.detail(8.65, 1.9, 6.85, 9.35, 3.4, 7.55, 'metal'); // the feed spout down into the eye of the stone
  kit.detail(8.2, 3.0, 10.2, 9.8, 3.8, 10.8, 'metal'); // flour spout
  sack(kit, 8.3, 0, 11.1, 'flour', { w: 1.5, d: 1.3, h: 1.5 });
  // dial clock on a post at (9, 4): 4 blocks across, face white, brass rim
  kit.fill(9, 0, 4, 9, 8, 4, 'plank_dark');
  kit.detail(8.2, 7.8, 4.0, 10.8, 8.4, 5.2, 'plank_dark');
  const cxd = 9.5;
  const cyd = 10.4;
  const dz = 4.9;
  kit.detail(cxd - 2.0, cyd - 1.4, dz, cxd + 2.0, cyd + 1.4, dz + 0.3, 'brass');
  kit.detail(cxd - 1.4, cyd - 2.0, dz, cxd + 1.4, cyd + 2.0, dz + 0.3, 'brass');
  kit.detail(cxd - 1.75, cyd - 1.15, dz + 0.3, cxd + 1.75, cyd + 1.15, dz + 0.42, 'white');
  kit.detail(cxd - 1.15, cyd - 1.75, dz + 0.3, cxd + 1.15, cyd + 1.75, dz + 0.42, 'white');
  kit.detail(cxd - 1.5, cyd - 1.5, dz + 0.3, cxd + 1.5, cyd + 1.5, dz + 0.4, 'white');
  for (let h = 0; h < 12; h++) {
    const t = (h / 12) * Math.PI * 2;
    const r = h % 3 === 0 ? 1.45 : 1.55;
    const s = h % 3 === 0 ? 0.2 : 0.1;
    kit.detail(cxd + Math.sin(t) * r - s, cyd + Math.cos(t) * r - s, dz + 0.42, cxd + Math.sin(t) * r + s, cyd + Math.cos(t) * r + s, dz + 0.52, 'ink');
  }
  // arm sweeping a slice (the round robin arm) and the short hand
  kit.detail(cxd - 0.1, cyd - 0.1, dz + 0.5, cxd + 0.1, cyd + 1.3, dz + 0.62, 'ember');
  kit.detail(cxd - 0.1, cyd - 0.1, dz + 0.5, cxd + 0.85, cyd + 0.1, dz + 0.62, 'ink');
  kit.detail(cxd - 0.2, cyd - 0.2, dz + 0.6, cxd + 0.2, cyd + 0.2, dz + 0.72, 'brass');

  // ---- Cipher Gate: the flat brass wheel at (-9, 14), outer ring of 26 cells, inner ring of 26
  const wx = -9;
  const wz = 14;
  kit.cyl(wx, wz, 0, 0, 4.25, 'iron');
  kit.cyl(wx, wz, 0, 0, 3.9, 'brass');
  kit.cyl(wx, wz, 0, 0, 2.55, 'copper');
  kit.cyl(wx, wz, 0, 0, 0.9, 'iron');
  for (let i = 0; i < 26; i++) {
    const t = (i / 26) * Math.PI * 2;
    const c = i % 2 ? 'paper' : 'flour';
    const ox = wx + Math.sin(t) * 3.2;
    const oz = wz - Math.cos(t) * 3.2;
    kit.detail(ox - 0.34, 0.0, oz - 0.34, ox + 0.34, 0.45, oz + 0.34, c);
    if (i % 5 === 0) kit.detail(ox - 0.1, 0.45, oz - 0.1, ox + 0.1, 0.55, oz + 0.1, 'ink');
    const ix = wx + Math.sin(t + 0.12) * 1.75;
    const iz = wz - Math.cos(t + 0.12) * 1.75;
    if (!moving) kit.detail(ix - 0.2, 0.0, iz - 0.2, ix + 0.2, 0.45, iz + 0.2, i % 2 ? 'brass' : 'egg_yolk');
  }
  kit.detail(wx - 0.5, 0.0, wz - 0.5, wx + 0.5, 1.0, wz + 0.5, 'brass');
  kit.detail(wx - 0.15, 1.0, wz - 0.15, wx + 0.15, 1.6, wz + 0.15, 'iron');
  kit.detail(wx - 0.12, 0.45, wz - 3.9, wx + 0.12, 0.55, wz - 1.0, 'ink'); // the key pointer
  kit.detail(wx - 0.4, 0.0, wz - 4.55, wx + 0.4, 0.6, wz - 3.9, 'ember'); // key marker at the top of the ring
  // message crate at the wheel
  kit.fill(-14, 0, 16, -13, 1, 17, 'crate');
  kit.detail(-14.05, 0.9, 15.95, -12.95, 1.2, 17.05, 'crate_dark');
  kit.detail(-13.6, 2.0, 16.2, -13.1, 2.3, 16.8, 'paper');
  kit.anchor('cipherCentre', wx, 0.4, wz);
  kit.anchor('crate', -13, 0, 16.5);

  // ---- Vault (x 7..12, z 12..17, 7 tall): stone box, iron door, an open gold padlock and an iron key on a hook
  kit.fill(7, 0, 12, 12, 0, 17, 'cobble');
  kit.fill(7, 1, 12, 12, 5, 17, 'stone');
  kit.fill(8, 1, 13, 11, 5, 16, 'stone');
  kit.fill(7, 6, 12, 12, 6, 17, 'cobble');
  // corner quoins and a cap
  for (const [qx, qz] of [[7, 12], [12, 12], [7, 17], [12, 17]]) kit.fill(qx, 1, qz, qx, 5, qz, 'rock');
  kit.detail(6.8, 6.9, 11.8, 13.2, 7.2, 18.2, 'iron');
  // door, south face, 2 wide 4 tall, iron plates with brass bolts
  kit.detail(8.6, 1.0, 17.95, 11.4, 4.9, 18.2, 'iron');
  kit.detail(8.75, 1.1, 18.2, 11.25, 4.75, 18.3, 'coal');
  for (const [bx, by] of [[8.9, 1.4], [11.0, 1.4], [8.9, 4.3], [11.0, 4.3]]) kit.detail(bx, by, 18.3, bx + 0.3, by + 0.3, 18.4, 'brass');
  kit.detail(9.9, 2.5, 18.3, 10.2, 3.4, 18.45, 'brass'); // the wheel handle
  // open gold padlock, left of the door: body, hasp and an open shackle
  kit.detail(7.3, 2.2, 18.0, 8.2, 3.0, 18.4, 'egg_yolk');
  kit.detail(7.45, 3.0, 18.05, 7.6, 3.9, 18.3, 'brass');
  kit.detail(7.9, 3.0, 18.05, 8.05, 3.5, 18.3, 'brass');
  kit.detail(7.45, 3.8, 18.05, 7.95, 3.95, 18.3, 'brass');
  kit.detail(7.3, 2.0, 17.95, 8.2, 2.2, 18.45, 'iron');
  // key hook, right of the door: a hook plate and an iron key hanging
  kit.detail(11.7, 4.0, 18.0, 12.0, 4.4, 18.45, 'iron');
  kit.detail(11.78, 2.6, 18.2, 11.92, 4.0, 18.35, 'iron');
  kit.detail(11.55, 2.2, 18.2, 12.15, 2.7, 18.35, 'iron');
  kit.detail(11.75, 3.5, 18.2, 12.2, 3.65, 18.35, 'iron');
  // letterbox slot on the roof for the public key
  kit.detail(8.7, 7.2, 14.0, 11.3, 7.35, 15.0, 'ink');
  kit.anchor('vault', 9.5, 0, 14.5);
  kit.anchor('padlock', 7.75, 2.6, 18.3);
  kit.anchor('keyHook', 11.85, 3.3, 18.3);

  // ---- Order hatch (x -4..1, z 12..17) with a flour sieve
  kit.fill(-4, 0, 12, 1, 0, 17, 'plank_dark');
  kit.fill(-3, 0, 13, 0, 0, 16, 'coal');
  kit.detail(-4, 0.5, 12, 2, 0.75, 13, 'timber');
  kit.detail(-4, 0.5, 17, 2, 0.75, 18, 'timber');
  kit.detail(-4, 0.5, 13, -3, 0.75, 17, 'timber');
  kit.detail(1, 0.5, 13, 2, 0.75, 17, 'timber');
  for (let i = 0; i <= 8; i++) kit.detail(-3 + i * 0.5 - 0.04, 0.45, 13, -3 + i * 0.5 + 0.04, 0.55, 17, 'rope');
  for (let i = 0; i <= 8; i++) kit.detail(-3, 0.45, 13 + i * 0.5 - 0.04, 1, 0.55, 13 + i * 0.5 + 0.04, 'rope');
  // flour that has come through, and two slips caught on the mesh
  for (let i = 0; i < 9; i++) {
    const hx = -2.8 + hash2(i, 3) * 3.4;
    const hz = 13.2 + hash2(i, 9) * 3.4;
    kit.detail(hx, 0.55, hz, hx + 0.5, 0.7 + hash2(i, 1) * 0.2, hz + 0.5, 'flour');
  }
  kit.detail(-1.6, 0.58, 14.1, -0.7, 0.62, 14.8, 'paper');
  kit.detail(-0.6, 0.58, 15.4, 0.2, 0.62, 15.9, 'paper');
  kit.detail(-1.4, 0.62, 14.3, -0.9, 0.65, 14.4, 'ramp_red');
  // the chute above it: a small plank shoot from the vault side (hatch lid propped open, north edge)
  kit.detail(-4.1, 0.6, 11.4, 2.1, 0.9, 12.1, 'plank');
  kit.detail(-4.1, 0.9, 11.2, 2.1, 2.4, 11.4, 'plank_dark');
  kit.anchor('hatch', -1, 0, 14.5);

  // ---- stage lanterns: four on the south rail posts
  for (const lx of [-13.4, -4.4, 4.6, 12.6]) {
    kit.detail(lx - 0.05, 1.45, z1 + 0.65, lx + 0.05, 2.5, z1 + 0.75, 'iron');
    kit.lantern(lx, 2.9, z1 + 0.7);
  }
  kit.anchor('stage', 0, 0, 10);
  kit.anchor('bossy', -13, 0, 3);
  kit.anchor('stone', 9, 0, 8);
  kit.anchor('hopper', 9, 7, 8);
  kit.anchor('dial', 9.5, 10.4, 4.9);
  void at;
}
