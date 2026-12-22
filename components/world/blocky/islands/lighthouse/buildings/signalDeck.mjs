// Ported from the founder-approved look sample (look-samples commit 012bd1c, blocky/islands/lighthouse/buildings/signalDeck.js). Changes: D0, D24 (the parts a run changes are not baked in: deckReadout.mjs draws them on the page).
// Signal Lighthouse: the Signal Deck, the stage where the player's code plays out (brief sections 2 and 9: signalDeck.js + gateBoard.js).
// One 12 x 8 m deck of cobble tiles, 24 x 16 blocks, open air, brass rail posts. Drawn in the state of a still frame: bits 10110101
// (181 = 0xB5), three levers set, the three gates passing true, the Signal Lamp lit. Everything that the run will move (lamp cubes,
// pulses, levers) is plain blocks or free boxes here; the scene will redraw them from anchors.
//
// FOOTPRINT  24 (x) x 16 (z) blocks, centred on `at` (x at.x-12 .. at.x+11, z at.z-8 .. at.z+7), measured. Height: the counter gantry,
//            y 0 .. 10 blocks (5 m); lamp towers y 0..4; hex boards y 0..1; lamp row 5 blocks tall.
// ANCHORS (relative to at, blocks; added to kit.anchors in ABSOLUTE blocks under the names given):
//   deck_lamp0..7  centre top of each bit lamp, MSB first (x = -7 + 2 i, z = -3, y = 5)
//   deck_numeral0..7  centre of each place-value numeral, deck_counter  centre of the counter board
//   deck_hexHi, deck_hexLo  centre of each glyph; deck_gate0..2  gate socket centres; deck_lever0..2; deck_signalLamp; deck_truth
//   deck_wireStart / deck_wireEnd  both ends of the 8 m wire run (x -10.. +8, z +5)
// Brief changes: the hex glyph is 1.2 x 2.0 m (0.4 m pixels) lying flat on the 4 x 2 m board, not 1.5 x 2.5 m, because the board is 2 m deep.

import { stamp } from '../glyphs.mjs';

const BITS = [1, 0, 1, 1, 0, 1, 0, 1]; // 181: the lit lamps the island's baked light was made for (the picture's arrival)

export function build(kit, at) {
  const X = (dx) => at.x + dx;
  const Z = (dz) => at.z + dz;

  // ------------------------------------------------------------------ deck floor: 2 x 2 block tiles, two cobble shades
  for (let tz = 0; tz < 8; tz++) {
    for (let tx = 0; tx < 12; tx++) {
      const c = (tx + tz) % 2 ? 'lh_navy' : 'lh_navy2';
      kit.fill(X(-12 + tx * 2), -1, Z(-8 + tz * 2), X(-11 + tx * 2), -1, Z(-7 + tz * 2), c);
    }
  }
  // a brass edge strip along the south, west and east edges, flush with the deck
  kit.fill(X(-12), -1, Z(7), X(11), -1, Z(7), 'brass');
  kit.fill(X(-12), -1, Z(-8), X(-12), -1, Z(7), 'brass');
  kit.fill(X(11), -1, Z(-8), X(11), -1, Z(7), 'brass');
  kit.fill(X(-12), -1, Z(-8), X(11), -1, Z(-8), 'brass');

  // ------------------------------------------------------------------ rail posts and rail
  const postAt = (dx, dz) => {
    kit.detail(X(dx) + 0.3, 0, Z(dz) + 0.3, X(dx) + 0.7, 2.3, Z(dz) + 0.7, 'brass');
    kit.detail(X(dx) + 0.2, 2.3, Z(dz) + 0.2, X(dx) + 0.8, 2.55, Z(dz) + 0.8, 'brass');
  };
  for (let dx = -12; dx <= 11; dx += 4) postAt(dx, 7);
  postAt(11, 7);
  for (let dz = -8; dz <= 7; dz += 3) {
    if (dz >= 0 && dz <= 3) continue; // west gap: the cottage path
    postAt(-12, dz);
  }
  for (let dz = -8; dz <= 7; dz += 3) {
    if (dz >= 2 && dz <= 5) continue; // east gap: the lighthouse and boathouse paths
    postAt(11, dz);
  }
  // rails between posts (thin boxes)
  kit.detail(X(-12) + 0.4, 1.9, Z(7) + 0.4, X(11) + 0.6, 2.1, Z(7) + 0.6, 'brass');
  kit.detail(X(-12) + 0.45, 1.0, Z(7) + 0.45, X(11) + 0.55, 1.12, Z(7) + 0.55, 'rope');
  kit.detail(X(-12) + 0.4, 1.9, Z(-8), X(-12) + 0.6, 2.1, Z(0) + 0.3, 'brass');
  kit.detail(X(-12) + 0.4, 1.9, Z(4) + 0.3, X(-12) + 0.6, 2.1, Z(7) + 0.6, 'brass');
  kit.detail(X(11) + 0.4, 1.9, Z(-8), X(11) + 0.6, 2.1, Z(2) + 0.3, 'brass');
  kit.detail(X(11) + 0.4, 1.9, Z(5) + 0.7, X(11) + 0.6, 2.1, Z(7) + 0.6, 'brass');

  // ------------------------------------------------------------------ place-value strip (dz -8..-7): cream boards 1 m wide, 1.5 m tall, raised on two posts
  // so the lamp towers in front (2.5 m) cannot hide them from the camera (a board point 2 m behind them is seen above 0.4 m at 50 degrees; the
  // boards stand from 1.0 m to 2.5 m)
  for (let i = 0; i < 8; i++) {
    const x0 = -8 + 2 * i;
    kit.fill(X(x0), 0, Z(-8), X(x0 + 1), 0, Z(-8), 'cobble'); // kerb 0.5 m
    kit.detail(X(x0) + 0.12, 1, Z(-8) + 0.3, X(x0) + 0.4, 3, Z(-8) + 0.6, 'brass'); // two thin posts
    kit.detail(X(x0 + 2) - 0.4, 1, Z(-8) + 0.3, X(x0 + 2) - 0.12, 3, Z(-8) + 0.6, 'brass');
    kit.detail(X(x0) + 0.08, 2, Z(-8) + 0.05, X(x0 + 2) - 0.08, 5, Z(-8) + 0.45, 'cream'); // the board, 1.5 m
    kit.detail(X(x0) + 0.0, 1.9, Z(-8) + 0.0, X(x0 + 2) - 0.0, 2.1, Z(-8) + 0.5, 'brass'); // brass foot
    kit.detail(X(x0) + 0.0, 4.9, Z(-8) + 0.0, X(x0 + 2) - 0.0, 5.1, Z(-8) + 0.5, 'brass'); // brass head
    // D24: the numeral itself (navy, or lit when its lamp is on) is drawn by deckReadout.mjs
    kit.anchor(`deck_numeral${i}`, X(x0) + 1, 3.5, Z(-8) + 0.5);
  }

  // ------------------------------------------------------------------ counter gantry: two brass posts, a navy board with block digits 181
  for (const px of [-9, 8]) {
    kit.fill(X(px), 0, Z(-8), X(px), 11, Z(-8), 'brass');
    kit.detail(X(px) - 0.1, 12, Z(-8) - 0.1, X(px) + 1.1, 12.4, Z(-8) + 1.1, 'brass');
    kit.fill(X(px), 0, Z(-8), X(px), 0, Z(-8), 'cobble');
  }
  kit.fill(X(-8), 7, Z(-8), X(7), 11, Z(-8), 'lh_navy');
  kit.detail(X(-8) - 0.15, 6.85, Z(-8) - 0.1, X(8) + 0.15, 7.0, Z(-8) + 1.1, 'brass'); // lower trim
  kit.detail(X(-8) - 0.15, 11.98, Z(-8) - 0.1, X(8) + 0.15, 12.15, Z(-8) + 1.1, 'brass'); // upper trim
  kit.anchor('deck_counter', X(0), 9.5, Z(-8) + 1); // D24: its digits are drawn by deckReadout.mjs

  // ------------------------------------------------------------------ the byte: 8 lamp towers (dz -6..-5), brass bollards on the end tiles
  for (let i = 0; i < 8; i++) {
    const x0 = -8 + 2 * i;
    const on = !!BITS[i];
    kit.fill(X(x0), 0, Z(-6), X(x0 + 1), 1, Z(-5), 'stone'); // plinth 1.5 m: two stone courses and a navy band
    kit.fill(X(x0), 2, Z(-6), X(x0 + 1), 2, Z(-5), 'lh_navy');
    kit.detail(X(x0) - 0.06, 2.9, Z(-6) - 0.06, X(x0 + 2) + 0.06, 3.1, Z(-5) + 1.06, 'brass'); // brass collar
    // D24: the lamp cube, 1 m, and the lit plate on top of the cage are drawn by deckReadout.mjs (they change with the run)
    for (const [cx, cz] of [[x0 - 0.05, -6 - 0.05], [x0 + 1.8, -6 - 0.05], [x0 - 0.05, -5 + 0.8], [x0 + 1.8, -5 + 0.8]])
      kit.detail(X(0) + cx, 3, Z(0) + cz, X(0) + cx + 0.25, 5.2, Z(0) + cz + 0.25, 'brass'); // four corner posts of the lamp cage
    kit.detail(X(x0) - 0.1, 5.0, Z(-6) - 0.1, X(x0 + 2) + 0.1, 5.35, Z(-5) + 1.1, 'brass');
    if (on) kit.light(X(x0) + 1, 4, Z(-4), 14);
    kit.anchor(`deck_lamp${i}`, X(x0) + 1, 5, Z(-5) + 0.5);
  }
  for (const bx of [-12, -10, 8, 10]) {
    kit.fill(X(bx), 0, Z(-6), X(bx), 1, Z(-6), 'brass');
    kit.detail(X(bx) - 0.1, 2, Z(-6) - 0.1, X(bx) + 1.1, 2.25, Z(-6) + 1.1, 'brass');
    kit.detail(X(bx) - 0.1, 0, Z(-6) - 0.1, X(bx) + 1.1, 0.2, Z(-6) + 1.1, 'iron');
  }

  // ------------------------------------------------------------------ hex readout (dz -4..-1): two nibble boards 8 x 4 blocks, glyph flat on the board
  const nibbles = [{ x0: -10, bits: BITS.slice(0, 4), glyph: 'B', name: 'Hi' }, { x0: 2, bits: BITS.slice(4), glyph: '5', name: 'Lo' }];
  for (const nb of nibbles) {
    kit.fill(X(nb.x0), 0, Z(-4), X(nb.x0 + 7), 0, Z(-1), 'lh_navy');
    kit.detail(X(nb.x0) - 0.1, 0.9, Z(-4) - 0.1, X(nb.x0 + 8) + 0.1, 1.1, Z(0) + 0.1, 'brass'); // trim
    kit.detail(X(nb.x0) + 0.3, 1.0, Z(-4) + 0.0, X(nb.x0) + 3.5, 1.15, Z(0) - 0.0, 'cream'); // glyph tile
    // D24: the glyph and the four mini-lamps on the board are drawn by deckReadout.mjs; their brass bases stay
    nb.bits.forEach((b, k) => {
      const lx = X(nb.x0) + 4.2 + k * 1.0;
      kit.detail(lx - 0.1, 1.0, Z(-3) + 0.1, lx + 0.9, 1.15, Z(-3) + 1.5, 'brass');
    });
    kit.anchor(`deck_hex${nb.name}`, X(nb.x0) + 1.8, 1.2, Z(-2));
  }
  // the brass "0x" sign: 4 blocks wide, between the boards
  kit.fill(X(-2), 0, Z(-4), X(-2), 1, Z(-4), 'brass');
  kit.fill(X(1), 0, Z(-4), X(1), 1, Z(-4), 'brass');
  kit.fill(X(-2), 2, Z(-4), X(1), 4, Z(-4), 'brass');
  kit.detail(X(-2) - 0.1, 5.0, Z(-4) - 0.1, X(2) + 0.1, 5.2, Z(-4) + 1.0, 'timber');
  stamp(kit, '0x', X(-1) - 0.45, 2.55, Z(-4) + 1.0, 0.32, 'lh_navy', { depth: 0.12, gap: 0.2 });

  // ------------------------------------------------------------------ gate board (dz 0..6): navy slab, wire, 3 gates, 3 levers, Signal Lamp
  kit.fill(X(-12), 0, Z(0), X(11), 0, Z(6), 'lh_navy');
  kit.fill(X(-12), 0, Z(0), X(11), 0, Z(0), 'brass');
  kit.fill(X(-12), 0, Z(6), X(11), 0, Z(6), 'brass');
  const wy = 1.0; // top of the slab
  const sockets = [{ c: -4, name: 'AND' }, { c: 1, name: 'OR' }, { c: 6, name: 'XOR' }]; // cells c-2 .. c+1
  // D24: the wire run (teal when it carries a signal, slate when not) is drawn by deckReadout.mjs
  for (const s of sockets) {
    kit.detail(X(s.c - 2) - 0.1, 0.99, Z(2) - 0.1, X(s.c + 2) + 0.1, 1.15, Z(6) + 0.1, 'brass'); // socket frame
    kit.detail(X(s.c - 2) + 0.12, 1.1, Z(2) + 0.12, X(s.c + 2) - 0.12, 1.2, Z(6) - 0.12, 'lh_navy');
    // D24: the gate's brass shape in the socket, the name on the board and the output dot are drawn by deckReadout.mjs
    // a standing name board 1 m high facing the camera, on two posts at the north edge of the slab; letters 0.8 m tall
    const bx0 = X(s.c) - 2.4;
    const bx1 = X(s.c) + 2.4;
    kit.detail(bx0 + 0.1, 1.0, Z(1) + 0.15, bx0 + 0.4, 2.0, Z(1) + 0.45, 'brass');
    kit.detail(bx1 - 0.4, 1.0, Z(1) + 0.15, bx1 - 0.1, 2.0, Z(1) + 0.45, 'brass');
    kit.detail(bx0, 2.0, Z(1) + 0.1, bx1, 4.0, Z(1) + 0.5, 'lh_navy'); // the board, 1 m tall
    kit.detail(bx0 - 0.05, 3.9, Z(1) + 0.05, bx1 + 0.05, 4.1, Z(1) + 0.55, 'brass');
    kit.detail(bx0 - 0.05, 1.95, Z(1) + 0.05, bx1 + 0.05, 2.1, Z(1) + 0.55, 'brass');
    kit.anchor(`deck_gate${sockets.indexOf(s)}`, X(s.c), 1.4, Z(4));
  }
  // levers at the west edge (dz 1.5, 3.5, 5.5): brass base (the stick and knob are drawn by deckReadout.mjs: they follow the run)
  [1.5, 3.5, 5.5].forEach((dz, i) => {
    const lx = X(-12);
    const lz = Z(0) + dz;
    kit.detail(lx + 0.1, 1.0, lz - 0.45, lx + 0.9, 1.3, lz + 0.45, 'brass');
    kit.anchor(`deck_lever${i}`, lx + 0.5, 3.0, lz);
  });
  // the Signal Lamp at the east end, 2 x 2 m, lit: navy plinth, brass cage, a beacon cube
  kit.fill(X(8), 1, Z(2), X(11), 2, Z(5), 'lh_navy');
  kit.detail(X(8) - 0.1, 2.9, Z(2) - 0.1, X(12) + 0.1, 3.2, Z(6) + 0.1, 'brass');
  for (const [cx, cz] of [[8, 2], [11.75, 2], [8, 5.75], [11.75, 5.75]]) kit.detail(X(0) + cx - 0.05, 3, Z(0) + cz - 0.05, X(0) + cx + 0.3, 6.2, Z(0) + cz + 0.3, 'brass');
  kit.detail(X(8) - 0.15, 6.0, Z(2) - 0.15, X(12) + 0.15, 6.4, Z(6) + 0.15, 'brass');
  kit.light(X(9) + 1, 6, Z(4), 15);
  kit.anchor('deck_signalLamp', X(9) + 2, 4.5, Z(4));

// ------------------------------------------------------------------ truth board (3 x 2 m): beside the deck at (7, 5) m
  kit.anchor('deck_wireStart', X(-9), 1, Z(4));
  kit.anchor('deck_wireEnd', X(8), 1, Z(4));
  return { footprint: [24, 16], height: 11 };
}

// The truth-table board, 3 x 2 m (6 x 4 blocks), standing on two posts, 8 rows: A B C and the result. `row` is the row under test.
export function truthBoard(kit, x, z) {
  kit.fill(x, 0, z, x, 5, z, 'timber');
  kit.fill(x + 5, 0, z, x + 5, 5, z, 'timber');
  kit.fill(x, 2, z, x + 5, 5, z, 'lh_navy');
  kit.detail(x - 0.1, 1.9, z - 0.1, x + 6.1, 2.05, z + 0.9, 'brass');
  kit.detail(x - 0.1, 6.0, z - 0.1, x + 6.1, 6.15, z + 0.9, 'brass');
  const rh = 4 / 9;
  for (let r = 0; r < 8; r++) {
    const y1 = 5.85 - r * (rh + 0.0) - 0.45;
    const bits = [(r >> 2) & 1, (r >> 1) & 1, r & 1];
    bits.forEach((b, c) => kit.detail(x + 0.45 + c * 1.1, y1 + 0.06, z + 1.1, x + 0.45 + c * 1.1 + 0.6, y1 + 0.38, z + 1.2, b ? 'teal_glow' : 'lamp_off', b ? { emissive: 1 } : {}));
    // D24: the result column (and the row under test) is drawn by deckReadout.mjs
  }
  kit.anchor('deck_truth', x + 3, 4, z + 1);
}
