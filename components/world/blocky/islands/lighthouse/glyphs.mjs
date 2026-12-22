// Ported from the founder-approved look sample (look-samples commit 012bd1c, blocky/islands/lighthouse/glyphs.js). Changes: D0, D24 (glyphRows). To re-sync: copy the file again and re-apply the named changes.
// Signal Lighthouse: a 3 x 5 pixel font (digits 0-9, A-F and the letters the gate names need: A N D O R T X) and one function that
// stamps a string onto a vertical board as free boxes. All text is only what the brief names: numerals, hex digits, "0x", AND OR NOT XOR NAND.
// Rows are written top to bottom; 'X' is a lit pixel.

const G = {
  0: ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'],
  1: ['.X.', 'XX.', '.X.', '.X.', 'XXX'],
  2: ['XXX', '..X', 'XXX', 'X..', 'XXX'],
  3: ['XXX', '..X', 'XXX', '..X', 'XXX'],
  4: ['X.X', 'X.X', 'XXX', '..X', '..X'],
  5: ['XXX', 'X..', 'XXX', '..X', 'XXX'],
  6: ['XXX', 'X..', 'XXX', 'X.X', 'XXX'],
  7: ['XXX', '..X', '.X.', '.X.', '.X.'],
  8: ['XXX', 'X.X', 'XXX', 'X.X', 'XXX'],
  9: ['XXX', 'X.X', 'XXX', '..X', 'XXX'],
  A: ['.X.', 'X.X', 'XXX', 'X.X', 'X.X'],
  B: ['XX.', 'X.X', 'XX.', 'X.X', 'XX.'],
  C: ['.XX', 'X..', 'X..', 'X..', '.XX'],
  D: ['XX.', 'X.X', 'X.X', 'X.X', 'XX.'],
  E: ['XXX', 'X..', 'XX.', 'X..', 'XXX'],
  F: ['XXX', 'X..', 'XX.', 'X..', 'X..'],
  N: ['X.X', 'XXX', 'XXX', 'XXX', 'X.X'],
  O: ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'],
  R: ['XX.', 'X.X', 'XX.', 'X.X', 'X.X'],
  T: ['XXX', '.X.', '.X.', '.X.', '.X.'],
  X: ['X.X', 'X.X', '.X.', 'X.X', 'X.X'],
  x: ['...', 'X.X', '.X.', 'X.X', '...'],
};

/** The rows of one glyph ('X' lit), or null when the font has none. */
export const glyphRows = (ch) => G[ch] || G[String(ch).toUpperCase()] || null;

export const glyphWidth = (text, px, gap = px) => text.length * 3 * px + Math.max(0, text.length - 1) * gap;

// Stamps `text` on a board facing +z (south) or -z. (x0, y0, z0) = the left-bottom corner of the text on the board's front face
// (left as seen by a viewer looking at the face), blocks (fractions allowed). px = pixel size in blocks (x and y), depth = how far
// the pixels stand off the face, face = 's' | 'n'. Returns the width used. Pixels are merged into runs along x to keep the box count low.
export function stamp(kit, text, x0, y0, z0, px, colour, opts = {}) {
  const { depth = 0.12, gap = px, face = 's', emissive = false } = opts;
  let cx = 0;
  for (const ch of String(text)) {
    const g = G[ch] || G[ch.toUpperCase()];
    if (g) {
      for (let r = 0; r < 5; r++) {
        let c = 0;
        while (c < 3) {
          if (g[r][c] !== 'X') { c++; continue; }
          let run = 1;
          while (c + run < 3 && g[r][c + run] === 'X') run++;
          const y1 = y0 + (5 - r) * px;
          const xa = x0 + cx + c * px;
          const xb = xa + run * px;
          if (face === 's') kit.detail(xa, y1 - px, z0, xb, y1, z0 + depth, colour, emissive ? { emissive: 1 } : {});
          else kit.detail(xa, y1 - px, z0 - depth, xb, y1, z0, colour, emissive ? { emissive: 1 } : {});
          c += run;
        }
      }
    }
    cx += 3 * px + gap;
  }
  return cx - gap;
}
