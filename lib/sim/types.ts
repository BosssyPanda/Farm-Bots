/**
 * The contract v2 shapes FarmModel consumes: Frame, TileState, CropName, WatchValue and the `run` part
 * of RunResponseV2, mirrored from the backend lane's types-only stub (contract handoff 1,
 * `types/contract.ts`).
 *
 * Provenance: engine 7d4b440 · engineHash 6b123dcf32b97d19 · Corretto 17.0.21.1 · contract handoff 1 · 2026-12-07
 *
 * A type-level conformance test against backend's lib/runner/contract.ts (M1 step 6) follows after the
 * reconciliation merge (chore/m2-reconcile). Until then this file is the play lane's copy.
 */

/** The handoff's provenance line, copied verbatim (handoff README, "Provenance line to copy"). */
export const CONTRACT_PROVENANCE =
  "engine 7d4b440 · engineHash 6b123dcf32b97d19 · Corretto 17.0.21.1 · contract handoff 1 · 2026-12-07";

/** meta.engineHash of every handoff 1 envelope. */
export const HANDOFF_ENGINE_HASH = "6b123dcf32b97d19";

/**
 * Crop names (farmbots.api.Crop), in the order of FarmModel's crop codes (NONE = 0).
 * @unstable Later islands add crops, additively.
 */
export const CROP_NAMES = ["NONE", "WHEAT", "CORN", "PUMPKIN", "CARROT"] as const;
export type CropName = (typeof CROP_NAMES)[number];

/** A tile's state after it changed: a `d` entry (Frame.TileState). */
export interface TileState {
  readonly crop: CropName;
  /** The tick the crop was planted, or -1 when the tile is empty. */
  readonly plantedAt: number;
  /** Soil moisture. @unstable Always 0 at 7d4b440; M1 step 9 adds decay and drone.water(). */
  readonly moisture: number;
}

/**
 * A watched value: int and double as JSON numbers (NaN, Infinity and -Infinity arrive as strings),
 * boolean, String cut to 120 characters, or null for a null String.
 */
export type WatchValue = number | boolean | string | null;

/** A tile key: `"x,y"`, such as `"3,0"`. */
export type TileKey = `${number},${number}`;

/** The actions engine 7d4b440 records (core/Frame.java, Frame.Kind). */
export type KnownFrameAction = "move" | "plant" | "harvest" | "scan" | "end";

/**
 * A frame's action. Wider than the contract's closed list on purpose: M1 step 9 adds `water`, and
 * FarmModel replays any action it does not know as a plain delta (handoff rule 3). The contract's
 * FrameAction is assignable to this type.
 */
export type FrameAction = KnownFrameAction | (string & Record<never, never>);

/** One replay frame (core/Frame.java; core/FrameRecorder.java). */
export interface Frame {
  /** The world tick after the action. Never decreases, but does not step by 1 (handoff rule 2). */
  readonly t: number;
  readonly a: FrameAction;
  /** The drone's column after the action: 0-based, left to right. */
  readonly x: number;
  /** The drone's row after the action: 0-based, top to bottom (NORTH is y - 1). */
  readonly y: number;
  /** Tiles that changed, by `"x,y"`. The end frame repeats every tile changed during the run. */
  readonly d: Readonly<Record<TileKey, TileState>>;
  /**
   * Watched values that changed since the previous stored frame. The end frame holds every watched
   * value in first-watched order. JSON.parse lists integer-like names ("7") first, so a name made only
   * of digits loses that order; Java watch names in the fixtures never are.
   */
  readonly w: Readonly<Record<string, WatchValue>>;
}

/** The exception that ended a run (Envelope.RuntimeError). */
export interface RuntimeError {
  readonly type: string;
  readonly message: string;
  readonly file: string | null;
  readonly line: number | null;
}

/** What ran: the `run` part of RunResponseV2 (Envelope.RunPart). */
export interface RunPart {
  /** The action frames in order, then the end frame. At most 5,000; empty as a last resort. */
  readonly frames: ReadonlyArray<Frame>;
  /** Every frame the run produced, stored or not, the end frame included. */
  readonly frameCount: number;
  /** True exactly when `frames` holds fewer frames than `frameCount`. */
  readonly framesTruncated: boolean;
  /** World ticks the run spent: the authoritative count. */
  readonly ticks: number;
  readonly tickLimit: number;
  readonly stdout: string;
  readonly stdoutTruncated: boolean;
  /** Non-null exactly when status is runtime_error. */
  readonly runtimeError: RuntimeError | null;
  readonly watchNamesDropped: number;
}

/** A plot's size. The envelope carries none: the scenario defines it (handoff rule 1). */
export interface PlotSize {
  readonly width: number;
  readonly height: number;
}

/**
 * The free plot: run mode at engine 7d4b440 uses it for every objectiveId (handoff rule 1,
 * core/Plot.java). From M1 step 5 the objective's scenario sets the plot.
 */
export const FREE_PLOT: PlotSize = Object.freeze({ width: 12, height: 8 });

/** An empty tile at the start of a run (handoff rule 1). */
export const EMPTY_TILE: TileState = Object.freeze({ crop: "NONE", plantedAt: -1, moisture: 0 });
