/**
 * Checks a run's start and frames against the contract and compiles them into the compact form FarmModel
 * replays: tile keys and positions on the plot, known crops, ticks that never decrease, and shelf and ledger
 * operations whose indices exist. Backend records no frame for a refused shelf or ledger call, so an index
 * off the shelf or the ledger means the stream is malformed (backend's design, relayed 2026-12-12).
 */
import {
  CROP_NAMES,
  END_ACTION,
  LEDGER_ACTION,
  SHELF_ACTIONS,
  type CropName,
  type Frame,
  type PlotSize,
  type ShelfAction,
  type StartFrame,
  type TileState,
  type WatchValue,
} from "./types";

export type FarmModelErrorCode =
  | "bad-plot"
  | "off-plot"
  | "bad-tile-key"
  | "unknown-crop"
  | "tick-decreased"
  | "bad-index"
  | "bad-start"
  | "bad-op"
  | "off-shelf"
  | "off-ledger"
  | "shelf-mismatch";

/** A start, frames or a request outside the contract. `frameIndex` names the offending frame, when there is one. */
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

export interface CompiledTile {
  readonly index: number;
  readonly crop: number;
  readonly plantedAt: number;
  readonly moisture: number;
}

/** What a frame does beyond its tiles and watches. A probe's value is fixed: the ledger is read-only. */
export type CompiledOp =
  | { readonly kind: "none" }
  | { readonly kind: ShelfAction; readonly i: number; readonly j: number }
  | { readonly kind: typeof LEDGER_ACTION; readonly i: number; readonly value: number }
  | { readonly kind: typeof END_ACTION; readonly shelf: ReadonlyArray<number> | null };

export interface CompiledFrame {
  readonly t: number;
  readonly x: number;
  readonly y: number;
  readonly tiles: ReadonlyArray<CompiledTile>;
  readonly watches: ReadonlyArray<WatchEntry>;
  readonly op: CompiledOp;
}

export interface CompiledStart {
  readonly plot: PlotSize;
  readonly droneX: number;
  readonly droneY: number;
  readonly tiles: ReadonlyArray<CompiledTile>;
  readonly shelf: ReadonlyArray<number> | null;
  readonly ledger: ReadonlyArray<number> | null;
}

const TILE_KEY = /^(\d+),(\d+)$/;
const NO_OP: CompiledOp = Object.freeze({ kind: "none" });
const CROP_CODES: ReadonlyMap<string, number> = new Map(CROP_NAMES.map((name, code) => [name, code]));
const SHELF_ACTION_SET: ReadonlySet<string> = new Set<string>(SHELF_ACTIONS);

export function cropName(code: number): CropName {
  const name: CropName | undefined = CROP_NAMES[code];
  if (name === undefined) throw new FarmModelError("unknown-crop", `no crop has code ${code}`);
  return name;
}

export function isOnPlot(x: number, y: number, plot: PlotSize): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < plot.width && y < plot.height;
}

function isShelfAction(action: string): action is ShelfAction {
  return SHELF_ACTION_SET.has(action);
}

function isNumberList(value: unknown): value is ReadonlyArray<number> {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === "number" && Number.isFinite(item));
}

/** Where a problem sits, for messages: the start, or a frame (whose index the error carries). */
const at = (frameIndex: number | null): string => (frameIndex === null ? "the start's " : "");

function compileTile(key: string, tile: TileState, plot: PlotSize, frameIndex: number | null): CompiledTile {
  const match = TILE_KEY.exec(key);
  if (match === null) throw new FarmModelError("bad-tile-key", `${at(frameIndex)}tile key "${key}" is not "x,y"`, frameIndex);
  const x = Number(match[1]);
  const y = Number(match[2]);
  if (!isOnPlot(x, y, plot)) {
    throw new FarmModelError("off-plot", `${at(frameIndex)}tile (${x}, ${y}) is off the ${plot.width}x${plot.height} plot`, frameIndex);
  }
  const crop = CROP_CODES.get(tile.crop);
  if (crop === undefined) throw new FarmModelError("unknown-crop", `crop "${tile.crop}" is not in the contract`, frameIndex);
  return { index: y * plot.width + x, crop, plantedAt: tile.plantedAt, moisture: tile.moisture };
}

function numberListOrNull(value: unknown, what: string): ReadonlyArray<number> | null {
  if (value === null) return null;
  if (!isNumberList(value)) throw new FarmModelError("bad-start", `the start's ${what} must be null or a list of finite numbers`);
  return Object.freeze([...value]);
}

/** The field before the first action: the plot size, the drone, the non-empty tiles, the shelf and the ledger. */
export function compileStart(start: StartFrame): CompiledStart {
  const plot: PlotSize = { width: start.width, height: start.height };
  const valid = (side: number): boolean => Number.isSafeInteger(side) && side > 0;
  if (!valid(plot.width) || !valid(plot.height)) {
    throw new FarmModelError("bad-plot", `plot ${plot.width}x${plot.height} needs positive integer sides`);
  }
  if (!isOnPlot(start.x, start.y, plot)) {
    throw new FarmModelError("off-plot", `the start's drone (${start.x}, ${start.y}) is off the ${plot.width}x${plot.height} plot`);
  }
  return {
    plot,
    droneX: start.x,
    droneY: start.y,
    tiles: Object.entries(start.d).map(([key, tile]) => compileTile(key, tile, plot, null)),
    shelf: numberListOrNull(start.shelf, "shelf"),
    ledger: numberListOrNull(start.ledger, "ledger"),
  };
}

function opIndex(raw: unknown, name: string, frameIndex: number): number {
  if (typeof raw !== "number" || !Number.isSafeInteger(raw) || raw < 0) {
    throw new FarmModelError("bad-op", `${name} must be an index (an integer of at least 0)`, frameIndex);
  }
  return raw;
}

/** The shelf or ledger, once `index` is known to be on it. */
function listWith(list: ReadonlyArray<number> | null, index: number, what: "shelf" | "ledger", frameIndex: number): ReadonlyArray<number> {
  if (list === null) throw new FarmModelError(`off-${what}`, `the plot has no ${what}, so index ${index} does not exist`, frameIndex);
  if (index >= list.length) throw new FarmModelError(`off-${what}`, `index ${index} is off the ${list.length}-item ${what}`, frameIndex);
  return list;
}

/** The end frame's shelf. Contract handoff 1 end frames predate the key: no key means no shelf. */
function endShelf(frame: Frame, start: CompiledStart, frameIndex: number): ReadonlyArray<number> | null {
  const raw: unknown = "shelf" in frame ? frame.shelf : null;
  if (raw !== null && !isNumberList(raw)) throw new FarmModelError("bad-op", "the end frame's shelf must be null or a list of numbers", frameIndex);
  const shelf = raw === null ? null : Object.freeze([...raw]);
  if (shelf === null && start.shelf !== null) throw new FarmModelError("shelf-mismatch", "the plot has a shelf but the end frame has none", frameIndex);
  if (shelf !== null && start.shelf === null) throw new FarmModelError("shelf-mismatch", "the end frame has a shelf but the plot has none", frameIndex);
  if (shelf !== null && start.shelf !== null && shelf.length !== start.shelf.length) {
    throw new FarmModelError("shelf-mismatch", `the end frame's shelf has ${shelf.length} items, the start's ${start.shelf.length}`, frameIndex);
  }
  return shelf;
}

function compileOp(frame: Frame, frameIndex: number, start: CompiledStart): CompiledOp {
  if (isShelfAction(frame.a)) {
    const i = opIndex("i" in frame ? frame.i : undefined, "i", frameIndex);
    const j = opIndex("j" in frame ? frame.j : undefined, "j", frameIndex);
    listWith(start.shelf, i, "shelf", frameIndex);
    listWith(start.shelf, j, "shelf", frameIndex);
    return { kind: frame.a, i, j };
  }
  if (frame.a === LEDGER_ACTION) {
    const i = opIndex("i" in frame ? frame.i : undefined, "i", frameIndex);
    return { kind: LEDGER_ACTION, i, value: listWith(start.ledger, i, "ledger", frameIndex)[i] };
  }
  if (frame.a === END_ACTION) return { kind: END_ACTION, shelf: endShelf(frame, start, frameIndex) };
  return NO_OP;
}

function compileFrame(frame: Frame, frameIndex: number, start: CompiledStart, previousTick: number): CompiledFrame {
  if (!isOnPlot(frame.x, frame.y, start.plot)) {
    throw new FarmModelError("off-plot", `drone (${frame.x}, ${frame.y}) is off the plot`, frameIndex);
  }
  if (!(frame.t >= previousTick)) {
    throw new FarmModelError("tick-decreased", `tick ${frame.t} is below the previous tick ${previousTick}`, frameIndex);
  }
  return {
    t: frame.t,
    x: frame.x,
    y: frame.y,
    tiles: Object.entries(frame.d).map(([key, tile]) => compileTile(key, tile, start.plot, frameIndex)),
    watches: Object.entries(frame.w),
    op: compileOp(frame, frameIndex, start),
  };
}

/** Every frame, checked in order. Ticks start at 0, the start's tick. */
export function compileFrames(frames: ReadonlyArray<Frame>, start: CompiledStart): ReadonlyArray<CompiledFrame> {
  const compiled: CompiledFrame[] = [];
  let previousTick = 0;
  frames.forEach((frame, index) => {
    compiled.push(compileFrame(frame, index, start, previousTick));
    previousTick = frame.t;
  });
  return compiled;
}
