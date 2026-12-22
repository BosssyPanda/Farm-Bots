// New file (look options for the beginner fixes, development only until one is picked). Tile numbers for a lesson
// step's field: "numbers-1" wooden pegs along the near (south) edge for the columns and the left edge for the rows (Bossy
// stands on tile (0, 0) and hovers above it, so a peg behind him would be hidden; the near edge never is), "numbers-2" a painted pair on the near half of every tile,
// "numbers-3" the pegs plus a framed pair only on the tiles the question names. Everything is plain-colour boxes in
// the island's palette, in metres, built into one GeoBuilder (the host meshes it with the island's block material).
// The field's tile (c, r) has its north-west corner at (x0 + c, z0 + r); tile (0, 0) is the top-left.

import { GeoBuilder } from '../voxels-core.mjs';
import { addPixelText, textColumns } from './pixelText.mjs';
import { addTileRing } from './tileRing.mjs';

export const NUMBER_OPTIONS = Object.freeze({
  'numbers-1': 'Wooden pegs',
  'numbers-2': 'Painted pairs',
  'numbers-3': 'Pegs and asked tiles',
});

const INK = 'cream';
const PAINT = 'white';
const PEG = { post: 'timber', plate: 'plank_dark', postHeight: 0.26, plateHeight: 0.08, plateDepth: 0.62, gap: 0.3, px: 0.078, pz: 0.1 };
// The pair sits on the tile's near (south) half: a crop standing in the middle never hides it, and 0.43 m of height is 37 px at 1440 x 900 and 23 px at 1024 x 768.
const PAIR = { px: 0.07, pz: 0.086, maxWidth: 0.86, nearOffset: 0.24, lift: 0.02, h: 0.02 };
const FRAME = { color: 'hat', height: 0.07, pairOffset: 0.08 };

function addPeg(builder, label, cx, cz) {
  const width = Math.max(0.5, textColumns(label) * PEG.px + 0.16);
  const post = 0.18;
  builder.box(cx - post / 2, 0, cz - post / 2, cx + post / 2, PEG.postHeight, cz + post / 2, PEG.post);
  const top = PEG.postHeight + PEG.plateHeight;
  builder.box(cx - width / 2, PEG.postHeight, cz - PEG.plateDepth / 2, cx + width / 2, top, cz + PEG.plateDepth / 2, PEG.plate);
  addPixelText(builder, label, { x: cx, z: cz, y: top, px: PEG.px, pz: PEG.pz, h: 0.02, color: INK });
}

/** Pegs along the south edge (columns, left to right) and the west edge (rows, top to bottom). */
function addPegs(builder, { x0, z0, cols, rows }) {
  for (let c = 0; c < cols; c += 1) addPeg(builder, String(c), x0 + c + 0.5, z0 + rows + PEG.gap + PEG.plateDepth / 2);
  for (let r = 0; r < rows; r += 1) addPeg(builder, String(r), x0 - PEG.gap - 0.25, z0 + r + 0.5);
}

/** The tile's own pair (column, row), painted flat on the tile's near half; the brackets are left off to keep the digits big. */
function addPair(builder, c, r, { x0, z0 }, offset = PAIR.nearOffset) {
  const label = `${c},${r}`;
  const px = Math.min(PAIR.px, PAIR.maxWidth / textColumns(label));
  const pz = px * (PAIR.pz / PAIR.px);
  addPixelText(builder, label, { x: x0 + c + 0.5, z: z0 + r + 0.5 + offset, y: PAIR.lift, px, pz, h: PAIR.h, color: PAINT });
}

function addAskedTile(builder, field, [c, r]) {
  addTileRing(builder, { x: field.x0 + c + 0.5, z: field.z0 + r + 0.5, y: 0.012, height: FRAME.height, color: FRAME.color });
  // Inside the frame's near bar, a little below the middle.
  addPair(builder, c, r, field, FRAME.pairOffset);
}

/** The option's boxes. `asked`: the [column, row] tiles the question names (option 3 only). */
export function buildTileNumbers(option, field, asked = []) {
  if (!NUMBER_OPTIONS[option]) throw new Error(`unknown number option "${option}"`);
  const builder = new GeoBuilder();
  if (option !== 'numbers-2') addPegs(builder, field);
  if (option === 'numbers-2') for (let r = 0; r < field.rows; r += 1) for (let c = 0; c < field.cols; c += 1) addPair(builder, c, r, field);
  if (option === 'numbers-3') for (const tile of asked) addAskedTile(builder, field, tile);
  return builder;
}
