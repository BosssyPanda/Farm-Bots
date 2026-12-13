/**
 * createGrowth's light lookups on the page, where the voxel world does not exist (it stays in the island
 * worker). The worker baked each plant bit's light; this answers `lightAt` for those cells exactly as
 * VoxelWorld.lightAt does (it floors the point to its cell), and throws for any other cell instead of returning
 * darkness.
 */
import type { Bit, VoxelWorld } from "@/components/world/blocky/grid.mjs";
import type { IslandPart } from "./islandPayload";

export type LightProbe = Pick<VoxelWorld, "lightAt">;

const cellKey = (x: number, y: number, z: number): string => `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;

export function lightProbeOf(part: Pick<IslandPart, "bits" | "bitLight">): LightProbe {
  if (part.bitLight.length !== part.bits.length * 2) {
    throw new RangeError(`${part.bits.length} plant bits need ${part.bits.length * 2} light values, not ${part.bitLight.length}`);
  }
  const light = new Map<string, readonly [number, number]>();
  part.bits.forEach((bit: Bit, i) => light.set(cellKey(bit.x, bit.y + 0.5, bit.z), [part.bitLight[i * 2], part.bitLight[i * 2 + 1]]));
  return {
    lightAt(x, y, z) {
      const found = light.get(cellKey(x, y, z));
      if (found === undefined) throw new RangeError(`no baked light for the cell at (${x}, ${y}, ${z}): only plant bits carry light out of the worker`);
      return [found[0], found[1]];
    },
  };
}
