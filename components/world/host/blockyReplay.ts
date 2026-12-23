/**
 * The replay driver's world on the block island (replayDriver.ts): plot tiles to metres through ctx.field, plants
 * and harvests through the world's bus (so they pop, puff and sparkle as in the sample), grows and resets through
 * its crop field, and Bossy's flight, landing and dip. A new run re-lays the field when its plot differs and, when
 * it has frames, tells the world and the rig a run started (the rig takes the field framing).
 */
import { ease, type Cancelable, type Emitter } from "@/components/world/blocky/shared/util.mjs";
import type { BlockyWorld } from "@/components/world/blocky/world.mjs";
import type { PlotSize } from "@/lib/sim/types";
import type { ReplayTile, ReplayWorld } from "./replayDriver";

/** ctx.field: the plot's north-west corner in metres and its size in tiles (updated in place on a re-plot). */
export interface ReplayFieldFrame {
  readonly x0: number;
  readonly z0: number;
}

export interface ReplayWorldParts {
  readonly bus: Emitter;
  /** What the replay moves: Bossy and a crop field (the lesson strip brings its own). */
  readonly world: Pick<BlockyWorld, "bossy" | "crops">;
  readonly field: ReplayFieldFrame;
  /** Re-lays the field when the plot differs from the one it has. */
  setPlot(plot: PlotSize): void;
  /** A method challenge's new reply: the host lowers Bossy's arms. */
  onIdle(): void;
  /** Back to ready after a run: the host lowers Bossy's arms and brings the camera home. */
  onReady(reduced: boolean): void;
}

export function replayWorldOf({ bus, world, field, setPlot, onIdle, onReady }: ReplayWorldParts): ReplayWorld {
  const at = (tile: ReplayTile): { c: number; r: number; x: number; z: number } => ({ c: tile.x, r: tile.y, x: field.x0 + tile.x + 0.5, z: field.z0 + tile.y + 0.5 });
  let flight: Cancelable | null = null;
  const place = (tile: ReplayTile): void => {
    flight?.cancel();
    flight = null;
    const spot = at(tile);
    world.bossy.place(spot.x, spot.z);
  };
  return {
    start(plot, stageAt, drone, running, cropAt) {
      if (running) bus.emit("run:start", {});
      setPlot(plot);
      world.crops.preset(stageAt, cropAt);
      place(drone);
    },
    plant: (tile, crop) => bus.emit("tile:plant", { ...at(tile), crop }),
    grow: (tile, stage) => world.crops.grow(tile.x, tile.y, stage),
    harvest: (tile) => bus.emit("tile:harvest", at(tile)),
    set: (stageAt, cropAt) => world.crops.preset(stageAt, cropAt),
    fly(tile, seconds) {
      flight?.cancel();
      const spot = at(tile);
      flight = world.bossy.moveTo(spot.x, spot.z, seconds, ease.inOutSine);
    },
    place,
    dip: () => world.bossy.dip(),
    idle: () => onIdle(),
    ready: (reduced) => onReady(reduced),
  };
}
