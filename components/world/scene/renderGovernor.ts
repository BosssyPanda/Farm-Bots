/**
 * RenderGovernor (AGENTS.md §6.3): how often the demand-driven canvas should draw. At the display's own
 * rate (every animation frame) while anything moves, ambient scenery included (founder answer line 183:
 * "fps should be smooth"; the earlier 30 fps ambient cap read as stepping on a large window), and 0 when the
 * tab is hidden, the canvas is off-screen, the context is lost, or reduced motion is on and nothing changes.
 * The canvas asks `frameDue` every animation frame and calls `invalidate()` when it says yes.
 */

/** Draw on every animation frame: the display's own refresh rate. */
export const DISPLAY_FPS = "display";
export const STILL_FPS = 0;
export type GovernorFps = typeof DISPLAY_FPS | typeof STILL_FPS;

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
  if (input.reducedMotion) return changing ? DISPLAY_FPS : STILL_FPS;
  return changing || input.playing || input.waiting || input.ambient ? DISPLAY_FPS : STILL_FPS;
}

/** Whether a frame is due on this animation frame: always at the display's rate, never at 0 fps. */
export function frameDue(fps: GovernorFps): boolean {
  return fps === DISPLAY_FPS;
}
