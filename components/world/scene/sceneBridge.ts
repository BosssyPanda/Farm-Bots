/**
 * Small hand-offs between the R3F canvas and the DOM around it, kept outside React state so the
 * render loop reads them without re-rendering anything.
 *
 * - Activity: scene parts (camera rig, Bossy, windmill, the map's highlight lift, the run phase) report
 *   whether they are moving, and the render governor reads it each frame. A view that is still being set
 *   up holds the frames (hold()): nothing is drawn until every hold is released (SceneReveal.tsx).
 * - Bridge: the canvas registers its camera commands and a world-to-screen projector; the DOM side
 *   (keyboard handler, tooltip) calls them. Both are null until the canvas mounts.
 */

export interface SceneActivityState {
  readonly bossyMoving: boolean;
  readonly cameraMoving: boolean;
  readonly liftMoving: boolean;
  readonly ambient: boolean;
  /** The island's run waits for its reply (run phase "waiting"). */
  readonly waiting: boolean;
  /** A view is still being set up (mounting, compiling shaders): draw nothing yet. */
  readonly held: boolean;
}

/** Draws one frame in place of the plain render (the blocky island's composer); `delta` is R3F's, in seconds. */
export type ScenePainter = (delta: number) => void;

export interface SceneActivity {
  read(): SceneActivityState;
  /** The view's own painter, or null for the plain render. */
  painter(): ScenePainter | null;
  /** A view takes over drawing (null hands it back); the view clears it when it unmounts. */
  setPainter(painter: ScenePainter | null): void;
  setBossyMoving(moving: boolean): void;
  setCameraMoving(moving: boolean): void;
  setLiftMoving(moving: boolean): void;
  setAmbient(ambient: boolean): void;
  setWaiting(waiting: boolean): void;
  /** Holds the frames until the returned release runs; releasing twice is harmless. */
  hold(): () => void;
  /** Listens to the governor's heartbeat (null stops); the block island's frame watch reads it. */
  setBeat(listener: BeatListener | null): void;
  /** The governor's heartbeat: called on every animation frame it ran, with whether a frame was due; `due: false` also when it stops. */
  beat(due: boolean, now: number): void;
}

/** `due`: the governor asked for a frame on this animation frame; `now`: performance.now(). */
export type BeatListener = (due: boolean, now: number) => void;

export interface CameraCommands {
  /** Back to the Home view: the field plus 1 m at tilt 50°. */
  home(): void;
  /** Centre the camera on Bossy. */
  focusBossy(): void;
}

/** A point in CSS pixels from the viewport's top-left corner. */
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

export type GroundProjector = (worldX: number, worldZ: number) => ScreenPoint | null;

export interface SceneBridge {
  camera(): CameraCommands | null;
  setCamera(commands: CameraCommands | null): void;
  project(worldX: number, worldZ: number): ScreenPoint | null;
  setProjector(projector: GroundProjector | null): void;
}

const STILL: SceneActivityState = Object.freeze({
  bossyMoving: false,
  cameraMoving: false,
  liftMoving: false,
  ambient: false,
  waiting: false,
  held: false,
});

export function createSceneActivity(): SceneActivity {
  let state = STILL;
  let holds = 0;
  let painter: ScenePainter | null = null;
  let listener: BeatListener | null = null;
  const setHolds = (count: number): void => {
    holds = count;
    if (state.held !== holds > 0) state = { ...state, held: holds > 0 };
  };
  return {
    read: () => state,
    painter: () => painter,
    setPainter: (next) => {
      painter = next;
    },
    setBossyMoving: (moving) => {
      if (state.bossyMoving !== moving) state = { ...state, bossyMoving: moving };
    },
    setCameraMoving: (moving) => {
      if (state.cameraMoving !== moving) state = { ...state, cameraMoving: moving };
    },
    setLiftMoving: (moving) => {
      if (state.liftMoving !== moving) state = { ...state, liftMoving: moving };
    },
    setAmbient: (ambient) => {
      if (state.ambient !== ambient) state = { ...state, ambient };
    },
    setWaiting: (waiting) => {
      if (state.waiting !== waiting) state = { ...state, waiting };
    },
    setBeat: (next) => {
      listener = next;
    },
    beat: (due, now) => listener?.(due, now),
    hold: () => {
      setHolds(holds + 1);
      let released = false;
      return () => {
        if (released) return;
        released = true;
        setHolds(holds - 1);
      };
    },
  };
}

export function createSceneBridge(): SceneBridge {
  let commands: CameraCommands | null = null;
  let projector: GroundProjector | null = null;
  return {
    camera: () => commands,
    setCamera: (next) => {
      commands = next;
    },
    project: (worldX, worldZ) => (projector === null ? null : projector(worldX, worldZ)),
    setProjector: (next) => {
      projector = next;
    },
  };
}
