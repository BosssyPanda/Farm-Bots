// New file (look options for the beginner fixes, development only until one is picked). A 3 x 5 block font for numbers
// and letters laid flat in the world: each lit pixel is a small plain-colour box, runs along a row merged into one box.
// Units are metres, like the rest of the overlay files in shared/.

const G = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['##.', '..#', '.#.', '#..', '###'],
  '3': ['##.', '..#', '.#.', '..#', '##.'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['.##', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '##.'],
  '(': ['.#', '#.', '#.', '#.', '.#'],
  ')': ['#.', '.#', '.#', '.#', '#.'],
  ',': ['..', '..', '.#', '.#', '#.'],
  ' ': ['..', '..', '..', '..', '..'],
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['.##', '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..#', '..#', '..#', '#.#', '.#.'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#', '###', '###', '#.#', '#.#'],
  N: ['##.', '#.#', '#.#', '#.#', '#.#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  P: ['##.', '#.#', '##.', '#..', '#..'],
  Q: ['.#.', '#.#', '#.#', '##.', '.##'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  W: ['#.#', '#.#', '###', '###', '#.#'],
  X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  Z: ['###', '..#', '.#.', '#..', '###'],
};

export const GLYPH_ROWS = 5;

/** The glyph table (rows of '#' and '.'), for text laid on a vertical face (lessonStrip.mjs). */
export const GLYPHS = G;

/** The columns a text takes: its glyphs plus one empty column between them. */
export function textColumns(text) {
  let cols = 0;
  for (const ch of text.toUpperCase()) {
    const g = G[ch];
    if (!g) throw new Error(`pixelText has no glyph for "${ch}"`);
    cols += g[0].length + 1;
  }
  return cols - 1;
}

/**
 * Adds a text as flat boxes to a GeoBuilder, upright for a camera that looks north (the text's up is -z).
 * (x, z) is the centre of the text, y the box bottom; px and pz the pixel's size along x and z, h its height.
 */
export function addPixelText(builder, text, { x, z, y, px, pz, h, color }) {
  const cols = textColumns(text);
  const left = x - (cols * px) / 2;
  const top = z - (GLYPH_ROWS * pz) / 2;
  let at = 0;
  for (const ch of text.toUpperCase()) {
    const g = G[ch];
    for (let row = 0; row < GLYPH_ROWS; row += 1) {
      let c = 0;
      while (c < g[row].length) {
        if (g[row][c] !== '#') {
          c += 1;
          continue;
        }
        let end = c;
        while (end + 1 < g[row].length && g[row][end + 1] === '#') end += 1;
        const x0 = left + (at + c) * px;
        const z0 = top + row * pz;
        builder.box(x0, y, z0, x0 + (end - c + 1) * px, y + h, z0 + pz, color);
        c = end + 1;
      }
    }
    at += g[0].length + 1;
  }
}
