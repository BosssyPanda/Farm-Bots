/**
 * The two replays an island scene draws (brief step 5): a run's clock and display models, or, with no run,
 * an empty plot. The field takes its size from the run's start frame (brief-world-w4 step 3): tile (0, 0)
 * stays at the socket's north-west corner by Bossy's pad, and the plot runs east and south from there. Half
 * a run, two replays of different plots, or a plot the 12 x 8 socket cannot hold is a caller bug: it throws
 * instead of drawing something misleading.
 */
import { ISLAND_FIELD } from "@/components/world/islands/base/layout";
import type { FieldPlacement } from "@/components/world/cursor/pick";
import { FarmModel } from "@/lib/sim/farmModel";
import { emptyStart, type PlotSize } from "@/lib/sim/types";

export interface IslandReplay {
  /** The replay the playback store moves; the 3D layers read it each drawn frame. */
  readonly clock: FarmModel;
  /** The same run's second replay, for DOM readouts that follow the page's frame. */
  readonly display: FarmModel;
  /** Where the run's plot sits on the island. */
  readonly field: FieldPlacement;
}

/** The run's plot on the island's field socket, from tile (0, 0) at the socket's north-west corner. */
export function islandFieldFor(plot: PlotSize): FieldPlacement {
  const socket = ISLAND_FIELD.plot;
  if (plot.width > socket.width || plot.height > socket.height) {
    throw new RangeError(`the run's ${plot.width} x ${plot.height} plot does not fit the island's ${socket.width} x ${socket.height} field socket`);
  }
  if (plot.width === socket.width && plot.height === socket.height) return ISLAND_FIELD;
  return Object.freeze({ originX: ISLAND_FIELD.originX, originZ: ISLAND_FIELD.originZ, plot: Object.freeze({ width: plot.width, height: plot.height }) });
}

/** Both replays of one run on the island's field socket. */
export function islandReplayOf(clock: FarmModel, display: FarmModel): IslandReplay {
  if (clock.plot.width !== display.plot.width || clock.plot.height !== display.plot.height) {
    throw new RangeError(`the clock's ${clock.plot.width} x ${clock.plot.height} plot differs from the display's ${display.plot.width} x ${display.plot.height}`);
  }
  // A lesson step larger than the socket (Observatory 6 x 10 and 16 x 1) is drawn by the lesson strip, which stands tiles of any size
  // up to 16 x 12; the stand-in islands' pick layer takes the plot as given, from the same corner.
  const { plot } = clock;
  const fits = plot.width <= ISLAND_FIELD.plot.width && plot.height <= ISLAND_FIELD.plot.height;
  const field = fits ? islandFieldFor(plot) : Object.freeze({ originX: ISLAND_FIELD.originX, originZ: ISLAND_FIELD.originZ, plot: Object.freeze({ width: plot.width, height: plot.height }) });
  return { clock, display, field };
}

/** A run's replays, or null when the scene has no run (it then draws an empty plot). */
export function pickIslandReplay(clock: FarmModel | undefined, display: FarmModel | undefined): IslandReplay | null {
  if (clock === undefined && display === undefined) return null;
  if (clock === undefined || display === undefined) {
    throw new Error("an island scene needs both replays of a run (clock and display), or neither");
  }
  return islandReplayOf(clock, display);
}

/** Two separate, frame-less models of an untouched plot. */
export function emptyIslandReplay(plot: PlotSize): IslandReplay {
  const start = emptyStart(plot);
  return { clock: new FarmModel([], start), display: new FarmModel([], start), field: islandFieldFor(plot) };
}
