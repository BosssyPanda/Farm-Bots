// The numbers on a lesson step's or challenge's field (founder pick 2026-12-22, "Numbers plus frames"): wooden pegs with the
// column numbers along the near (south) edge and the row numbers at the west edge, and on every tile the open question names an
// orange frame with its (column, row) pair. Plain-colour boxes in the island's palette, in metres, built into one GeoBuilder
// (the host meshes it with the island's block material). The field's tile (c, r) has its north-west corner at
// (x0 + c, z0 + r); tile (0, 0) is the top-left. Heights are above the field's ground (the host sits the mesh on it).

import { GeoBuilder } from '../voxels-core.mjs';
import { addPixelText, textColumns } from './pixelText.mjs';
import { addTileRing } from './tileRing.mjs';

const INK = 'cream';
const PAINT = 'white';
const PEG = { post: 'timber', plate: 'plank_dark', postHeight: 0.26, plateHeight: 0.08, plateDepth: 0.62, gap: 0.3, px: 0.078 };
// The pair sits inside the frame's near bar: 0.43 m of height is 37 px at 1440 x 900 and 23 px at 1024 x 768.
const PAIR = { px: 0.07, pz: 0.086, maxWidth: 0.86, lift: 0.02, h: 0.02, offset: 0.08 };
const FRAME = { color: 'hat', height: 0.07, y: 0.012 };

function addPeg(builder, label, cx, cz) {
  const width = Math.max(0.5, textColumns(label) * PEG.px + 0.16);
  const post = 0.18;
  builder.box(cx - post / 2, 0, cz - post / 2, cx + post / 2, PEG.postHeight, cz + post / 2, PEG.post);
  const top = PEG.postHeight + PEG.plateHeight;
  builder.box(cx - width / 2, PEG.postHeight, cz - PEG.plateDepth / 2, cx + width / 2, top, cz + PEG.plateDepth / 2, PEG.plate);
  addPixelText(builder, label, { x: cx, z: cz, y: top, px: PEG.px, pz: 0.1, h: 0.02, color: INK });
}

/** Pegs along the south edge (columns, left to right) and the west edge (rows, top to bottom). */
function addPegs(builder, { x0, z0, cols, rows }) {
  for (let c = 0; c < cols; c += 1) addPeg(builder, String(c), x0 + c + 0.5, z0 + rows + PEG.gap + PEG.plateDepth / 2);
  for (let r = 0; r < rows; r += 1) addPeg(builder, String(r), x0 - PEG.gap - 0.25, z0 + r + 0.5);
}

/** One named tile's own pair, painted on the frame's near bar (the comma reads at 1440). */
function addPair(builder, field, { x: c, y: r }, glow) {
  const label = `${c},${r}`;
  const px = Math.min(PAIR.px, PAIR.maxWidth / textColumns(label));
  const pz = px * (PAIR.pz / PAIR.px);
  addPixelText(builder, label, { x: field.x0 + c + 0.5, z: field.z0 + r + 0.5 + PAIR.offset, y: PAIR.lift, px, pz, h: PAIR.h, color: PAINT, emissive: glow });
}

/** The orange frame of one named tile. */
function addAskedFrame(builder, field, { x: c, y: r }, glow) {
  addTileRing(builder, { x: field.x0 + c + 0.5, z: field.z0 + r + 0.5, y: FRAME.y, height: FRAME.height, color: FRAME.color, emissive: glow });
}

/** Only the pairs of these tiles, for the ones a plant stands on: the host draws them in front of the plant. */
export function buildPairs(field, tiles, glow = 0) {
  const builder = new GeoBuilder();
  for (const tile of tiles) addPair(builder, field, tile, glow);
  return builder;
}

/** The boxes for `field` ({ x0, z0, cols, rows, ownNumbers? }, metres and tiles) and the tiles ({ x, y } in tile units) the question names. */
/** `glow`: the frames' and pairs' own light, for a field on dark soil (the planter box); 0 on Home Farm's. `behind`: tiles whose pair is not painted here (buildPairs). */
export function buildFieldNumbers(field, asked = [], glow = 0, behind = []) {
  const builder = new GeoBuilder();
  // A field that paints its own numbers (the lesson strip's planter box) gets no pegs: nothing is numbered twice.
  if (!field.ownNumbers) addPegs(builder, field);
  for (const tile of asked) {
    addAskedFrame(builder, field, tile, glow);
    if (!behind.some(({ x, y }) => x === tile.x && y === tile.y)) addPair(builder, field, tile, glow);
  }
  return builder;
}
