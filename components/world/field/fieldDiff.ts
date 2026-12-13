/**
 * What each field tile shows (crop and size) and which tiles changed between two frames, so the
 * instanced crops update only those tiles.
 */
import { GROWING_CROPS, growth, type GrowingCrop } from "@/lib/sim/crops";
import type { CropName, PlotSize, TileState } from "@/lib/sim/types";

/** A tile as drawn: its crop and the instance scale. */
export interface TileVisual {
  readonly crop: CropName;
  readonly scale: number;
}

/** A sprout's size relative to the ripe crop, so a crop planted this tick is still visible. */
export const SPROUT_SCALE = 0.25;

export const EMPTY_VISUAL: TileVisual = Object.freeze({ crop: "NONE", scale: 0 });

/** Scale grows linearly with growth: SPROUT_SCALE on the plant tick, 1 when ripe. */
export function tileVisual(tile: TileState, tick: number): TileVisual {
  if (tile.crop === "NONE") return EMPTY_VISUAL;
  return { crop: tile.crop, scale: SPROUT_SCALE + (1 - SPROUT_SCALE) * growth(tile, tick) };
}

/** The field before anything is drawn: every tile empty. */
export function emptyField(plot: PlotSize): TileVisual[] {
  return Array.from({ length: plot.width * plot.height }, () => EMPTY_VISUAL);
}

/** Every tile's visual, row by row (index = y * width + x). */
export function fieldVisuals(readTile: (x: number, y: number) => TileState, plot: PlotSize, tick: number): TileVisual[] {
  const visuals: TileVisual[] = [];
  for (let y = 0; y < plot.height; y += 1) {
    for (let x = 0; x < plot.width; x += 1) visuals.push(tileVisual(readTile(x, y), tick));
  }
  return visuals;
}

/** Indices, in order, of the tiles whose crop or scale differs. */
export function changedTiles(previous: ReadonlyArray<TileVisual>, next: ReadonlyArray<TileVisual>): number[] {
  if (previous.length !== next.length) {
    throw new RangeError(`cannot compare a field of ${previous.length} tiles with one of ${next.length}`);
  }
  const changed: number[] = [];
  next.forEach((visual, index) => {
    const before = previous[index];
    if (before.crop !== visual.crop || before.scale !== visual.scale) changed.push(index);
  });
  return changed;
}

/** How many tiles hold each crop. */
export function cropCounts(visuals: ReadonlyArray<TileVisual>): Record<GrowingCrop, number> {
  const counts = Object.fromEntries(GROWING_CROPS.map((crop) => [crop, 0])) as Record<GrowingCrop, number>;
  for (const visual of visuals) {
    if (visual.crop !== "NONE") counts[visual.crop] += 1;
  }
  return counts;
}
