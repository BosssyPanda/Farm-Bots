/**
 * FarmModel replays contract v2 frames from a run's start frame, one frame at a time (contract handoff 1,
 * rules 1-3; M1 step 6): it opens on the start (plot size, non-empty tiles, the drone, the shelf and the
 * ledger), takes each frame's tick, drone position, tile deltas and watch deltas as given (ticks jump, so
 * it never assumes t + 1), and replays an action it does not know as a plain delta. A free-plot run is just
 * another start, so free-plot and objective runs share one code path. The end frame is a keyframe for the
 * tiles, the watches and the shelf.
 *
 * Shelf and ledger (backend's design, relayed 2026-12-12): a swap exchanges two shelf items, a compare's
 * result is sign(shelf[i] - shelf[j]) on the tracked shelf, a probe reads the read-only ledger. When frames
 * were not truncated, a tracked shelf that differs from the end frame's is a malformed stream.
 *
 * Seeking is bounded: a snapshot is kept every SNAPSHOT_INTERVAL frames, and seek() either continues
 * from the current position or restores the nearest snapshot at or below the target, so one seek
 * replays at most SNAPSHOT_INTERVAL - 1 frames (lastSeekReplayed reports the count).
 */
import {
  FarmModelError,
  compileFrames,
  compileStart,
  cropName,
  isOnPlot,
  type CompiledFrame,
  type CompiledOp,
  type CompiledStart,
  type CompiledTile,
  type WatchEntry,
} from "./farmFrames";
import type { CropName, Frame, FrameAction, PlotSize, ReplayRun, RunPart, StartFrame, TileState, WatchValue } from "./types";

export { FarmModelError, type FarmModelErrorCode, type WatchEntry } from "./farmFrames";

/** Frames between snapshots. */
export const SNAPSHOT_INTERVAL = 64;

/** The index of the start, before the first frame. Index i is the state after frames 0..i. */
export const START_INDEX = -1;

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
  /** The shelf's order, left to right, or null when the plot has no shelf. */
  readonly shelf: ReadonlyArray<number> | null;
}

/** What a run gives the replay: frames to play, or a typed reason there are none. */
export type ReplayState =
  | { readonly kind: "no-frames"; readonly reason: "run-null" | "frames-empty" }
  | { readonly kind: "frames"; readonly model: FarmModel };

export interface FarmModelOptions {
  /**
   * RunPart.framesTruncated: frames were cut at the 5,000-frame or 2,000,000-byte cap, so the end frame's
   * shelf is the final state and is not checked against the tracked one.
   */
  readonly framesTruncated?: boolean;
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
  readonly shelf: Float64Array | null;
}

const NO_CROP_CODE = -1;
const EMPTY_PLANTED_AT = -1;
const shelfText = (shelf: ArrayLike<number> | null): string => (shelf === null ? "none" : `[${Array.from(shelf).join(", ")}]`);

function sameShelf(tracked: Float64Array | null, end: ReadonlyArray<number> | null): boolean {
  if (tracked === null || end === null) return tracked === end;
  return tracked.length === end.length && end.every((item, index) => tracked[index] === item);
}

export class FarmModel {
  readonly plot: PlotSize;
  readonly frames: ReadonlyArray<Frame>;
  /** The start's ledger, read-only for the whole run; null when the plot has none. */
  readonly ledger: ReadonlyArray<number> | null;
  private readonly compiled: ReadonlyArray<CompiledFrame>;
  private readonly crops: Uint8Array;
  private readonly planted: Int32Array;
  private readonly moist: Float32Array;
  private readonly replaced: Int16Array;
  /** Each compare frame's result, sign(shelf[i] - shelf[j]) on the tracked shelf; 0 for other frames. */
  private readonly compares: Int8Array;
  private readonly shelfItems: Float64Array | null;
  private readonly snapshots: ReadonlyArray<Snapshot>;
  private watchMap = new Map<string, WatchValue>();
  private tickValue = 0;
  private droneXValue = 0;
  private droneYValue = 0;
  /** Frames applied: the state is after frames [0, cursor). */
  private cursor = 0;
  private replayedOnLastSeek = 0;

  constructor(frames: ReadonlyArray<Frame>, start: StartFrame, options: FarmModelOptions = {}) {
    const opened = compileStart(start);
    this.plot = Object.freeze({ width: opened.plot.width, height: opened.plot.height });
    this.frames = frames;
    this.ledger = opened.ledger;
    this.compiled = compileFrames(frames, opened);
    const tiles = this.plot.width * this.plot.height;
    this.crops = new Uint8Array(tiles);
    this.planted = new Int32Array(tiles).fill(EMPTY_PLANTED_AT);
    this.moist = new Float32Array(tiles);
    this.replaced = new Int16Array(frames.length).fill(NO_CROP_CODE);
    this.compares = new Int8Array(frames.length);
    this.shelfItems = opened.shelf === null ? null : Float64Array.from(opened.shelf);
    this.seed(opened);
    this.snapshots = this.recordPass(options.framesTruncated === true);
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

  /** The shelf's order at the current index, left to right; null when the plot has no shelf. */
  get shelf(): ReadonlyArray<number> | null {
    return this.shelfItems === null ? null : Array.from(this.shelfItems);
  }

  /** Frames the last seek() replayed. */
  get lastSeekReplayed(): number {
    return this.replayedOnLastSeek;
  }

  /** Moves to the state after frame `index` (START_INDEX for the start). */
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

  /** A compare frame's result on the shelf as it was then: sign(shelf[i] - shelf[j]). */
  compareResult(index: number): -1 | 0 | 1 {
    this.opAt(index, "compare");
    const result = this.compares[index];
    if (result === 0) return 0;
    return result < 0 ? -1 : 1;
  }

  /** A probe frame's value: entry i of the ledger. */
  probeValue(index: number): number {
    const op = this.opAt(index, "probe");
    if (op.kind !== "probe") throw new FarmModelError("bad-index", `frame ${index} is not a probe`);
    return op.value;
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
      shelf: this.shelf,
    };
  }

  /** Puts the start's tiles and drone on the empty plot; the shelf was copied from the start already. */
  private seed(opened: CompiledStart): void {
    this.applyTiles(opened.tiles);
    this.droneXValue = opened.droneX;
    this.droneYValue = opened.droneY;
  }

  /**
   * Replays every frame once: records the snapshots, the crop each single-tile frame replaced and each
   * compare's result, and checks the end frame's shelf when no frames were cut.
   */
  private recordPass(framesTruncated: boolean): ReadonlyArray<Snapshot> {
    const snapshots: Snapshot[] = [];
    for (let cursor = 0; cursor <= this.compiled.length; cursor += 1) {
      if (cursor % SNAPSHOT_INTERVAL === 0) snapshots.push(this.snapshot());
      if (cursor === this.compiled.length) break;
      const frame = this.compiled[cursor];
      if (frame.tiles.length === 1) this.replaced[cursor] = this.crops[frame.tiles[0].index];
      this.record(frame.op, cursor, framesTruncated);
      this.apply(frame);
    }
    return snapshots;
  }

  private record(op: CompiledOp, cursor: number, framesTruncated: boolean): void {
    const shelf = this.shelfItems;
    if (op.kind === "compare" && shelf !== null) this.compares[cursor] = Math.sign(shelf[op.i] - shelf[op.j]);
    if (op.kind === "end" && !framesTruncated && !sameShelf(shelf, op.shelf)) {
      throw new FarmModelError(
        "shelf-mismatch",
        `the replayed shelf ${shelfText(shelf)} differs from the end frame's ${shelfText(op.shelf)}`,
        cursor,
      );
    }
  }

  private apply(frame: CompiledFrame): void {
    this.tickValue = frame.t;
    this.droneXValue = frame.x;
    this.droneYValue = frame.y;
    this.applyTiles(frame.tiles);
    for (const [name, value] of frame.watches) this.watchMap.set(name, value);
    this.applyOp(frame.op);
    this.cursor += 1;
  }

  private applyTiles(tiles: ReadonlyArray<CompiledTile>): void {
    for (const tile of tiles) {
      this.crops[tile.index] = tile.crop;
      this.planted[tile.index] = tile.plantedAt;
      this.moist[tile.index] = tile.moisture;
    }
  }

  private applyOp(op: CompiledOp): void {
    const shelf = this.shelfItems;
    if (shelf === null) return;
    if (op.kind === "swap") {
      const held = shelf[op.i];
      shelf[op.i] = shelf[op.j];
      shelf[op.j] = held;
    }
    if (op.kind === "end" && op.shelf !== null) shelf.set(op.shelf);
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
      shelf: this.shelfItems === null ? null : this.shelfItems.slice(),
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
    if (this.shelfItems !== null && snapshot.shelf !== null) this.shelfItems.set(snapshot.shelf);
    this.cursor = snapshot.cursor;
  }

  private opAt(index: number, kind: "compare" | "probe"): CompiledOp {
    this.checkIndex(index, 0);
    const op = this.compiled[index].op;
    if (op.kind !== kind) throw new FarmModelError("bad-index", `frame ${index} is a ${this.frames[index].a}, not a ${kind}`);
    return op;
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

/** A run's replay from its own start frame. */
export function farmModelOf(run: ReplayRun): FarmModel {
  return new FarmModel(run.frames, run.start, { framesTruncated: run.framesTruncated });
}

/** Opens a run for replay. A null run (nothing ran) and a run without frames are typed states, not errors. */
export function openReplay(run: RunPart | null, start: StartFrame): ReplayState {
  if (run === null) return { kind: "no-frames", reason: "run-null" };
  if (run.frames.length === 0) return { kind: "no-frames", reason: "frames-empty" };
  return { kind: "frames", model: new FarmModel(run.frames, start, { framesTruncated: run.framesTruncated }) };
}
