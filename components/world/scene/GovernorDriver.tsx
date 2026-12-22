"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import type { Seekable } from "@/lib/sim/playbackController";
import { usePlaybackStore } from "@/lib/stores/playback";
import { useSelectionStore } from "@/lib/stores/selection";
import { decideFrameRate, frameDue, type GovernorInput } from "./renderGovernor";
import type { SceneActivity } from "./sceneBridge";

interface GovernorDriverProps {
  readonly activity: SceneActivity;
  readonly reducedMotion: boolean;
  readonly onScreen: boolean;
  readonly contextLost: boolean;
}

/** What the last drawn frame showed, to tell whether playback or the hovered tile changed since. */
interface Shown {
  readonly target: Seekable | null;
  readonly frameIndex: number;
  readonly hover: string;
}

const NOTHING_SHOWN: Shown = { target: null, frameIndex: Number.NaN, hover: "" };

function current(): Shown {
  const playback = usePlaybackStore.getState();
  const hovered = useSelectionStore.getState().hoveredTile;
  return { target: playback.target, frameIndex: playback.frameIndex, hover: hovered === null ? "" : `${hovered.x},${hovered.y}` };
}

function inputFor(now: Shown, shown: Shown, props: GovernorDriverProps): GovernorInput {
  const motion = props.activity.read();
  return {
    documentHidden: document.visibilityState === "hidden",
    canvasOnScreen: props.onScreen,
    contextLost: props.contextLost,
    reducedMotion: props.reducedMotion,
    playing: usePlaybackStore.getState().playing,
    cameraMoving: motion.cameraMoving,
    bossyMoving: motion.bossyMoving,
    liftMoving: motion.liftMoving,
    hoverChanged: now.hover !== shown.hover,
    frameChanged: now.target !== shown.target || now.frameIndex !== shown.frameIndex,
    ambient: motion.ambient,
    waiting: motion.waiting,
  };
}

/**
 * Runs the render governor (renderGovernor.ts) once per animation frame and asks the demand-driven
 * canvas for a frame when one is due. Stops entirely while the canvas is off-screen or its context is lost.
 */
export function GovernorDriver({ activity, reducedMotion, onScreen, contextLost }: GovernorDriverProps): null {
  const invalidate = useThree((state) => state.invalidate);
  const get = useThree((state) => state.get);
  useEffect(() => {
    if (!onScreen || contextLost) return undefined;
    const props: GovernorDriverProps = { activity, reducedMotion, onScreen, contextLost };
    let shown = NOTHING_SHOWN;
    let request = 0;
    const tick = (): void => {
      request = requestAnimationFrame(tick);
      const now = current();
      const due = frameDue(decideFrameRate(inputFor(now, shown, props)));
      activity.beat(due, performance.now());
      if (!due) return;
      shown = now;
      invalidate();
      // R3F's demand loop stops after a render that leaves no frames, and an invalidate from outside its loop
      // restarts it only on the next animation frame, so asking once per frame from here drew every second frame
      // (30 fps measured on Home Farm at 60 Hz). Two frames keep the loop running into the next frame, as R3F
      // itself does for an invalidate made during a frame; when nothing is due the loop draws once more and stops.
      get().internal.frames = 2;
    };
    request = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(request);
      activity.beat(false, performance.now());
    };
  }, [activity, contextLost, get, invalidate, onScreen, reducedMotion]);
  return null;
}
