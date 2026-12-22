// A whole number as plain boxes (DH10, new file; the sample's digitBoxes (buildings/boats.js) draws only the numerals 1 to 7, which is all
// the sample's six crates needed). A real run's crates carry the engine's own numbers: 0 to 99 and a minus sign. Same 3 x 5 pixel look as
// the sample's digits. Boxes are [x0, y0, z0, x1, y1, z1, colour], metres, in the frame of digitBoxes (face +z, reading left to right along +x).
const FONT = {
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'],
  7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'],
  '-': ['000', '000', '111', '000', '000'],
};
const GLYPH_COLUMNS = 3;
const GAP_COLUMNS = 1;
const GLYPH_ROWS = 5;
const r4 = (v) => Math.round(v * 1e4) / 1e4;

/** The text a number shows: its digits, with a leading minus; null when it is not a whole number the plate can carry (-9 to 99). */
export function plateText(n) {
  return Number.isInteger(n) && n >= -9 && n <= 99 ? String(n) : null;
}

/** Width in pixels of a text of `count` glyphs. */
export const textColumns = (count) => count * GLYPH_COLUMNS + (count - 1) * GAP_COLUMNS;

/**
 * The boxes of `text` (digits and "-"): origin = the min corner of the text's bounding box, px = one pixel's size, depth = thickness in z.
 * Horizontal runs of lit pixels in a row become one box.
 */
export function numberBoxes(text, { origin = [0, 0, 0], px = 0.1, depth = 0.05, colour = 'ink' } = {}) {
  const [ox, oy, oz] = origin;
  const boxes = [];
  [...text].forEach((ch, g) => {
    const rows = FONT[ch];
    if (!rows) throw new RangeError(`the plate font has no "${ch}"`);
    const left = g * (GLYPH_COLUMNS + GAP_COLUMNS);
    rows.forEach((row, r) => {
      for (const run of row.matchAll(/1+/g)) {
        const u0 = left + run.index;
        const u1 = u0 + run[0].length;
        const v = GLYPH_ROWS - 1 - r;
        boxes.push([r4(ox + u0 * px), r4(oy + v * px), oz, r4(ox + u1 * px), r4(oy + (v + 1) * px), r4(oz + depth), colour]);
      }
    });
  });
  return boxes;
}
