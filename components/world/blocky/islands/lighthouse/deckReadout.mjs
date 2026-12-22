// The Signal Deck's readout: every part of the deck that a run changes, as boxes (blocks, absolute, the island's own frame) for one state.
// buildings/signalDeck.mjs bakes the deck without them; the world draws them from here, first as the arrival's picture (AMBIENT, the sample's
// "181" still: the sample's look) and then as whatever the engine really sent (the stage builds a state from the run). Boxes are
// [x0, y0, z0, x1, y1, z1, colour, emissive] like the landmark kit's parts. Geometry copied from the sample's signalDeck.js (look-samples commit 012bd1c).
// D24: new in the game; the sample baked these parts in their still state.

import { stamp, glyphRows, glyphWidth } from './glyphs.mjs';

const WEIGHTS = ['128', '64', '32', '16', '8', '4', '2', '1'];
const TEAL_GLOW = 'teal_glow';

// 8 x 8 pixel gate silhouettes, west to east, output on the east side.
const SHAPES = {
  AND: ['XXXXX...', 'XXXXXX..', 'XXXXXXX.', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXX.', 'XXXXXX..', 'XXXXX...'],
  OR: ['XXXX....', '.XXXXX..', '.XXXXXX.', '..XXXXXX', '..XXXXXX', '.XXXXXX.', '.XXXXX..', 'XXXX....'],
  XOR: ['.XXX....', '..XXXX..', '..XXXXX.', '...XXXXX', '...XXXXX', '..XXXXX.', '..XXXX..', '.XXX....'],
  NOT: ['XX......', 'XXXX....', 'XXXXXX..', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXX..', 'XXXX....', 'XX......'],
  NAND: ['XXXX....', 'XXXXX...', 'XXXXXX..', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXX..', 'XXXXX...', 'XXXX....'],
};
const EXTRA = { XOR: [[0, 0], [1, 1], [1, 2], [2, 3], [2, 4], [1, 5], [1, 6], [0, 7]] };
/** The gates the board can draw, and its three sockets (x of each socket's centre cell, relative to the deck). */
export const GATE_NAMES = Object.freeze(Object.keys(SHAPES));
export const SOCKET_CELLS = Object.freeze([-4, 1, 6]);
export const LAMP_COUNT = 8;
export const TRUTH_ROWS = 8;

/** The deck as the island arrives: 181 on the lamps and the counter, the hex readout B5, two levers up, three gates passing true, the Signal Lamp lit. */
export const AMBIENT = Object.freeze({
  lamps: Object.freeze(['on', 'off', 'on', 'on', 'off', 'on', 'off', 'on']),
  counter: '181',
  counterTone: 'on',
  hex: Object.freeze(['B', '5']),
  levers: Object.freeze([1, 1, 0]),
  main: 'on',
  sockets: Object.freeze(['AND', 'OR', 'XOR']),
  dots: true,
  signal: 'on',
  truth: Object.freeze({ row: 5, out: Object.freeze([0, 0, 0, 1, 0, 1, 0, 1]), ambient: true }),
});

/** A deck with nothing on it: every lamp dark, no digits, no gates, the levers away, the Signal Lamp dark. */
export const BLANK = Object.freeze({
  lamps: Object.freeze(Array(LAMP_COUNT).fill('off')),
  counter: '',
  counterTone: 'on',
  hex: Object.freeze([null, null]),
  levers: Object.freeze([null, null, null]),
  main: 'off',
  sockets: Object.freeze([null, null, null]),
  dots: false,
  signal: 'off',
  truth: Object.freeze({ row: null, out: null, ambient: false }),
});

/** One lamp tower's cube (and the lit plate on its cage): boxes for the tone 'on' | 'off' | 'red', in the island's blocks. */
export function lampBoxes(at, i, tone) {
  const x0 = at.x - 8 + 2 * i;
  const z = at.z;
  const colour = tone === 'on' ? 'beacon' : tone === 'red' ? 'signal_red' : 'lamp_off';
  const boxes = [[x0, 3, z - 6, x0 + 2, 5, z - 4, colour, tone === 'off' ? 0 : 1]];
  if (tone !== 'off') boxes.push([x0 + 0.5, 5.3, z - 5.5, x0 + 1.5, 5.6, z - 4.5, colour, 1]);
  return boxes;
}

/** The value a hex glyph stands for (0 to 15), or null when the glyph is not a hex digit. */
export function hexValue(glyph) {
  return typeof glyph === 'string' && /^[0-9A-F]$/.test(glyph) ? parseInt(glyph, 16) : null;
}

/** All the boxes of the readout except the 8 lamp cubes (those move on their own). `deck` = { at, truth } of the island's site data. */
export function readoutBoxes(state, deck) {
  const { at, truth } = deck;
  const boxes = [];
  const kit = {
    detail: (x0, y0, z0, x1, y1, z1, colour, o) => boxes.push([x0, y0, z0, x1, y1, z1, colour, o && o.emissive ? 1 : 0]),
  };
  const X = (dx) => at.x + dx;
  const Z = (dz) => at.z + dz;

  // the place-value numerals: lit when their lamp is on
  for (let i = 0; i < LAMP_COUNT; i++) {
    const lit = state.lamps[i] === 'on';
    const text = WEIGHTS[i];
    const n = text.length;
    const px = n === 1 ? 0.34 : n === 2 ? 0.26 : 0.155;
    const w = glyphWidth(text, px, px * 0.8);
    const x0 = -8 + 2 * i;
    stamp(kit, text, X(x0) + (2 - w) / 2, 2.1 + (2.8 - 5 * px) / 2, Z(-8) + 0.45, px, lit ? 'beacon' : 'lh_navy', { depth: 0.1, gap: px * 0.8, emissive: lit });
  }

  // the counter's digits on the gantry board
  if (state.counter !== '') {
    const px = 0.76;
    const w = glyphWidth(state.counter, px, px * 0.8);
    stamp(kit, state.counter, X(0) - w / 2, 7.0 + (5 - 5 * px) / 2, Z(-8) + 1.0, px, state.counterTone === 'red' ? 'signal_red' : 'beacon', { depth: 0.25, gap: px * 0.8, emissive: true });
  }

  // the hex readout: one glyph lying flat on each nibble board, and four mini-lamps that copy its bits
  [-10, 2].forEach((nx0, nib) => {
    const glyph = state.hex[nib];
    const value = hexValue(glyph);
    const rows = glyph === null ? null : glyphRows(glyph);
    if (rows !== null) {
      const pix = 0.68;
      const gx = X(nx0) + 0.3 + (3.2 - 3 * pix) / 2;
      const gz = Z(-4) + (4 - 5 * pix) / 2;
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (rows[r][c] === 'X') kit.detail(gx + c * pix, 1.15, gz + r * pix, gx + (c + 1) * pix, 1.45, gz + (r + 1) * pix, 'beacon', { emissive: 1 });
    }
    for (let k = 0; k < 4; k++) {
      const b = value !== null && ((value >> (3 - k)) & 1) === 1;
      const lx = X(nx0) + 4.2 + k * 1.0;
      kit.detail(lx, 1.0, Z(-3) + 0.2, lx + 0.8, 1.5, Z(-3) + 1.4, b ? 'beacon' : 'lamp_off', b ? { emissive: 1 } : {});
    }
  });

  // the gate board: levers, wire, gates, the Signal Lamp
  const wy = 1.0;
  const wire = (x0, x1, zc, colour) => {
    for (let x = x0; x < x1; x++) kit.detail(X(0) + x + 0.04, wy - 0.02, Z(0) + zc - 0.45, X(0) + x + 0.96, wy + 0.34, Z(0) + zc + 0.45, colour, colour === TEAL_GLOW ? { emissive: 1 } : {});
  };
  const on = (v) => v === 1 || v === true;
  const main = state.main === 'on' ? TEAL_GLOW : 'lamp_off';
  wire(-9, -6, 4, main);
  wire(-2, -1, 4, main);
  wire(3, 4, 4, main);
  state.levers.forEach((v, i) => wire(-10, -9, 2 + 2 * i, on(v) ? TEAL_GLOW : 'lamp_off'));
  const busTop = on(state.levers[0]) || on(state.levers[1]);
  kit.detail(X(-9) + 0.04, wy - 0.02, Z(0) + 1.55, X(-9) + 0.96, wy + 0.34, Z(0) + 4.45, busTop ? TEAL_GLOW : 'lamp_off', busTop ? { emissive: 1 } : {});
  kit.detail(X(-9) + 0.04, wy - 0.02, Z(0) + 4.55, X(-9) + 0.96, wy + 0.34, Z(0) + 6.45, on(state.levers[2]) ? TEAL_GLOW : 'lamp_off', on(state.levers[2]) ? { emissive: 1 } : {});
  [1.5, 3.5, 5.5].forEach((dz, i) => {
    const v = state.levers[i];
    if (v === null || v === undefined) return;
    const lx = X(-12);
    const lz = Z(0) + dz;
    const lean = on(v) ? 0.0 : 0.7;
    kit.detail(lx + 0.4 + lean * 0.6, 1.3, lz - 0.1, lx + 0.6 + lean * 0.6, 3.0, lz + 0.1, 'brass');
    kit.detail(lx + 0.25 + lean * 0.8, 3.0, lz - 0.25, lx + 0.75 + lean * 0.8, 3.5, lz + 0.25, on(v) ? 'signal_red' : 'cream');
  });
  SOCKET_CELLS.forEach((c, k) => {
    const name = state.sockets[k];
    if (name === null || name === undefined) return;
    const put = (cc, r) => kit.detail(X(c - 2) + cc * 0.5, 1.2, Z(2) + r * 0.5, X(c - 2) + cc * 0.5 + 0.5, 1.4, Z(2) + r * 0.5 + 0.5, 'brass');
    SHAPES[name].forEach((row, r) => { for (let cc = 0; cc < 8; cc++) if (row[cc] === 'X') put(cc, r); });
    for (const [cc, r] of EXTRA[name] || []) put(cc, r);
    const px = 0.32;
    const lw = glyphWidth(name, px, px * 0.8);
    stamp(kit, name, X(c) - lw / 2, 2.0 + (2.0 - 5 * px) / 2, Z(1) + 0.5, px, 'beacon', { depth: 0.1, gap: px * 0.8, emissive: true });
    if (state.dots) kit.detail(X(c + 1) + 0.2, 1.2, Z(2) + 0.1, X(c + 1) + 0.7, 1.55, Z(2) + 0.6, 'beacon', { emissive: 1 });
  });
  // the Signal Lamp at the east end
  boxes.push([X(8), 3, Z(2), X(12), 6, Z(6), state.signal === 'on' ? 'beacon' : 'lamp_off', state.signal === 'on' ? 1 : 0]);
  if (state.signal === 'on') kit.detail(X(9), 6.4, Z(3), X(11), 6.9, Z(5), 'beacon', { emissive: 1 });

  // the truth board's result column (and, in the arrival's picture, the row under test)
  const rh = 4 / 9;
  for (let r = 0; r < TRUTH_ROWS; r++) {
    const y1 = 5.85 - r * rh - 0.45;
    const out = state.truth.out === null ? null : state.truth.out[r];
    if (state.truth.row === r) kit.detail(truth.x + 0.15, y1 - 0.02, truth.z + 1.0, truth.x + 5.85, y1 + rh * 0.88, truth.z + 1.08, 'cream');
    if (out === null || out === undefined) continue;
    const lit = out === 1 && (!state.truth.ambient || state.truth.row === r);
    const colour = out === 1 ? (state.truth.ambient && state.truth.row !== r ? 'brass' : TEAL_GLOW) : 'lamp_off';
    kit.detail(truth.x + 4.3, y1 + 0.04, truth.z + 1.1, truth.x + 5.5, y1 + 0.4, truth.z + 1.2, colour, lit ? { emissive: 1 } : {});
  }
  return boxes;
}
