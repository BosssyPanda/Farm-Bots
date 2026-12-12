/**
 * The two replays an island scene draws (brief step 5): a run's clock and display models, or, with no
 * run, an empty plot. Half a run, or a run on another plot, is a caller bug: it throws instead of
 * drawing something misleading.
 */
import { ISLAND_FIELD } from "@/components/world/islands/base/layout";
import { FarmModel } from "@/lib/sim/farmModel";
import type { PlotSize } from "@/lib/sim/types";

export interface IslandReplay {
  /** The replay the playback store moves; the 3D layers read it each drawn frame. */
  readonly clock: FarmModel;
  /** The same run's second replay, for DOM readouts that follow the page's frame. */
  readonly display: FarmModel;
}

/** A run's replays, or null when the scene has no run (it then draws an empty plot). */
export function pickIslandReplay(clock: FarmModel | undefined, display: FarmModel | undefined): IslandReplay | null {
  if (clock === undefined && display === undefined) return null;
  if (clock === undefined || display === undefined) {
    throw new Error("an island scene needs both replays of a run (clock and display), or neither");
  }
  const socket = ISLAND_FIELD.plot;
  for (const { plot } of [clock, display]) {
    if (plot.width !== socket.width || plot.height !== socket.height) {
      throw new RangeError(`the run's ${plot.width} x ${plot.height} plot does not match the island's ${socket.width} x ${socket.height} field socket`);
    }
  }
  return { clock, display };
}

/** Two separate, frame-less models of an untouched plot. */
export function emptyIslandReplay(plot: PlotSize): IslandReplay {
  return { clock: new FarmModel([], plot), display: new FarmModel([], plot) };
}
