/**
 * Crop growth for the replay: how far a planted crop has grown at a tick, and its stage.
 *
 * Grow ticks provenance: contract handoff 1 `types/contract.ts` (CropName); engine `farmbots.api.Crop`
 * at 7d4b440. The generated content catalog (M1 step 5) replaces CROP_GROW_TICKS: delete the table then,
 * do not edit it here.
 */
import type { CropName, TileState } from "./types";

/** Every crop that grows: all crop names but NONE. */
export type GrowingCrop = Exclude<CropName, "NONE">;

export const GROWING_CROPS: ReadonlyArray<GrowingCrop> = Object.freeze(["WHEAT", "CORN", "PUMPKIN", "CARROT"]);

/** Ticks from planting to ripe. */
export const CROP_GROW_TICKS: Readonly<Record<GrowingCrop, number>> = Object.freeze({
  WHEAT: 4,
  CORN: 6,
  PUMPKIN: 10,
  CARROT: 5,
});

/** none: empty tile; sprout: the plant tick; growing: after it, before ripe; ripe: grow ticks have passed. */
export type GrowthStage = "none" | "sprout" | "growing" | "ripe";

function checkTick(tick: number): void {
  if (!Number.isSafeInteger(tick) || tick < 0) throw new RangeError(`tick ${tick} must be a whole number of at least 0`);
}

/** Ticks since planting; throws when the tile breaks the contract (a crop with no plant tick, or planted later). */
function elapsedTicks(tile: TileState, tick: number): number {
  checkTick(tick);
  // A start frame's crop may be planted before tick 0 (M1 step 6), so the plant tick may be negative.
  if (!Number.isSafeInteger(tile.plantedAt)) {
    throw new RangeError(`a ${tile.crop} tile needs a whole-number plant tick, not ${tile.plantedAt}`);
  }
  if (tick < tile.plantedAt) throw new RangeError(`tick ${tick} comes before the plant tick ${tile.plantedAt}`);
  return tick - tile.plantedAt;
}

/** How far the crop has grown, from 0 on the plant tick to 1 when ripe (it stays 1 after). Empty tiles give 0. */
export function growth(tile: TileState, tick: number): number {
  if (tile.crop === "NONE") {
    checkTick(tick);
    return 0;
  }
  return Math.min(1, elapsedTicks(tile, tick) / CROP_GROW_TICKS[tile.crop]);
}

/** The tile's growth stage at the tick. */
export function stage(tile: TileState, tick: number): GrowthStage {
  if (tile.crop === "NONE") {
    checkTick(tick);
    return "none";
  }
  const elapsed = elapsedTicks(tile, tick);
  if (elapsed >= CROP_GROW_TICKS[tile.crop]) return "ripe";
  return elapsed === 0 ? "sprout" : "growing";
}
