/**
 * Plays a run's frames on the block island (brief-world-w6 Update 3, step 4). Each drawn frame it reads the
 * playback store's clock, the same FarmModel the stand-in reads, and brings the world to that frame: Bossy flies
 * to the drone's tile at the clock's pace and dips on a plant or a harvest; tiles are planted, grown and harvested
 * from the model's crop stages. It never seeks the clock. A new clock is a new run: the field (re-laid for its
 * plot) and Bossy go back to its start. Under reduced motion, state changes land without travel or pops.
 * - A method challenge's reply (run.call set: one frame, no drone run) moves nothing: the field, Bossy and the
 *   camera stay as they are, so nothing looks like a failed drone run; Bossy idles (an earlier cheer ends, as a
 *   run start does). Its win still plays (blockyVictory.ts).
 * - Back to ready: when the replay goes from a run to none (the next challenge cleared it), the field and Bossy
 *   go back to the empty start, and the world's ready() lowers Bossy's arms and brings the camera home.
 */
import { cropStage } from "@/lib/sim/crops";
import { START_INDEX } from "@/lib/sim/farmModel";
import { PLAYBACK_MS_PER_FRAME } from "@/lib/sim/playbackController";
import type { CropName, FrameAction, PlotSize, TileState } from "@/lib/sim/types";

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

/** Which crop stands on a tile; NONE where the stage is 0. */
export type CropAt = (x: number, y: number) => CropName;

/** What the driver asks of the block world, in plot tiles (tile x, y is field column x, row y). */
export interface ReplayWorld {
  /** A new run (`running`: it has frames): the field for its plot with these crops at these stages, Bossy on its start tile. */
  start(plot: PlotSize, stageAt: (x: number, y: number) => number, drone: ReplayTile, running: boolean, cropAt: CropAt): void;
  plant(tile: ReplayTile, crop: CropName): void;
  grow(tile: ReplayTile, stage: number): void;
  harvest(tile: ReplayTile): void;
  /** Every stage at once, without pops (reduced motion, or a jump back). */
  set(stageAt: (x: number, y: number) => number, cropAt: CropAt): void;
  fly(tile: ReplayTile, seconds: number): void;
  place(tile: ReplayTile): void;
  dip(): void;
  /** A method challenge's new reply: Bossy idles where he is (an earlier cheer ends); nothing else moves. */
  idle(): void;
  /** Back to ready after a run (the replay is gone): Bossy's arms down, the camera home (a cut under reduced motion). */
  ready(reduced: boolean): void;
}

export interface ReplayDriver {
  /** Each drawn frame, before the world updates; `now` is the world clock in seconds; `call`: a method challenge's reply. */
  sync(clock: ReplayClock, now: number, reduced: boolean, call?: boolean): void;
}

/** One frame's travel at speed 1 with no budget (playbackController.ts), until the clock's pace is measured. */
const FIRST_STEP_SECONDS = PLAYBACK_MS_PER_FRAME / 1000;
/** A measured step outside this range is clamped: a stall must not slow Bossy to a crawl. */
const STEP_SECONDS = Object.freeze({ min: 0.06, max: 0.6 });
const DIP_ACTIONS: ReadonlySet<string> = new Set(["plant", "harvest"]);

/** What stands on the field at 1 frame, row by row: each tile's stage and its crop. */
interface FieldPicture {
  readonly stages: Int8Array;
  readonly crops: ReadonlyArray<CropName>;
}

const EMPTY_PICTURE: FieldPicture = Object.freeze({ stages: new Int8Array(0), crops: [] });

function pictureOf(clock: ReplayClock): FieldPicture {
  const { width, height } = clock.plot;
  const stages = new Int8Array(width * height);
  const crops: CropName[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const tile = clock.tileAt(x, y);
      stages[y * width + x] = cropStage(tile, clock.tick);
      crops.push(tile.crop);
    }
  }
  return { stages, crops };
}

/** Plays the changes from `before` to `after` on the world, tile by tile. */
function playTiles(world: ReplayWorld, width: number, before: FieldPicture, after: FieldPicture): void {
  for (let index = 0; index < after.stages.length; index += 1) {
    const was = before.stages[index];
    const now = after.stages[index];
    // Harvested and planted anew between 2 drawn frames: another crop stands there.
    const swapped = was !== 0 && now !== 0 && before.crops[index] !== after.crops[index];
    if (was === now && !swapped) continue;
    const tile = { x: index % width, y: Math.floor(index / width) };
    if (now === 0) world.harvest(tile);
    else if (was === 0 || swapped) {
      world.plant(tile, after.crops[index]);
      if (now > 1) world.grow(tile, now);
    } else world.grow(tile, now);
  }
}

interface Shown {
  clock: ReplayClock | null;
  index: number;
  field: FieldPicture;
  drone: ReplayTile;
  advancedAt: number;
  stepSeconds: number;
  /** The clock is a method challenge's reply: nothing on the island follows it. */
  call: boolean;
}

function startRun(world: ReplayWorld, shown: Shown, clock: ReplayClock, now: number): void {
  const { width } = clock.plot;
  const field = pictureOf(clock);
  const drone = { x: clock.droneX, y: clock.droneY };
  world.start(clock.plot, (x, y) => field.stages[y * width + x], drone, clock.frameCount > 0, (x, y) => field.crops[y * width + x]);
  Object.assign(shown, { clock, index: clock.index, field, drone, advancedAt: now, stepSeconds: FIRST_STEP_SECONDS, call: false });
}

/** A method challenge's reply: remembered, so it is not started again, but the field and Bossy stay as they are. */
function adoptCall(world: ReplayWorld, shown: Shown, clock: ReplayClock, now: number): void {
  Object.assign(shown, { clock, index: clock.index, advancedAt: now, call: true });
  world.idle();
}

/** A new clock: a method challenge's reply, a run, or no run after one (back to ready). */
function startClock(world: ReplayWorld, shown: Shown, clock: ReplayClock, now: number, reduced: boolean, call: boolean): void {
  if (call) {
    adoptCall(world, shown, clock, now);
    return;
  }
  const hadRun = shown.clock !== null && shown.clock.frameCount > 0;
  startRun(world, shown, clock, now);
  if (hadRun && clock.frameCount === 0) world.ready(reduced);
}

/** Lands on the clock's frame at once: a jump back, or any step under reduced motion. */
function land(world: ReplayWorld, shown: Shown, clock: ReplayClock, now: number): void {
  const { width } = clock.plot;
  const field = pictureOf(clock);
  const drone = { x: clock.droneX, y: clock.droneY };
  world.set((x, y) => field.stages[y * width + x], (x, y) => field.crops[y * width + x]);
  world.place(drone);
  Object.assign(shown, { index: clock.index, field, drone, advancedAt: now });
}

function advance(world: ReplayWorld, shown: Shown, clock: ReplayClock, now: number): void {
  const frames = clock.index - shown.index;
  // The first step after a start waits for playback to begin, so only later steps measure the pace.
  const measured = shown.index === START_INDEX ? FIRST_STEP_SECONDS : (now - shown.advancedAt) / frames;
  const stepSeconds = Math.min(STEP_SECONDS.max, Math.max(STEP_SECONDS.min, measured));
  const field = pictureOf(clock);
  playTiles(world, clock.plot.width, shown.field, field);
  const drone = { x: clock.droneX, y: clock.droneY };
  if (drone.x !== shown.drone.x || drone.y !== shown.drone.y) world.fly(drone, stepSeconds);
  const action = clock.action(clock.index);
  if (action !== null && DIP_ACTIONS.has(action)) world.dip();
  Object.assign(shown, { index: clock.index, field, drone, advancedAt: now, stepSeconds });
}

export function createReplayDriver(world: ReplayWorld): ReplayDriver {
  const shown: Shown = { clock: null, index: START_INDEX, field: EMPTY_PICTURE, drone: { x: 0, y: 0 }, advancedAt: 0, stepSeconds: FIRST_STEP_SECONDS, call: false };
  return {
    sync(clock, now, reduced, call = false) {
      if (clock !== shown.clock) startClock(world, shown, clock, now, reduced, call);
      else if (shown.call || clock.index === shown.index) return;
      else if (clock.index < shown.index || reduced) land(world, shown, clock, now);
      else advance(world, shown, clock, now);
    },
  };
}
