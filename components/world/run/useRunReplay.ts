"use client";

import { useEffect, useState } from "react";
import { FarmModel, START_INDEX, farmModelOf } from "@/lib/sim/farmModel";
import { PLAYBACK_MS_PER_FRAME } from "@/lib/sim/playbackController";
import { startFrameOf, type StartField } from "@/lib/sim/startField";
import { FREE_PLOT_START, type ReplayRun, type StartFrame } from "@/lib/sim/types";
import {
  advancePlayback,
  attachPlayback,
  detachPlayback,
  playPlayback,
  seekPlayback,
  selectPlaying,
  selectTarget,
  usePlaybackStore,
} from "@/lib/stores/playback";
import { useAnimationFrameLoop } from "./useAnimationFrameLoop";

/** A run of 1 frame (islands 2 to 9) first shows what went in for this long, then what came back (design.md change 7). */
export const ONE_FRAME_RUN_MS = 800;
const frameBudget = (frameCount: number): number => (frameCount === 1 ? ONE_FRAME_RUN_MS : PLAYBACK_MS_PER_FRAME);

/** A run's two replays: `clock` is what the playback store moves, `display` follows the page's frame. */
export interface RunReplay {
  readonly clock: FarmModel;
  readonly display: FarmModel;
  readonly start: StartFrame;
  readonly key: string;
}

/**
 * Both replays of `run` from its own start frame, or of the untouched field (`plot` with its crops, else the free plot) when nothing ran. A run
 * outside the contract throws its typed FarmModelError; nothing is repaired or skipped.
 */
export function buildRunReplay(run: ReplayRun | null, key: string, plot: StartField | null = null): RunReplay {
  if (run === null) {
    const start = plot === null ? FREE_PLOT_START : startFrameOf(plot);
    return { clock: new FarmModel([], start), display: new FarmModel([], start), start, key };
  }
  return { clock: farmModelOf(run), display: farmModelOf(run), start: run.start, key };
}

/**
 * The replay of `run` from `run.start` (the free-plot start when run is null). Attaches the playback store
 * to `clock` while mounted; plays from the start when `autoplay` is true and `key` changes. The same key
 * keeps the same models: a re-render, or a new copy of the same run, rebuilds nothing. Owns the animation-
 * frame loop that moves the clock while it plays, and detaches on unmount. [qa]'s ReplayRunPart is a
 * ReplayRun, so the cockpit passes it as is.
 */
export function useRunReplay(run: ReplayRun | null, key: string, autoplay: boolean, plot: StartField | null = null): RunReplay {
  const [built, setBuilt] = useState(() => buildRunReplay(run, key, plot));
  let replay = built;
  if (built.key !== key) {
    replay = buildRunReplay(run, key, plot);
    setBuilt(replay);
  }
  const { clock } = replay;

  useEffect(() => {
    attachPlayback(clock, { budget: frameBudget });
    return () => detachPlayback();
  }, [clock]);
  useEffect(() => {
    if (!autoplay) return;
    seekPlayback(START_INDEX);
    playPlayback();
  }, [autoplay, clock]);

  const attached = usePlaybackStore(selectTarget) === clock;
  const playing = usePlaybackStore(selectPlaying);
  useAnimationFrameLoop(attached && playing, advancePlayback);
  return replay;
}
