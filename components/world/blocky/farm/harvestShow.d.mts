/** Types for harvestShow.mjs (the harvest's show in a running world). Keep in step with the implementation. */
import type { FxBox, HarvestStyle } from "./harvestFx.mjs";

/** How the harvest looks in the game (the owner's pick). */
export const HARVEST_STYLE: HarvestStyle;
/** The cubes a pool needs at most. */
export const HARVEST_BOXES: number;
/** Seconds between 2 harvests that still count as in a row. */
export const STREAK_GAP: number;

export interface HarvestShowOptions {
  readonly style: HarvestStyle;
  /** Metres: the line in front of the field the cart rolls on. */
  readonly cartZ: number;
  /** Draws the cubes of this moment (harvestPool.mjs). */
  readonly draw: (boxes: readonly FxBox[]) => void;
  readonly reduced?: boolean;
  /** A crop is in the cart: the crop sign counts up now. */
  readonly onLand?: (golden: boolean) => void;
  /** A crop was picked: the tone, one step higher for each harvest in a row (1 for the first). */
  readonly onTone?: (streak: number, golden: boolean) => void;
}

export interface HarvestShow {
  harvest(picked: { readonly x: number; readonly z: number; readonly crop: string; readonly golden?: boolean }): void;
  update(dt: number, head: readonly [number, number, number], facing: { readonly x: number; readonly y: number; readonly z: number; readonly w: number }): boolean;
  settle(): void;
  clear(): void;
  setCartZ(z: number): void;
  setReduced(reduced: boolean): void;
  readonly cartX: number | null;
  readonly load: number;
  readonly streak: number;
}
export function createHarvestShow(options: HarvestShowOptions): HarvestShow;
