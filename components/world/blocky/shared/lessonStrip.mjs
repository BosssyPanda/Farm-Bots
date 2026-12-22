// New file (the lesson strip, development looks until the founder picks one). The row of tiles the host stands on an island
// that has no farm field, so Bossy can act a lesson step out: `buildStrip(look, island, frame)` returns the plain-colour boxes
// of one look in metres, as one GeoBuilder (the host meshes it with the island's block material). `frame` = { x0, z0, cols,
// rows, y }: the north-west corner of tile (0, 0) and the ground height; tile (c, r) covers x0 + c .. x0 + c + 1 and z0 + r ..
// z0 + r + 1. The camera looks north, so "front" is the south side (+z). Three looks:
//   1 "Planter box": a raised box of planks, the numbers cream on the front board, each under its tile.
//   2 "Soil in the ground": flat soil tiles level with the ground, a low wooden edge, the numbers on pegs in front.
//   3 "The island's own tiles": flat plates in the island's own material, the crops in small pots, the numbers painted on.
import { GeoBuilder } from '../voxels-core.mjs';
import { addPixelText, textColumns, GLYPHS, GLYPH_ROWS } from './pixelText.mjs';

export const STRIP_LOOKS = Object.freeze({
  1: 'Planter box',
  2: 'Soil in the ground',
  3: "The island's own tiles",
});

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

// Look 1.
const BOX = { height: 0.5, wall: 0.15, soil: 0.4, divider: 0.06, dividerTop: 0.46, plank: 0.15, groove: 0.0167 };
// Digits on the front board: 5 rows of 0.058 m is 0.29 m tall on a 0.5 m board.
const FRONT_TEXT = { px: 0.07, py: 0.066, depth: 0.02 };

/** The island's own tile material for look 3: a plate colour (and a second shade for a checker), a rim, a pot, the painted ink. */
export const OWN_TILES = Object.freeze({
  'market-town': { plate: 'thatch', plateAlt: 'wheat', rim: 'rope', pot: 'crate_dark', ink: 'plank_dark' },
  'harbor-warehouse': { plate: 'wet_plank', plateAlt: 'plank', rim: 'timber', pot: 'iron', ink: 'cream' },
  'hedge-maze': { plate: 'marble', plateAlt: 'plaster', rim: 'hedge_moon', pot: 'stone', ink: 'ink' },
  observatory: { plate: 'cobble_cream', plateAlt: 'dome_white', rim: 'indigo', pot: 'board_indigo', ink: 'indigo' },
});
const FALLBACK_TILES = Object.freeze({ plate: 'plank', plateAlt: 'plank_dark', rim: 'timber', pot: 'crate_dark', ink: 'ink' });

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

// ---------------------------------------------------------------------------------------------------- look 1: planter box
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

// ---------------------------------------------------------------------------------------------------- look 2: soil in the ground
function buildGround(b, f) {
  const { x0, z0, cols, rows, y } = f;
  const lift = 0.04;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) b.box(x0 + c, y, z0 + r, x0 + c + 1, y + lift, z0 + r + 1, (c + r) % 2 === 0 ? SOIL : SOIL_DARK);
  }
  const e = 0.1;
  const h = 0.13;
  b.box(x0 - e, y, z0 - e, x0 + cols + e, y + h, z0, PLANK);
  b.box(x0 - e, y, z0 + rows, x0 + cols + e, y + h, z0 + rows + e, PLANK);
  b.box(x0 - e, y, z0, x0, y + h, z0 + rows, PLANK);
  b.box(x0 + cols, y, z0, x0 + cols + e, y + h, z0 + rows, PLANK);
  for (let c = 0; c < cols; c += 1) addPeg(b, String(c), x0 + c + 0.5, z0 + rows + e + 0.3, y);
  if (rows > 1) for (let r = 0; r < rows; r += 1) addPeg(b, String(r), x0 - e - 0.3, z0 + r + 0.5, y, 0.3);
  return { soilTop: y + lift };
}

// ---------------------------------------------------------------------------------------------------- look 3: the island's own tiles
function buildOwn(b, f, island) {
  const { x0, z0, cols, rows, y } = f;
  const own = OWN_TILES[island] ?? FALLBACK_TILES;
  const plate = 0.07;
  const gap = 0.06;
  const potH = 0.2;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const ax = x0 + c + gap / 2;
      const az = z0 + r + gap / 2;
      b.box(ax, y, az, ax + 1 - gap, y + plate, az + 1 - gap, (c + r) % 2 === 0 ? own.plate : own.plateAlt);
      // A rim round the plate's top edge, so a plate reads as an object and not a stain.
      b.box(ax, y + plate, az, ax + 1 - gap, y + plate + 0.02, az + 0.04, own.rim);
      b.box(ax, y + plate, az + 1 - gap - 0.04, ax + 1 - gap, y + plate + 0.02, az + 1 - gap, own.rim);
      b.box(ax, y + plate, az, ax + 0.04, y + plate + 0.02, az + 1 - gap, own.rim);
      b.box(ax + 1 - gap - 0.04, y + plate, az, ax + 1 - gap, y + plate + 0.02, az + 1 - gap, own.rim);
      // The small pot, and its soil.
      const px0 = x0 + c + 0.27;
      const pz0 = z0 + r + 0.1;
      b.box(px0, y + plate, pz0, px0 + 0.46, y + plate + potH, pz0 + 0.44, own.pot);
      b.box(px0 + 0.05, y + plate + potH, pz0 + 0.05, px0 + 0.41, y + plate + potH + 0.012, pz0 + 0.39, SOIL, { skip: '-y' });
      // The number, painted on the plate in front of the pot.
      addPixelText(b, String(c), { x: x0 + c + 0.5, z: z0 + r + 0.74, y: y + plate + 0.02, px: 0.07, pz: 0.058, h: 0.014, color: own.ink });
    }
  }
  if (rows > 1) for (let r = 0; r < rows; r += 1) addPixelText(b, String(r), { x: x0 - 0.3, z: z0 + r + 0.5, y: y + 0.01, px: 0.07, pz: 0.07, h: 0.012, color: own.ink });
  return { soilTop: y + plate + potH + 0.012 };
}

/**
 * The strip's boxes and where its crops stand: `soilTop` is the height the crop field starts at.
 * `look` 1, 2 or 3; `island` the island's id (look 3 takes its material from it).
 */
export function buildStrip(look, island, frame) {
  if (!STRIP_LOOKS[look]) throw new Error(`unknown lesson strip look "${look}"`);
  const builder = new GeoBuilder();
  const { soilTop } = look === 1 ? buildPlanter(builder, frame) : look === 2 ? buildGround(builder, frame) : buildOwn(builder, frame, island);
  return { builder, soilTop };
}
