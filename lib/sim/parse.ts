/**
 * Narrows untrusted JSON (a fixture file or a server reply) into the contract v2 shapes of
 * lib/sim/types.ts. Throws ReplayParseError naming the first bad field; never repairs input.
 */
import {
  CROP_NAMES,
  END_ACTION,
  LEDGER_ACTION,
  type CropName,
  type Frame,
  type ReplayRun,
  type RunPart,
  type RuntimeError,
  type StartFrame,
  type TileKey,
  type TileState,
  type WatchValue,
} from "./types";

/** Input that does not match contract v2. `path` names the first bad field, such as `run.frames[3].x`. */
export class ReplayParseError extends Error {
  readonly path: string;

  constructor(path: string, problem: string) {
    super(`${path}: ${problem}`);
    this.name = "ReplayParseError";
    this.path = path;
  }
}

/** The parts of a RunResponseV2 envelope that a replay needs. */
export interface ReplayEnvelope {
  readonly status: string;
  readonly engineHash: string;
  /** null when nothing ran on the field (gate_error, compile_error, infra_error, ...). */
  readonly run: RunPart | null;
}

type JsonObject = Readonly<Record<string, unknown>>;

const CONTRACT_VERSION = 2;
const TILE_KEY = /^\d+,\d+$/;
const CROPS: ReadonlySet<string> = new Set<string>(CROP_NAMES);

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function objectAt(value: unknown, path: string): JsonObject {
  if (!isObject(value)) throw new ReplayParseError(path, "expected an object");
  return value;
}

function intAt(value: unknown, path: string, min: number): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min) {
    throw new ReplayParseError(path, `expected an integer of at least ${min}`);
  }
  return value;
}

function numberAt(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new ReplayParseError(path, "expected a number");
  return value;
}

function stringAt(value: unknown, path: string): string {
  if (typeof value !== "string") throw new ReplayParseError(path, "expected a string");
  return value;
}

function booleanAt(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") throw new ReplayParseError(path, "expected a boolean");
  return value;
}

function keyPath(path: string, key: string): string {
  return `${path}[${JSON.stringify(key)}]`;
}

function isCrop(value: unknown): value is CropName {
  return typeof value === "string" && CROPS.has(value);
}

function isTileKey(key: string): key is TileKey {
  return TILE_KEY.test(key);
}

function tileStateAt(value: unknown, path: string): TileState {
  const tile = objectAt(value, path);
  if (!isCrop(tile.crop)) throw new ReplayParseError(`${path}.crop`, `expected one of ${CROP_NAMES.join(", ")}`);
  return {
    crop: tile.crop,
    // Any integer: a crop planted before tick 0 (a start frame's ripe crop) keeps a negative plantedAt.
    plantedAt: intAt(tile.plantedAt, `${path}.plantedAt`, Number.MIN_SAFE_INTEGER),
    moisture: numberAt(tile.moisture, `${path}.moisture`),
  };
}

function tilesAt(value: unknown, path: string): Readonly<Record<TileKey, TileState>> {
  const entries = Object.entries(objectAt(value, path)).map(([key, tile]): [TileKey, TileState] => {
    if (!isTileKey(key)) throw new ReplayParseError(keyPath(path, key), 'expected an "x,y" tile key');
    return [key, tileStateAt(tile, keyPath(path, key))];
  });
  return Object.fromEntries(entries);
}

function watchValueAt(value: unknown, path: string): WatchValue {
  if (value === null || typeof value === "boolean" || typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  throw new ReplayParseError(path, "expected an int, a double, a boolean, a String or null");
}

/** Object.fromEntries defines own properties, so a watch named "__proto__" stays an ordinary name. */
function watchesAt(value: unknown, path: string): Readonly<Record<string, WatchValue>> {
  const entries = Object.entries(objectAt(value, path)).map(([name, watched]): [string, WatchValue] => [
    name,
    watchValueAt(watched, keyPath(path, name)),
  ]);
  return Object.fromEntries(entries);
}

function numberListAt(value: unknown, path: string): ReadonlyArray<number> {
  if (!Array.isArray(value)) throw new ReplayParseError(path, "expected an array of numbers");
  return value.map((item: unknown, index) => numberAt(item, `${path}[${index}]`));
}

function numberListOrNullAt(value: unknown, path: string): ReadonlyArray<number> | null {
  return value === null ? null : numberListAt(value, path);
}

/**
 * One frame. Shelf frames (compare, swap) carry indices i and j, a ledger frame (probe) carries i, and the
 * end frame carries `shelf` (backend's design, relayed 2026-12-12). Contract handoff 1 end frames predate
 * that key; read without it, they have no shelf.
 */
function frameAt(value: unknown, path: string): Frame {
  const frame = objectAt(value, path);
  const action = stringAt(frame.a, `${path}.a`);
  if (action.length === 0) throw new ReplayParseError(`${path}.a`, "expected an action name");
  const t = intAt(frame.t, `${path}.t`, 0);
  const x = intAt(frame.x, `${path}.x`, 0);
  const y = intAt(frame.y, `${path}.y`, 0);
  const d = tilesAt(frame.d, `${path}.d`);
  const w = watchesAt(frame.w, `${path}.w`);
  if (action === "compare" || action === "swap") {
    return { t, a: action, x, y, i: intAt(frame.i, `${path}.i`, 0), j: intAt(frame.j, `${path}.j`, 0), d, w };
  }
  if (action === LEDGER_ACTION) return { t, a: action, x, y, i: intAt(frame.i, `${path}.i`, 0), d, w };
  if (action === END_ACTION) {
    const shelf = Object.hasOwn(frame, "shelf") ? numberListOrNullAt(frame.shelf, `${path}.shelf`) : null;
    return { t, a: action, x, y, d, w, shelf };
  }
  return { t, a: action, x, y, d, w };
}

/** The end frame is last and appears once (contract: "exactly one end frame and it is last"). */
function framesAt(value: unknown, path: string): ReadonlyArray<Frame> {
  if (!Array.isArray(value)) throw new ReplayParseError(path, "expected an array");
  const frames = value.map((frame, index) => frameAt(frame, `${path}[${index}]`));
  const lastIndex = frames.length - 1;
  frames.forEach((frame, index) => {
    if (index < lastIndex && frame.a === END_ACTION) {
      throw new ReplayParseError(`${path}[${index}].a`, "only the last frame may be the end frame");
    }
  });
  if (frames.length > 0 && frames[lastIndex].a !== END_ACTION) {
    throw new ReplayParseError(path, "the last frame must be the end frame");
  }
  return frames;
}

function runtimeErrorAt(value: unknown, path: string): RuntimeError | null {
  if (value === null) return null;
  const error = objectAt(value, path);
  return {
    type: stringAt(error.type, `${path}.type`),
    message: stringAt(error.message, `${path}.message`),
    file: error.file === null ? null : stringAt(error.file, `${path}.file`),
    line: error.line === null ? null : intAt(error.line, `${path}.line`, 1),
  };
}

/** Narrows the `run` part of an envelope. */
export function parseRunPart(value: unknown, path = "run"): RunPart {
  const run = objectAt(value, path);
  const frames = framesAt(run.frames, `${path}.frames`);
  const frameCount = intAt(run.frameCount, `${path}.frameCount`, frames.length);
  const framesTruncated = booleanAt(run.framesTruncated, `${path}.framesTruncated`);
  if (framesTruncated !== frames.length < frameCount) {
    throw new ReplayParseError(`${path}.framesTruncated`, "must be true exactly when frames is shorter than frameCount");
  }
  return {
    frames,
    frameCount,
    framesTruncated,
    ticks: intAt(run.ticks, `${path}.ticks`, 0),
    tickLimit: intAt(run.tickLimit, `${path}.tickLimit`, 0),
    stdout: stringAt(run.stdout, `${path}.stdout`),
    stdoutTruncated: booleanAt(run.stdoutTruncated, `${path}.stdoutTruncated`),
    runtimeError: runtimeErrorAt(run.runtimeError, `${path}.runtimeError`),
    watchNamesDropped: intAt(run.watchNamesDropped, `${path}.watchNamesDropped`, 0),
  };
}

/** Narrows a run's start frame (M1 step 6): the plot, the drone, the non-empty tiles, the shelf and the ledger. */
export function parseStartFrame(value: unknown, path = "run.start"): StartFrame {
  const start = objectAt(value, path);
  return {
    width: intAt(start.width, `${path}.width`, 1),
    height: intAt(start.height, `${path}.height`, 1),
    x: intAt(start.x, `${path}.x`, 0),
    y: intAt(start.y, `${path}.y`, 0),
    d: tilesAt(start.d, `${path}.d`),
    shelf: numberListOrNullAt(start.shelf, `${path}.shelf`),
    ledger: numberListOrNullAt(start.ledger, `${path}.ledger`),
  };
}

/** Narrows the `run` part of an envelope that carries its start frame. */
export function parseReplayRun(value: unknown, path = "run"): ReplayRun {
  const run = objectAt(value, path);
  return { ...parseRunPart(run, path), start: parseStartFrame(run.start, `${path}.start`) };
}

/** Narrows a whole envelope (RunResponseV2) to what a replay needs. */
export function parseReplayEnvelope(value: unknown): ReplayEnvelope {
  const envelope = objectAt(value, "envelope");
  if (envelope.v !== CONTRACT_VERSION) throw new ReplayParseError("envelope.v", "expected contract version 2");
  const status = stringAt(envelope.status, "envelope.status");
  if (status.length === 0) throw new ReplayParseError("envelope.status", "expected a status");
  const meta = objectAt(envelope.meta, "envelope.meta");
  return {
    status,
    engineHash: stringAt(meta.engineHash, "envelope.meta.engineHash"),
    run: envelope.run === null ? null : parseRunPart(envelope.run),
  };
}
