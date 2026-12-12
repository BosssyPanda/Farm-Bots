/**
 * FarmModel replays contract v2 frames on a plot, one frame at a time (contract handoff 1, rules 1-3):
 * it starts from the rule 1 plot start, takes each frame's tick, drone position, tile deltas and watch
 * deltas as given (ticks jump, so it never assumes t + 1), and replays an action it does not know as a
 * plain delta. The end frame is a keyframe and replays like any other frame.
 *
 * Seeking is bounded: a snapshot is kept every SNAPSHOT_INTERVAL frames, and seek() either continues
 * from the current position or restores the nearest snapshot at or below the target, so one seek
 * replays at most SNAPSHOT_INTERVAL - 1 frames (lastSeekReplayed reports the count).
 */
import {
  CROP_NAMES,
  type CropName,
  type Frame,
  type FrameAction,
  type PlotSize,
  type RunPart,
  type TileState,
  type WatchValue,
} from "./types";

/** Frames between snapshots. */
export const SNAPSHOT_INTERVAL = 64;

/** The index of the plot start, before the first frame. Index i is the state after frames 0..i. */
export const START_INDEX = -1;

export type FarmModelErrorCode = "bad-plot" | "off-plot" | "bad-tile-key" | "unknown-crop" | "tick-decreased" | "bad-index";

/** Frames or a request outside the contract. `frameIndex` names the offending frame, when there is one. */
export class FarmModelError extends Error {
  readonly code: FarmModelErrorCode;
  readonly frameIndex: number | null;

  constructor(code: FarmModelErrorCode, message: string, frameIndex: number | null = null) {
    super(frameIndex === null ? message : `frame ${frameIndex}: ${message}`);
    this.name = "FarmModelError";
    this.code = code;
    this.frameIndex = frameIndex;
  }
}

export type WatchEntry = readonly [name: string, value: WatchValue];

/** The replay state at one index, as plain data. Allocates; the frame loop reads the getters instead. */
export interface FarmView {
  readonly index: number;
  readonly tick: number;
  readonly drone: { readonly x: number; readonly y: number };
  /** The action of the frame at `index`; null at START_INDEX. */
  readonly action: FrameAction | null;
  /** Row-major: tile (x, y) is at y * width + x. */
  readonly tiles: ReadonlyArray<TileState>;
  /** Watched values in first-watched order. */
  readonly watches: ReadonlyArray<WatchEntry>;
}

/** What a run gives the replay: frames to play, or a typed reason there are none. */
export type ReplayState =
  | { readonly kind: "no-frames"; readonly reason: "run-null" | "frames-empty" }
  | { readonly kind: "frames"; readonly model: FarmModel };

interface CompiledTile {
  readonly index: number;
  readonly crop: number;
  readonly plantedAt: number;
  readonly moisture: number;
}

interface CompiledFrame {
  readonly t: number;
  readonly x: number;
  readonly y: number;
  readonly tiles: ReadonlyArray<CompiledTile>;
  readonly watches: ReadonlyArray<WatchEntry>;
}

interface Snapshot {
  readonly cursor: number;
  readonly crops: Uint8Array;
  readonly plantedAt: Int32Array;
  readonly moisture: Float32Array;
  readonly tick: number;
  readonly droneX: number;
  readonly droneY: number;
  readonly watches: ReadonlyArray<WatchEntry>;
}

const TILE_KEY = /^(\d+),(\d+)$/;
const NO_CROP_CODE = -1;
const EMPTY_PLANTED_AT = -1;
const CROP_CODES: ReadonlyMap<string, number> = new Map(CROP_NAMES.map((name, code) => [name, code]));

function cropName(code: number): CropName {
  const name: CropName | undefined = CROP_NAMES[code];
  if (name === undefined) throw new FarmModelError("unknown-crop", `no crop has code ${code}`);
  return name;
}

function checkPlot(plot: PlotSize): void {
  const valid = (side: number): boolean => Number.isSafeInteger(side) && side > 0;
  if (!valid(plot.width) || !valid(plot.height)) {
    throw new FarmModelError("bad-plot", `plot ${plot.width}x${plot.height} needs positive integer sides`);
  }
}

function isOnPlot(x: number, y: number, plot: PlotSize): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < plot.width && y < plot.height;
}

function compileTile(key: string, tile: TileState, plot: PlotSize, frameIndex: number): CompiledTile {
  const match = TILE_KEY.exec(key);
  if (match === null) throw new FarmModelError("bad-tile-key", `tile key "${key}" is not "x,y"`, frameIndex);
  const x = Number(match[1]);
  const y = Number(match[2]);
  if (!isOnPlot(x, y, plot)) {
    throw new FarmModelError("off-plot", `tile (${x}, ${y}) is off the ${plot.width}x${plot.height} plot`, frameIndex);
  }
  const crop = CROP_CODES.get(tile.crop);
  if (crop === undefined) throw new FarmModelError("unknown-crop", `crop "${tile.crop}" is not in the contract`, frameIndex);
  return { index: y * plot.width + x, crop, plantedAt: tile.plantedAt, moisture: tile.moisture };
}

function compileFrame(frame: Frame, frameIndex: number, plot: PlotSize, previousTick: number): CompiledFrame {
  if (!isOnPlot(frame.x, frame.y, plot)) {
    throw new FarmModelError("off-plot", `drone (${frame.x}, ${frame.y}) is off the plot`, frameIndex);
  }
  if (!(frame.t >= previousTick)) {
    throw new FarmModelError("tick-decreased", `tick ${frame.t} is below the previous tick ${previousTick}`, frameIndex);
  }
  return {
    t: frame.t,
    x: frame.x,
    y: frame.y,
    tiles: Object.entries(frame.d).map(([key, tile]) => compileTile(key, tile, plot, frameIndex)),
    watches: Object.entries(frame.w),
  };
}

function compileFrames(frames: ReadonlyArray<Frame>, plot: PlotSize): ReadonlyArray<CompiledFrame> {
  const compiled: CompiledFrame[] = [];
  let previousTick = 0;
  frames.forEach((frame, index) => {
    compiled.push(compileFrame(frame, index, plot, previousTick));
    previousTick = frame.t;
  });
  return compiled;
}

export class FarmModel {
  readonly plot: PlotSize;
  readonly frames: ReadonlyArray<Frame>;
  private readonly compiled: ReadonlyArray<CompiledFrame>;
  private readonly crops: Uint8Array;
  private readonly planted: Int32Array;
  private readonly moist: Float32Array;
  private readonly replaced: Int16Array;
  private readonly snapshots: ReadonlyArray<Snapshot>;
  private watchMap = new Map<string, WatchValue>();
  private tickValue = 0;
  private droneXValue = 0;
  private droneYValue = 0;
  /** Frames applied: the state is after frames [0, cursor). */
  private cursor = 0;
  private replayedOnLastSeek = 0;

  constructor(frames: ReadonlyArray<Frame>, plot: PlotSize) {
    checkPlot(plot);
    this.plot = Object.freeze({ width: plot.width, height: plot.height });
    this.frames = frames;
    this.compiled = compileFrames(frames, this.plot);
    const tiles = plot.width * plot.height;
    this.crops = new Uint8Array(tiles);
    this.planted = new Int32Array(tiles).fill(EMPTY_PLANTED_AT);
    this.moist = new Float32Array(tiles);
    this.replaced = new Int16Array(frames.length).fill(NO_CROP_CODE);
    this.snapshots = this.recordPass();
    this.restore(this.snapshots[0]);
  }

  /** Frames this model replays: the stored frames. RunPart.frameCount also counts frames cut by truncation. */
  get frameCount(): number {
    return this.frames.length;
  }

  get index(): number {
    return this.cursor - 1;
  }

  get tick(): number {
    return this.tickValue;
  }

  get droneX(): number {
    return this.droneXValue;
  }

  get droneY(): number {
    return this.droneYValue;
  }

  /** Watched values in first-watched order. */
  get watches(): ReadonlyArray<WatchEntry> {
    return Array.from(this.watchMap.entries());
  }

  /** Frames the last seek() replayed. */
  get lastSeekReplayed(): number {
    return this.replayedOnLastSeek;
  }

  /** Moves to the state after frame `index` (START_INDEX for the plot start). */
  seek(index: number): void {
    this.checkIndex(index, START_INDEX);
    const target = index + 1;
    const base = target - (target % SNAPSHOT_INTERVAL);
    if (this.cursor > target || this.cursor < base) this.restore(this.snapshots[base / SNAPSHOT_INTERVAL]);
    const from = this.cursor;
    for (let cursor = from; cursor < target; cursor += 1) this.apply(this.compiled[cursor]);
    this.cursor = target;
    this.replayedOnLastSeek = target - from;
  }

  /** The action of frame `index`; null at START_INDEX. Unknown actions come back as recorded. */
  action(index: number): FrameAction | null {
    this.checkIndex(index, START_INDEX);
    return index === START_INDEX ? null : this.frames[index].a;
  }

  /** For a frame that changed exactly one tile: the crop that tile held before. Otherwise null. */
  replacedCrop(index: number): CropName | null {
    this.checkIndex(index, 0);
    const code = this.replaced[index];
    return code === NO_CROP_CODE ? null : cropName(code);
  }

  cropAt(x: number, y: number): CropName {
    return cropName(this.crops[this.tileIndex(x, y)]);
  }

  tileAt(x: number, y: number): TileState {
    const index = this.tileIndex(x, y);
    return { crop: cropName(this.crops[index]), plantedAt: this.planted[index], moisture: this.moist[index] };
  }

  view(): FarmView {
    const tiles = Array.from({ length: this.crops.length }, (_, index): TileState => ({
      crop: cropName(this.crops[index]),
      plantedAt: this.planted[index],
      moisture: this.moist[index],
    }));
    return {
      index: this.index,
      tick: this.tickValue,
      drone: { x: this.droneXValue, y: this.droneYValue },
      action: this.action(this.index),
      tiles,
      watches: this.watches,
    };
  }

  /** Replays every frame once: records the snapshots and the crop each single-tile frame replaced. */
  private recordPass(): ReadonlyArray<Snapshot> {
    const snapshots: Snapshot[] = [];
    for (let cursor = 0; cursor <= this.compiled.length; cursor += 1) {
      if (cursor % SNAPSHOT_INTERVAL === 0) snapshots.push(this.snapshot());
      if (cursor === this.compiled.length) break;
      const frame = this.compiled[cursor];
      if (frame.tiles.length === 1) this.replaced[cursor] = this.crops[frame.tiles[0].index];
      this.apply(frame);
    }
    return snapshots;
  }

  private apply(frame: CompiledFrame): void {
    this.tickValue = frame.t;
    this.droneXValue = frame.x;
    this.droneYValue = frame.y;
    for (const tile of frame.tiles) {
      this.crops[tile.index] = tile.crop;
      this.planted[tile.index] = tile.plantedAt;
      this.moist[tile.index] = tile.moisture;
    }
    for (const [name, value] of frame.watches) this.watchMap.set(name, value);
    this.cursor += 1;
  }

  private snapshot(): Snapshot {
    return {
      cursor: this.cursor,
      crops: this.crops.slice(),
      plantedAt: this.planted.slice(),
      moisture: this.moist.slice(),
      tick: this.tickValue,
      droneX: this.droneXValue,
      droneY: this.droneYValue,
      watches: Array.from(this.watchMap.entries()),
    };
  }

  private restore(snapshot: Snapshot): void {
    this.crops.set(snapshot.crops);
    this.planted.set(snapshot.plantedAt);
    this.moist.set(snapshot.moisture);
    this.tickValue = snapshot.tick;
    this.droneXValue = snapshot.droneX;
    this.droneYValue = snapshot.droneY;
    this.watchMap = new Map(snapshot.watches);
    this.cursor = snapshot.cursor;
  }

  private checkIndex(index: number, lowest: number): void {
    if (!Number.isInteger(index) || index < lowest || index >= this.frames.length) {
      throw new FarmModelError("bad-index", `index ${index} is outside [${lowest}, ${this.frames.length - 1}]`);
    }
  }

  private tileIndex(x: number, y: number): number {
    if (!isOnPlot(x, y, this.plot)) throw new FarmModelError("off-plot", `tile (${x}, ${y}) is off the plot`);
    return y * this.plot.width + x;
  }
}

/** Seeks `model` to `index` and returns that state as plain data (for a model kept only for display). */
export function viewAt(model: FarmModel, index: number): FarmView {
  model.seek(index);
  return model.view();
}

/** Opens a run for replay. A null run (nothing ran) and a run without frames are typed states, not errors. */
export function openReplay(run: RunPart | null, plot: PlotSize): ReplayState {
  if (run === null) return { kind: "no-frames", reason: "run-null" };
  if (run.frames.length === 0) return { kind: "no-frames", reason: "frames-empty" };
  return { kind: "frames", model: new FarmModel(run.frames, plot) };
}
