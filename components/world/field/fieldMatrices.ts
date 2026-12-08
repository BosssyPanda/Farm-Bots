/**
 * Instance matrices for the field: one slot per tile (slot = y * width + x) in every crop's
 * InstancedMesh and in the soil mesh. Writes into the matrix it is given, so the frame loop allocates
 * nothing.
 */
import { Matrix4, Quaternion, Vector3 } from "three";
import { tileCenter, type FieldPlacement } from "@/components/world/cursor/pick";
import { SOIL_HEIGHT_M } from "@/components/world/islands/home-farm/layout";
import type { PlotSize } from "@/lib/sim/types";
import type { TileRef } from "@/lib/stores/selection";

const NO_ROTATION = new Quaternion();
const scratchPosition = new Vector3();
const scratchScale = new Vector3();

export function slotTile(plot: PlotSize, slot: number): TileRef {
  if (!Number.isInteger(slot) || slot < 0 || slot >= plot.width * plot.height) {
    throw new RangeError(`slot ${slot} is not on a ${plot.width} x ${plot.height} field`);
  }
  return { x: slot % plot.width, y: Math.floor(slot / plot.width) };
}

/** A crop standing on the soil at its tile's centre, uniformly scaled; scale 0 collapses the slot. */
export function cropSlotMatrix(target: Matrix4, placement: FieldPlacement, slot: number, scale: number): Matrix4 {
  const centre = tileCenter(placement, slotTile(placement.plot, slot));
  scratchPosition.set(centre.x, SOIL_HEIGHT_M, centre.z);
  return target.compose(scratchPosition, NO_ROTATION, scratchScale.setScalar(scale));
}

/** A soil slab (a box SOIL_HEIGHT_M tall, centred on its origin) with its top at SOIL_HEIGHT_M. */
export function soilSlotMatrix(target: Matrix4, placement: FieldPlacement, slot: number): Matrix4 {
  const centre = tileCenter(placement, slotTile(placement.plot, slot));
  return target.makeTranslation(centre.x, SOIL_HEIGHT_M / 2, centre.z);
}
