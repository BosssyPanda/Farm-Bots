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

export const GROWING_CROPS: ReadonlyArray<GrowingCrop> = Object.freeze(["WHEAT", "CORN", "PUMPKIN", "CARROT", "SUNFLOWER", "BERRY", "PETAL", "MELON", "CLOVER", "GOURD"]);

/** Ticks from planting to ripe. */
export const CROP_GROW_TICKS: Readonly<Record<GrowingCrop, number>> = Object.freeze({
  WHEAT: 4,
  CORN: 6,
  PUMPKIN: 10,
  CARROT: 5,
  SUNFLOWER: 8,
  BERRY: 7,
  PETAL: 5,
  MELON: 12,
  CLOVER: 3,
  GOURD: 14,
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

/**
 * The block field's look for a tile (look-samples commit 6362a5d, blocky/bits.js STAGE): 0 empty, 1 sprout
 * (4 small plants), 2 growing (6 taller plants), 3 ripe (9 full plants).
 */
export type CropStage = 0 | 1 | 2 | 3;

export interface CropStageTable {
  /** Ticks after planting from which the tile shows stage 2. Stage 1 shows before it; stage 3 from the grow ticks. */
  readonly growingFrom: number;
}

/**
 * Stage tables per crop (port plan D6). The sample has wheat only and ripens it by script; real crops ripen
 * by tick, so each crop shows its sprout for the first half of its grow time, rounded up. Tuning, not
 * contract: the founder's look check (f) on the block looks may move these.
 */
export const CROP_STAGE_TABLES: Readonly<Record<GrowingCrop, CropStageTable>> = Object.freeze({
  WHEAT: Object.freeze({ growingFrom: 2 }),
  CORN: Object.freeze({ growingFrom: 3 }),
  PUMPKIN: Object.freeze({ growingFrom: 5 }),
  CARROT: Object.freeze({ growingFrom: 3 }),
  SUNFLOWER: Object.freeze({ growingFrom: 4 }),
  BERRY: Object.freeze({ growingFrom: 4 }),
  PETAL: Object.freeze({ growingFrom: 3 }),
  MELON: Object.freeze({ growingFrom: 6 }),
  CLOVER: Object.freeze({ growingFrom: 2 }),
  GOURD: Object.freeze({ growingFrom: 7 }),
});

/** The tile's look in the block field at the tick. Throws, like growth(), on a tile that breaks the contract. */
export function cropStage(tile: TileState, tick: number): CropStage {
  if (tile.crop === "NONE") {
    checkTick(tick);
    return 0;
  }
  const elapsed = elapsedTicks(tile, tick);
  if (elapsed >= CROP_GROW_TICKS[tile.crop]) return 3;
  return elapsed >= CROP_STAGE_TABLES[tile.crop].growingFrom ? 2 : 1;
}
