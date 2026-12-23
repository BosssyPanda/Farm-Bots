/**
 * The contract v2 shapes FarmModel consumes: Frame, TileState, CropName, WatchValue and the `run` part
 * of RunResponseV2, mirrored from the backend lane's types-only stub (contract handoff 1,
 * `types/contract.ts`), plus the replay start every RunPart carries from M1 step 6 (StartFrame, from
 * backend's first-pass types) and the shelf and ledger frames of backend's relayed design.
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
export const CROP_NAMES = ["NONE", "WHEAT", "CORN", "PUMPKIN", "CARROT", "SUNFLOWER", "BERRY", "PETAL", "MELON", "CLOVER", "GOURD"] as const;
export type CropName = (typeof CROP_NAMES)[number];

/** A tile's state after it changed: a `d` entry (Frame.TileState). */
export interface TileState {
  readonly crop: CropName;
  /** The tick the crop was planted, or -1 when the tile is empty. Negative for a crop planted before tick 0 (a start frame's ripe crops). */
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

/** A start frame's tile: the same fields as {@link TileState} (the pinned first-pass fixture type predates Sunflower). */
export type StartTileState = TileState;

/** The field before the first action (contract.ts StartFrame): the plot, the drone, the non-empty tiles, the shelf and the ledger. */
export interface StartFrame {
  readonly width: number;
  readonly height: number;
  readonly x: number;
  readonly y: number;
  readonly d: Readonly<Record<TileKey, StartTileState>>;
  readonly shelf: ReadonlyArray<number> | null;
  readonly ledger: ReadonlyArray<number> | null;
}

/** The actions engine 7d4b440 records (core/Frame.java, Frame.Kind). */
export type KnownFrameAction = "move" | "plant" | "harvest" | "scan" | "end";

/**
 * The shelf and ledger actions of backend's design (relayed 2026-12-12 20:50 HKT; it lands with M1 step 6).
 * Replaced by backend's types at integration (chore/m2-reconcile).
 */
export const SHELF_ACTIONS = ["compare", "swap"] as const;
export type ShelfAction = (typeof SHELF_ACTIONS)[number];
export const LEDGER_ACTION = "probe";
export const END_ACTION = "end";

/**
 * A frame's action. Wider than the contract's closed list on purpose: M1 step 9 adds `water`, and
 * FarmModel replays any action it does not know as a plain delta (handoff rule 3). The contract's
 * FrameAction is assignable to this type.
 */
export type FrameAction = KnownFrameAction | ShelfAction | typeof LEDGER_ACTION | (string & Record<never, never>);

/** A drone frame's action: the engine's actions, or a later one replayed as a plain delta. */
export type DroneAction = "move" | "plant" | "harvest" | "scan" | (string & Record<never, never>);

/** What every frame carries (core/Frame.java; core/FrameRecorder.java). */
interface FrameFields {
  /** The world tick after the action. Never decreases, but does not step by 1 (handoff rule 2). */
  readonly t: number;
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

/** A drone action (move, plant, harvest, scan, or a later one). */
export interface DroneFrame extends FrameFields {
  readonly a: DroneAction;
}

/**
 * A shelf operation: compare items i and j (the result is sign(shelf[i] - shelf[j])) or swap them. The
 * drone stays put, `d` is empty and the operation costs 1 tick. Backend's design; replaced by backend's
 * types at integration.
 */
export interface ShelfFrame extends FrameFields {
  readonly a: ShelfAction;
  readonly i: number;
  readonly j: number;
}

/** A ledger read: entry i of the read-only ledger, 1 tick, `d` empty. Backend's design; replaced by backend's types at integration. */
export interface LedgerFrame extends FrameFields {
  readonly a: typeof LEDGER_ACTION;
  readonly i: number;
}

/**
 * The end frame, last in every stream. From M1 step 6 it carries the final shelf order, or null without a
 * shelf (backend's design; replaced by backend's types at integration). Contract handoff 1 end frames
 * predate the key, so a frame read from them arrives without it.
 */
export interface EndFrame extends FrameFields {
  readonly a: typeof END_ACTION;
  readonly shelf: ReadonlyArray<number> | null;
}

/** One replay frame: a union on `a`. */
export type Frame = DroneFrame | ShelfFrame | LedgerFrame | EndFrame;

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
  /**
   * A method challenge's visible call (contract v2 run.call): set when the hidden cases call a Strategy method. Its
   * reply has one frame and no drone run to show. Optional: older fixtures carry none.
   */
  readonly call?: RunCall | null;
}

/**
 * Contract v2 VisibleCall, as far as the stage needs it: which method ran, with which literal arguments (an array
 * argument as its contents before the call), what it returned as a literal (null: void, or it did not return), and
 * the one right return value when the checks name one. `returned` and `expected` are optional only because older
 * fixtures carry none; the engine always writes both.
 */
export interface RunCall {
  readonly method: string;
  readonly args: ReadonlyArray<string>;
  readonly returned?: string | null;
  readonly expected?: string | null;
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

/** A run's start with every tile empty, the drone at (0, 0), no shelf and no ledger, on `plot`. */
export function emptyStart(plot: PlotSize): StartFrame {
  const d = Object.freeze<StartFrame["d"]>({});
  return Object.freeze<StartFrame>({ width: plot.width, height: plot.height, x: 0, y: 0, d, shelf: null, ledger: null });
}

/** A free-plot run's start (M1 step 6): {width: 12, height: 8, x: 0, y: 0, d: {}, shelf: null, ledger: null}. */
export const FREE_PLOT_START: StartFrame = emptyStart(FREE_PLOT);

/** A run with the field before its first action: what a replay opens. [qa]'s ReplayRunPart is assignable to it. */
export type ReplayRun = RunPart & { readonly start: StartFrame };
