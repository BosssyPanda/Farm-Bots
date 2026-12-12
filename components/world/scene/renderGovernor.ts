/**
 * RenderGovernor (AGENTS.md §6.3): how often the demand-driven canvas should draw. 60 fps during
 * purposeful motion, 30 fps when only ambient scenery moves, 0 when the tab is hidden, the canvas is
 * off-screen, the context is lost, or reduced motion is on and nothing changes. The canvas asks
 * `frameDue` every animation frame and calls `invalidate()` when it says yes.
 */

export const MOTION_FPS = 60;
export const AMBIENT_FPS = 30;
export const STILL_FPS = 0;
export type GovernorFps = typeof MOTION_FPS | typeof AMBIENT_FPS | typeof STILL_FPS;

/** Animation-frame timestamps jitter; a frame this much early still counts as due. */
const FRAME_JITTER_MS = 2;
const MS_PER_SECOND = 1000;

export interface GovernorInput {
  readonly documentHidden: boolean;
  readonly canvasOnScreen: boolean;
  readonly contextLost: boolean;
  /** prefers-reduced-motion (later the in-game override too). */
  readonly reducedMotion: boolean;
  /** The playback clock is running. */
  readonly playing: boolean;
  /** CameraControls is damping or running a transition. */
  readonly cameraMoving: boolean;
  /** Bossy is still gliding to the drone's tile, or his prep (lift, bob, rotors) is still moving. */
  readonly bossyMoving: boolean;
  /** A World Map island is still rising to or settling from its highlight lift. */
  readonly liftMoving: boolean;
  /** The hovered tile changed since the last drawn frame. */
  readonly hoverChanged: boolean;
  /** The playback frame (or the attached replay) changed since the last drawn frame. */
  readonly frameChanged: boolean;
  /** Ambient scenery animates (the windmill); never true under reduced motion. */
  readonly ambient: boolean;
  /** A run waits for its reply: Bossy's prep animates (a still pose under reduced motion, so no frames then). */
  readonly waiting: boolean;
}

export function decideFrameRate(input: GovernorInput): GovernorFps {
  if (input.documentHidden || !input.canvasOnScreen || input.contextLost) return STILL_FPS;
  const changing = input.cameraMoving || input.bossyMoving || input.liftMoving || input.hoverChanged || input.frameChanged;
  if (input.reducedMotion) return changing ? MOTION_FPS : STILL_FPS;
  if (changing || input.playing || input.waiting) return MOTION_FPS;
  return input.ambient ? AMBIENT_FPS : STILL_FPS;
}

/** Whether a frame is due at `fps`, `sinceLastMs` after the last one the governor asked for. */
export function frameDue(fps: GovernorFps, sinceLastMs: number): boolean {
  if (fps === STILL_FPS) return false;
  return sinceLastMs >= MS_PER_SECOND / fps - FRAME_JITTER_MS;
}
