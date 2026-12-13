/**
 * Plays a run's frames on the block island (brief-world-w6 Update 3, step 4). Each drawn frame it reads the
 * playback store's clock, the same FarmModel the stand-in reads, and brings the world to that frame: Bossy flies
 * to the drone's tile at the clock's pace and dips on a plant or a harvest; tiles are planted, grown and harvested
 * from the model's crop stages. It never seeks the clock. A new clock is a new run: the field (re-laid for its
 * plot) and Bossy go back to its start. Under reduced motion, state changes land without travel or pops.
 */
import { cropStage } from "@/lib/sim/crops";
import { START_INDEX } from "@/lib/sim/farmModel";
import { PLAYBACK_MS_PER_FRAME } from "@/lib/sim/playbackController";
import type { FrameAction, PlotSize, TileState } from "@/lib/sim/types";

/** The clock's getters the driver reads (FarmModel). */
export interface ReplayClock {
  readonly plot: PlotSize;
  readonly frameCount: number;
  readonly index: number;
  readonly tick: number;
  readonly droneX: number;
  readonly droneY: number;
  action(index: number): FrameAction | null;
  tileAt(x: number, y: number): TileState;
}

export interface ReplayTile {
  readonly x: number;
  readonly y: number;
}

/** What the driver asks of the block world, in plot tiles (tile x, y is field column x, row y). */
export interface ReplayWorld {
  /** A new run (`running`: it has frames): the field for its plot at these stages, Bossy on its start tile. */
  start(plot: PlotSize, stageAt: (x: number, y: number) => number, drone: ReplayTile, running: boolean): void;
  plant(tile: ReplayTile): void;
  grow(tile: ReplayTile, stage: number): void;
  harvest(tile: ReplayTile): void;
  /** Every stage at once, without pops (reduced motion, or a jump back). */
  set(stageAt: (x: number, y: number) => number): void;
  fly(tile: ReplayTile, seconds: number): void;
  place(tile: ReplayTile): void;
  dip(): void;
}

export interface ReplayDriver {
  /** Each drawn frame, before the world updates; `now` is the world clock in seconds. */
  sync(clock: ReplayClock, now: number, reduced: boolean): void;
}

/** One frame's travel at speed 1 with no budget (playbackController.ts), until the clock's pace is measured. */
const FIRST_STEP_SECONDS = PLAYBACK_MS_PER_FRAME / 1000;
/** A measured step outside this range is clamped: a stall must not slow Bossy to a crawl. */
const STEP_SECONDS = Object.freeze({ min: 0.06, max: 0.6 });
const DIP_ACTIONS: ReadonlySet<string> = new Set(["plant", "harvest"]);

function stagesOf(clock: ReplayClock): Int8Array {
  const { width, height } = clock.plot;
  const stages = new Int8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) stages[y * width + x] = cropStage(clock.tileAt(x, y), clock.tick);
  }
  return stages;
}

/** Plays the stage changes from `before` to `after` on the world, tile by tile. */
function playTiles(world: ReplayWorld, width: number, before: Int8Array, after: Int8Array): void {
  for (let index = 0; index < after.length; index += 1) {
    const was = before[index];
    const now = after[index];
    if (was === now) continue;
    const tile = { x: index % width, y: Math.floor(index / width) };
    if (now === 0) world.harvest(tile);
    else if (was === 0) {
      world.plant(tile);
      if (now > 1) world.grow(tile, now);
    } else world.grow(tile, now);
  }
}

interface Shown {
  clock: ReplayClock | null;
  index: number;
  stages: Int8Array;
  drone: ReplayTile;
  advancedAt: number;
  stepSeconds: number;
}

function startRun(world: ReplayWorld, shown: Shown, clock: ReplayClock, now: number): void {
  const { width } = clock.plot;
  const stages = stagesOf(clock);
  const drone = { x: clock.droneX, y: clock.droneY };
  world.start(clock.plot, (x, y) => stages[y * width + x], drone, clock.frameCount > 0);
  Object.assign(shown, { clock, index: clock.index, stages, drone, advancedAt: now, stepSeconds: FIRST_STEP_SECONDS });
}

/** Lands on the clock's frame at once: a jump back, or any step under reduced motion. */
function land(world: ReplayWorld, shown: Shown, clock: ReplayClock, now: number): void {
  const { width } = clock.plot;
  const stages = stagesOf(clock);
  const drone = { x: clock.droneX, y: clock.droneY };
  world.set((x, y) => stages[y * width + x]);
  world.place(drone);
  Object.assign(shown, { index: clock.index, stages, drone, advancedAt: now });
}

function advance(world: ReplayWorld, shown: Shown, clock: ReplayClock, now: number): void {
  const frames = clock.index - shown.index;
  // The first step after a start waits for playback to begin, so only later steps measure the pace.
  const measured = shown.index === START_INDEX ? FIRST_STEP_SECONDS : (now - shown.advancedAt) / frames;
  const stepSeconds = Math.min(STEP_SECONDS.max, Math.max(STEP_SECONDS.min, measured));
  const stages = stagesOf(clock);
  playTiles(world, clock.plot.width, shown.stages, stages);
  const drone = { x: clock.droneX, y: clock.droneY };
  if (drone.x !== shown.drone.x || drone.y !== shown.drone.y) world.fly(drone, stepSeconds);
  const action = clock.action(clock.index);
  if (action !== null && DIP_ACTIONS.has(action)) world.dip();
  Object.assign(shown, { index: clock.index, stages, drone, advancedAt: now, stepSeconds });
}

export function createReplayDriver(world: ReplayWorld): ReplayDriver {
  const shown: Shown = { clock: null, index: START_INDEX, stages: new Int8Array(0), drone: { x: 0, y: 0 }, advancedAt: 0, stepSeconds: FIRST_STEP_SECONDS };
  return {
    sync(clock, now, reduced) {
      if (clock !== shown.clock) startRun(world, shown, clock, now);
      else if (clock.index === shown.index) return;
      else if (clock.index < shown.index || reduced) land(world, shown, clock, now);
      else advance(world, shown, clock, now);
    },
  };
}
