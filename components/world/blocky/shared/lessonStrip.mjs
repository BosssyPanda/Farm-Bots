// The lesson strip (founder's pick 2026-12-22: the planter box). The row of tiles the host stands on an island that has no farm
// field, so Bossy can act a lesson step out: `buildStrip(frame)` returns the plain-colour boxes in metres, as one GeoBuilder (the
// host meshes it with the island's block material). `frame` = { x0, z0, cols, rows, y }: the north-west corner of tile (0, 0)
// and the ground height; tile (c, r) covers x0 + c .. x0 + c + 1 and z0 + r .. z0 + r + 1. The camera looks north, so "front" is
// the south side (+z). A raised box of planks, the numbers cream on the front board, each under its tile.
import { GeoBuilder } from '../voxels-core.mjs';
import { addPixelText, textColumns, GLYPHS, GLYPH_ROWS } from './pixelText.mjs';

const hexLinear = (hex) => [16, 8, 0].map((shift) => {
  const c = ((hex >> shift) & 255) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

const PLANK = hexLinear(0x8d5c36);
const GROOVE = hexLinear(0x6b4528);
const CREAM = hexLinear(0xfaf4e6);
const SOIL = hexLinear(0x5a3b28);
const SOIL_DARK = hexLinear(0x4a2f1f);
const GLOW = 0.3;
const SOIL_LIGHT = hexLinear(0x6e482f);

const BOX = { height: 0.5, wall: 0.15, soil: 0.4, divider: 0.06, dividerTop: 0.46, plank: 0.15, groove: 0.0167 };
// Digits on the front board: 5 rows of 0.058 m is 0.29 m tall on a 0.5 m board.
const FRONT_TEXT = { px: 0.07, py: 0.066, depth: 0.02 };

/** Digits standing on a vertical face that looks south (+z): `(x, y)` is the centre of the text, the boxes reach `depth` out from `z`. */
export function addFrontText(builder, text, { x, y, z, px, py, depth, color }) {
  const cols = textColumns(text);
  const left = x - (cols * px) / 2;
  const top = y + (GLYPH_ROWS * py) / 2;
  let at = 0;
  for (const ch of text.toUpperCase()) {
    const glyph = GLYPHS[ch];
    for (let row = 0; row < GLYPH_ROWS; row += 1) {
      let c = 0;
      while (c < glyph[row].length) {
        if (glyph[row][c] !== '#') {
          c += 1;
          continue;
        }
        let end = c;
        while (end + 1 < glyph[row].length && glyph[row][end + 1] === '#') end += 1;
        builder.box(left + (at + c) * px, top - (row + 1) * py, z, left + (at + end + 1) * px, top - row * py, z + depth, color, { emissive: GLOW });
        c = end + 1;
      }
    }
    at += glyph[0].length + 1;
  }
}

function buildPlanter(b, f) {
  const { x0, z0, cols, rows, y } = f;
  const w = BOX.wall;
  const xa = x0 - w;
  const xb = x0 + cols + w;
  const za = z0 - w;
  const zb = z0 + rows + w;
  for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) b.box(x0 + c, y, z0 + r, x0 + c + 1, y + BOX.soil, z0 + r + 1, (c + r) % 2 === 0 ? SOIL : SOIL_LIGHT);
  // The four walls, in the groove colour, with the front and the sides planked on top (grooves show between the planks).
  b.box(xa, y, za, xb, y + BOX.height, z0, GROOVE);
  b.box(xa, y, zb - w, xb, y + BOX.height, zb, GROOVE);
  b.box(xa, y, z0, x0, y + BOX.height, zb - w, GROOVE);
  b.box(x0 + cols, y, z0, xb, y + BOX.height, zb - w, GROOVE);
  const planks = 3;
  const pitch = BOX.height / planks;
  for (let k = 0; k < planks; k += 1) {
    const lo = y + k * pitch + BOX.groove / 2;
    const hi = y + (k + 1) * pitch - BOX.groove / 2;
    b.box(xa, lo, zb, xb, hi, zb + 0.012, PLANK);
    b.box(xa, lo, za - 0.012, xb, hi, za, PLANK);
    b.box(xa - 0.012, lo, za, xa, hi, zb, PLANK);
    b.box(xb, lo, za, xb + 0.012, hi, zb, PLANK);
  }
  // The rim's top, one plank colour all round (the soil inside stays open below it).
  const top = y + BOX.height;
  b.box(xa, top, za, xb, top + 0.012, z0, PLANK, { skip: '-y' });
  b.box(xa, top, zb - w, xb, top + 0.012, zb, PLANK, { skip: '-y' });
  b.box(xa, top, z0, x0, top + 0.012, zb - w, PLANK, { skip: '-y' });
  b.box(x0 + cols, top, z0, xb, top + 0.012, zb - w, PLANK, { skip: '-y' });
  // One board line between neighbouring tiles, low, so the tiles read as separate beds.
  for (let c = 1; c < cols; c += 1) b.box(x0 + c - BOX.divider / 2, y + BOX.soil - 0.02, z0, x0 + c + BOX.divider / 2, y + BOX.dividerTop, z0 + rows, PLANK);
  for (let r = 1; r < rows; r += 1) b.box(x0, y + BOX.soil - 0.02, z0 + r - BOX.divider / 2, x0 + cols, y + BOX.dividerTop, z0 + r + BOX.divider / 2, PLANK);
  // The column numbers on the front board, each under its tile.
  for (let c = 0; c < cols; c += 1) addFrontText(b, String(c), { x: x0 + c + 0.5, y: y + BOX.height / 2, z: zb + 0.012, ...FRONT_TEXT, color: CREAM });
  if (rows > 1) addRowPegs(b, f, xa - 0.22);
  return { soilTop: y + BOX.soil };
}

/** Row numbers on small pegs beside the west edge (a field more than 1 tile deep). */
function addRowPegs(b, { z0, rows, y }, x) {
  for (let r = 0; r < rows; r += 1) addPeg(b, String(r), x, z0 + r + 0.5, y, 0.22);
}

function addPeg(b, label, cx, cz, y, depth = 0.46) {
  const width = Math.max(0.46, textColumns(label) * 0.07 + 0.16);
  b.box(cx - 0.09, y, cz - 0.09, cx + 0.09, y + 0.26, cz + 0.09, 'timber');
  b.box(cx - width / 2, y + 0.26, cz - depth / 2, cx + width / 2, y + 0.34, cz + depth / 2, 'plank_dark');
  addPixelText(b, label, { x: cx, z: cz, y: y + 0.34, px: 0.07, pz: Math.min(0.09, (depth - 0.06) / GLYPH_ROWS), h: 0.02, color: CREAM });
}

/** The strip's boxes and where its crops stand: `soilTop` is the height the crop field starts at. */
export function buildStrip(frame) {
  const builder = new GeoBuilder();
  const { soilTop } = buildPlanter(builder, frame);
  return { builder, soilTop };
}
