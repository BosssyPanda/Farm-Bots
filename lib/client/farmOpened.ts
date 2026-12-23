/*
 * The crops and machines the 3D farm shows, from the save's unlock ids. The challenges open them under the engine's names (crop:corn,
 * machine:price-ledger); 3 machines have another name on the field. Pure.
 */
import type { FarmCropId, FarmMachineId } from "@/components/world/blocky/farm/farm.mjs";

export const MACHINE_OF_UNLOCK: Readonly<Record<string, FarmMachineId>> = { "sprinkler-post": "sprinkler", "price-ledger": "price-board", "assembly-bench": "tractor-bench" };

export interface FarmOpened {
  readonly crops: FarmCropId[];
  readonly machines: FarmMachineId[];
}

/** Wheat is always open. */
export function openedOf(ids: readonly string[]): FarmOpened {
  const crops = new Set<FarmCropId>(["WHEAT"]);
  const machines = new Set<FarmMachineId>();
  for (const id of ids) {
    if (id.startsWith("crop:")) crops.add(id.slice(5).toUpperCase() as FarmCropId);
    if (id.startsWith("machine:")) machines.add(MACHINE_OF_UNLOCK[id.slice(8)] ?? (id.slice(8) as FarmMachineId));
  }
  return { crops: [...crops], machines: [...machines] };
}
