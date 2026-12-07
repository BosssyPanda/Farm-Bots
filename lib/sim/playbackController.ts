/**
 * PlaybackController: the replay clock, in plain TypeScript. It moves a Seekable (a FarmModel) through
 * its frames by elapsed time, so playback runs at the same pace at 30, 60 or 144 Hz. Frames are the
 * unit, never ticks: a frame whose tick jumps 399 still takes one frame's time (contract rule 2).
 */
import { START_INDEX } from "./farmModel";

/** One frame per 150 ms at 1x: the v1 rate (app/page.tsx line 47, `PLAYBACK_MS = 150`). */
export const PLAYBACK_MS_PER_FRAME = 150;

export const PLAYBACK_SPEEDS = [0.5, 1, 2, 4, 8] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];
export const DEFAULT_PLAYBACK_SPEED: PlaybackSpeed = 1;

/** The most wall time one advance() counts: a tab that was hidden for minutes resumes, it does not jump. */
export const MAX_FRAME_DT_MS = 250;

/** Absorbs floating-point drift, so 90 steps of 1000/30 ms count as exactly 3,000 ms. */
const CARRY_EPSILON_MS = 1e-6;

export type StepDirection = 1 | -1;

/** Why the state changed: a control the player used, or the clock moving on. */
export type PlaybackCause = "user" | "clock";

/** What the controller moves. FarmModel implements it. */
export interface Seekable {
  readonly frameCount: number;
  /** The current frame index; START_INDEX before the first frame. */
  readonly index: number;
  seek(index: number): void;
}

/**
 * The port for backend's playback budget (AGENTS.md M1 step 10: "playback ≤ 20 s with skip"). Given the
 * stored frame count, it returns the milliseconds per frame at 1x. Not wired yet, so there is no stand-in:
 * without a budget every frame takes PLAYBACK_MS_PER_FRAME / speed.
 */
export type PlaybackBudget = (frameCount: number) => number;

export interface PlaybackSnapshot {
  readonly frameIndex: number;
  readonly frameCount: number;
  readonly playing: boolean;
  readonly speed: PlaybackSpeed;
  readonly cause: PlaybackCause;
}

export type PlaybackListener = (snapshot: PlaybackSnapshot) => void;

export interface PlaybackControllerOptions {
  readonly budget?: PlaybackBudget;
  readonly speed?: PlaybackSpeed;
}

function checkSpeed(speed: number): PlaybackSpeed {
  const match = PLAYBACK_SPEEDS.find((allowed) => allowed === speed);
  if (match === undefined) throw new RangeError(`speed ${speed} is not one of ${PLAYBACK_SPEEDS.join(", ")}`);
  return match;
}

export class PlaybackController {
  private readonly target: Seekable;
  private readonly budget: PlaybackBudget | null;
  private readonly listeners = new Set<PlaybackListener>();
  private playingValue = false;
  private speedValue: PlaybackSpeed;
  /** Playback time at 1x not yet spent on a frame. */
  private carryMs = 0;

  constructor(target: Seekable, options: PlaybackControllerOptions = {}) {
    this.target = target;
    this.budget = options.budget ?? null;
    this.speedValue = checkSpeed(options.speed ?? DEFAULT_PLAYBACK_SPEED);
  }

  get frameIndex(): number {
    return this.target.index;
  }

  get frameCount(): number {
    return this.target.frameCount;
  }

  get playing(): boolean {
    return this.playingValue;
  }

  get speed(): PlaybackSpeed {
    return this.speedValue;
  }

  snapshot(cause: PlaybackCause = "user"): PlaybackSnapshot {
    return {
      frameIndex: this.frameIndex,
      frameCount: this.frameCount,
      playing: this.playingValue,
      speed: this.speedValue,
      cause,
    };
  }

  subscribe(listener: PlaybackListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Plays from the current frame; from the plot start when at the end. Does nothing without frames. */
  play(): void {
    if (this.playingValue || this.frameCount === 0) return;
    if (this.frameIndex >= this.lastIndex) this.target.seek(START_INDEX);
    this.playingValue = true;
    this.carryMs = 0;
    this.notify("user");
  }

  pause(): void {
    if (!this.playingValue) return;
    this.playingValue = false;
    this.carryMs = 0;
    this.notify("user");
  }

  /** Jumps to `index` and keeps playing if it was. */
  seek(index: number): void {
    if (!Number.isInteger(index) || index < START_INDEX || index > this.lastIndex) {
      throw new RangeError(`frame index ${index} is outside [${START_INDEX}, ${this.lastIndex}]`);
    }
    this.target.seek(index);
    this.carryMs = 0;
    this.notify("user");
  }

  /** Pauses and moves one frame; stays put at either end. */
  step(direction: StepDirection): void {
    if (direction !== 1 && direction !== -1) throw new RangeError(`step direction ${String(direction)} is not 1 or -1`);
    const next = Math.min(Math.max(this.frameIndex + direction, START_INDEX), this.lastIndex);
    if (next === this.frameIndex && !this.playingValue) return;
    this.playingValue = false;
    this.carryMs = 0;
    if (next !== this.frameIndex) this.target.seek(next);
    this.notify("user");
  }

  /** Pauses on the last frame. */
  skipToEnd(): void {
    if (this.frameIndex === this.lastIndex && !this.playingValue) return;
    this.playingValue = false;
    this.carryMs = 0;
    this.target.seek(this.lastIndex);
    this.notify("user");
  }

  setSpeed(speed: PlaybackSpeed): void {
    const checked = checkSpeed(speed);
    if (checked === this.speedValue) return;
    this.speedValue = checked;
    this.notify("user");
  }

  /** Moves the clock on by `elapsedMs` of wall time. Returns the frames advanced; pauses at the last frame. */
  advance(elapsedMs: number): number {
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
      throw new RangeError(`elapsed time ${elapsedMs} ms is not a finite number of at least 0`);
    }
    if (!this.playingValue) return 0;
    this.carryMs += Math.min(elapsedMs, MAX_FRAME_DT_MS) * this.speedValue;
    const msPerFrame = this.msPerFrame();
    const due = Math.floor((this.carryMs + CARRY_EPSILON_MS) / msPerFrame);
    if (due === 0) return 0;
    this.carryMs = Math.max(0, this.carryMs - due * msPerFrame);
    const from = this.frameIndex;
    const next = Math.min(from + due, this.lastIndex);
    this.target.seek(next);
    if (next === this.lastIndex) {
      this.playingValue = false;
      this.carryMs = 0;
    }
    this.notify("clock");
    return next - from;
  }

  private get lastIndex(): number {
    return this.frameCount - 1;
  }

  private msPerFrame(): number {
    if (this.budget === null) return PLAYBACK_MS_PER_FRAME;
    const ms = this.budget(this.frameCount);
    if (!Number.isFinite(ms) || ms <= 0) throw new RangeError(`the playback budget gave ${ms} ms per frame`);
    return ms;
  }

  private notify(cause: PlaybackCause): void {
    const snapshot = this.snapshot(cause);
    for (const listener of this.listeners) listener(snapshot);
  }
}
