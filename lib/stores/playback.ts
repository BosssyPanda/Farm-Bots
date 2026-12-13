/**
 * Playback store: the replay clock (PlaybackController) as zustand state.
 *
 * Two ways to read it, by cost:
 * - The 3D frame loop reads `usePlaybackStore.getState().frameIndex` imperatively each frame; it never
 *   subscribes, so playback causes no React renders there.
 * - Page components call `usePlaybackPage(selector)`. While the clock plays it updates at most once per
 *   PAGE_RENDER_INTERVAL_MS (≤ 2 renders per second, even at 8x); user actions and the stop at the last
 *   frame reach it at once. `usePlaybackStore(selectFrameIndex)` in a component re-renders every frame.
 */
import { create, createStore, useStore } from "zustand";
import { START_INDEX } from "@/lib/sim/farmModel";
import { cropsAt, phaseAt, tallyRun, type RunPhaseWord, type RunTally } from "@/lib/sim/runTally";
import type { Frame } from "@/lib/sim/types";
import {
  PlaybackController,
  type PlaybackBudget,
  type PlaybackSnapshot,
  type PlaybackSpeed,
  type Seekable,
  type StepDirection,
} from "@/lib/sim/playbackController";

/** The shortest gap between two clock-driven page updates. */
export const PAGE_RENDER_INTERVAL_MS = 500;

/** Playback as page components see it: data only. */
export interface PlaybackView extends PlaybackSnapshot {
  /** The attached replay (a FarmModel), so a component can tell whether the clock is on its own replay. */
  readonly target: Seekable;
}

export interface PlaybackState extends PlaybackView {
  /** The attached run's verdict: true passed, false not passed, null not known (or no run). */
  readonly passed: boolean | null;
  readonly play: () => void;
  readonly pause: () => void;
  readonly seek: (index: number) => void;
  readonly step: (direction: StepDirection) => void;
  readonly skipToEnd: () => void;
  readonly setSpeed: (speed: PlaybackSpeed) => void;
}

export interface AttachPlaybackOptions {
  /** Backend's playback budget (M1 step 10), once it exists. */
  readonly budget?: PlaybackBudget;
  /** The run's verdict, when the caller knows it: true makes the phase word "win" at the last frame. */
  readonly passed?: boolean;
}

/** Stands in for "no replay attached": zero frames, so play() does nothing and any seek but START_INDEX throws. */
const NO_FRAMES: Seekable = {
  frameCount: 0,
  index: START_INDEX,
  seek(index: number): void {
    if (index !== START_INDEX) throw new RangeError(`no replay is attached, so frame ${index} does not exist`);
  },
};

let controller = new PlaybackController(NO_FRAMES);
let stopMirroring: () => void = () => undefined;

export function playPlayback(): void {
  controller.play();
}

export function pausePlayback(): void {
  controller.pause();
}

export function seekPlayback(index: number): void {
  controller.seek(index);
}

export function stepPlayback(direction: StepDirection): void {
  controller.step(direction);
}

export function skipPlaybackToEnd(): void {
  controller.skipToEnd();
}

export function setPlaybackSpeed(speed: PlaybackSpeed): void {
  controller.setSpeed(speed);
}

/** Moves the clock on by `elapsedMs` of wall time; call it once per animation frame. Returns frames advanced. */
export function advancePlayback(elapsedMs: number): number {
  return controller.advance(elapsedMs);
}

export const usePlaybackStore = create<PlaybackState>()(() => ({
  ...controller.snapshot(),
  target: NO_FRAMES,
  passed: null,
  play: playPlayback,
  pause: pausePlayback,
  seek: seekPlayback,
  step: stepPlayback,
  skipToEnd: skipPlaybackToEnd,
  setSpeed: setPlaybackSpeed,
}));

function mirror(next: PlaybackController, target: Seekable, passed: boolean | null): void {
  stopMirroring();
  controller = next;
  stopMirroring = next.subscribe((snapshot) => usePlaybackStore.setState(snapshot));
  usePlaybackStore.setState({ ...next.snapshot("user"), target, passed });
}

/** Puts a replay (a FarmModel) under the clock, paused at its current frame, keeping the chosen speed. */
export function attachPlayback(target: Seekable, options: AttachPlaybackOptions = {}): void {
  mirror(new PlaybackController(target, { budget: options.budget, speed: controller.speed }), target, options.passed ?? null);
}

/** Detaches the replay: no frames, paused at START_INDEX, same speed. */
export function detachPlayback(): void {
  attachPlayback(NO_FRAMES);
}

mirror(controller, NO_FRAMES, null);

export const selectFrameIndex = (state: PlaybackView): number => state.frameIndex;
export const selectFrameCount = (state: PlaybackView): number => state.frameCount;
export const selectPlaying = (state: PlaybackView): boolean => state.playing;
export const selectSpeed = (state: PlaybackView): PlaybackSpeed => state.speed;
export const selectTarget = (state: PlaybackView): Seekable => state.target;

/** A replay that carries its frames (a FarmModel); the stand-in for "no replay" does not. */
interface FramedTarget extends Seekable {
  readonly frames: ReadonlyArray<Frame>;
}

function hasFrames(target: Seekable): target is FramedTarget {
  return Array.isArray((target as Partial<FramedTarget>).frames);
}

const tallies = new WeakMap<Seekable, RunTally>();

/** The attached run's tally, built once per replay; null when no run is attached (no frames). */
function runTallyOf(target: Seekable): RunTally | null {
  if (!hasFrames(target) || target.frames.length === 0) return null;
  const known = tallies.get(target);
  if (known !== undefined) return known;
  const tally = tallyRun(target.frames);
  tallies.set(target, tally);
  return tally;
}

/** Crops harvested by the clock's frame; null while no run is attached. Reads in constant time. */
export const selectCropsThisRun = (state: PlaybackState): number | null => {
  const tally = runTallyOf(state.target);
  return tally === null ? null : cropsAt(tally, state.frameIndex);
};

/**
 * The Run plank's phase word at the clock's frame (the sample's words: "plant", "harvest", "win"). Null when
 * there is no word to show: no run attached, before the run's first plant or harvest, or once a run that did
 * not pass (or whose verdict is not known) has ended.
 */
export const selectRunPhase = (state: PlaybackState): RunPhaseWord | null => {
  const tally = runTallyOf(state.target);
  return tally === null ? null : phaseAt(tally, state.frameIndex, state.passed);
};

/** [ui]'s Run plank tag. Re-renders only when the word changes. */
export function useRunPhase(): RunPhaseWord | null {
  return usePlaybackStore(selectRunPhase);
}

/** [ui]'s crops sign, "this run". Re-renders only when the count changes. */
export function useCropsThisRun(): number | null {
  return usePlaybackStore(selectCropsThisRun);
}

function viewOf(state: PlaybackView): PlaybackView {
  return {
    frameIndex: state.frameIndex,
    frameCount: state.frameCount,
    playing: state.playing,
    speed: state.speed,
    cause: state.cause,
    target: state.target,
  };
}

/** The throttled copy that page components subscribe to. */
const pageStore = createStore<PlaybackView>()(() => viewOf(usePlaybackStore.getState()));
let cooldown: ReturnType<typeof setTimeout> | null = null;
let trailing = false;

function publishToPage(): void {
  pageStore.setState(viewOf(usePlaybackStore.getState()), true);
}

function endCooldown(): void {
  cooldown = null;
  if (!trailing) return;
  trailing = false;
  publishToPage();
  cooldown = setTimeout(endCooldown, PAGE_RENDER_INTERVAL_MS);
}

/** Clock ticks while playing are throttled (first at once, then at most one per interval); anything else is not. */
function onPlaybackChange(state: PlaybackState): void {
  if (state.cause === "clock" && state.playing) {
    if (cooldown !== null) {
      trailing = true;
      return;
    }
    publishToPage();
    cooldown = setTimeout(endCooldown, PAGE_RENDER_INTERVAL_MS);
    return;
  }
  if (cooldown !== null) clearTimeout(cooldown);
  cooldown = null;
  trailing = false;
  publishToPage();
}

usePlaybackStore.subscribe(onPlaybackChange);

/** Playback for page components: at most one clock-driven update per PAGE_RENDER_INTERVAL_MS. */
export function usePlaybackPage<T>(selector: (view: PlaybackView) => T): T {
  return useStore(pageStore, selector);
}
