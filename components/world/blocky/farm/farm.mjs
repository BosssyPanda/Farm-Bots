// The player's own farm in 3D. The border is typed in farm.d.mts (written first); the parts below fill it in.
export const FARM_CROPS = Object.freeze(['WHEAT', 'CORN', 'CARROT', 'PUMPKIN', 'SUNFLOWER', 'BERRY', 'PETAL', 'MELON', 'CLOVER', 'GOURD']);
export const FARM_MACHINES = Object.freeze(['seed-hopper', 'sprinkler', 'row-cart', 'packing-press', 'bin-silo', 'price-board', 'sorting-shelf', 'crate-stacker', 'tractor-bench']);
export const FARM_SIZES = Object.freeze([{ width: 6, height: 4 }, { width: 8, height: 6 }, { width: 10, height: 8 }, { width: 12, height: 8 }]);
// Grow ticks (full speed): the 5 engine crops are the visual table of this try-out; the engine is the truth for the rules.
const GROW_TICKS = { WHEAT: 4, CARROT: 6, CORN: 8, SUNFLOWER: 10, PUMPKIN: 12, BERRY: 7, PETAL: 5, MELON: 12, CLOVER: 3, GOURD: 14 };
export function stageFor(crop, growth) {
  const need = 2 * (GROW_TICKS[crop] ?? 8);
  const f = growth / need;
  return f >= 1 ? 3 : f >= 0.6 ? 2 : f >= 0.25 ? 1 : 0;
}
export function tileViewOf(tile) {
  if (tile.crop === null) return { crop: null, stage: 0, moisture: tile.moisture };
  const view = { crop: tile.crop, stage: stageFor(tile.crop, tile.growth), moisture: tile.moisture };
  if (tile.number !== undefined) view.number = tile.number;
  if (tile.group !== undefined) view.group = tile.group;
  return view;
}
export function mountFarm() {
  throw new Error('mountFarm: the farm is being built behind this border');
}
