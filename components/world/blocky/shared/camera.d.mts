/** Types for shared/camera.mjs (orbit rig). Keep in step with the implementation. */
import type * as THREE from 'three';

/** The pose names Home Farm has; an island's own tables add names (tower, canal, ...), so `string` is accepted wherever a name is read. */
export type PoseName = 'hero' | 'windmill' | 'under' | 'waterfall' | 'wide' | 'field' | (string & {});

export interface RigHost {
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  scene: THREE.Scene;
  reducedMotion?: boolean;
  /** D10: this island's poses; omitted, the rig has Home Farm's. */
  island?: RigIsland;
}

/** A camera pose: a target point and distance in metres, the angles in radians; `span` is the metres kept in view beside the code card. */
export interface RigPose {
  tx: number;
  ty: number;
  tz: number;
  distance: number;
  azimuth: number;
  elevation: number;
  span?: number;
}

/** D10: an island's camera tables, in the forms of the Home Farm constants (look-samples commit 3541bc7, shared/camera.js applyIsland). */
export interface RigIsland {
  /** Replaces the whole pose set; must include `hero`. */
  poses?: Record<string, RigPose>;
  /** The Run view's frame: the field rectangle in metres, merged over Home Farm's. */
  field?: Partial<{ cx: number; cy: number; cz: number; halfW: number; halfD: number; elevation: number; fillW: number; fillH: number }>;
  /** The win pose. */
  win?: RigPose;
  /** The tour's pose names, in order. */
  tour?: ReadonlyArray<string>;
}

export interface RigState {
  target: [number, number, number];
  distance: number;
  /** Degrees, -180..180. */
  azimuth: number;
  /** Degrees. */
  elevation: number;
  activePose: string | null;
}

export interface Rig {
  /** D10: switches the rig to another island's tables and cuts to its hero pose. */
  setIsland(island: RigIsland): void;
  /** Advances the rig; call once per frame. */
  update(dt: number): void;
  /** False when the pose name is unknown. */
  pose(name: string, options?: { instant?: boolean }): boolean;
  glideIn(): void;
  focusField(): void;
  /** On while a lesson step or challenge is open: the view never drifts by itself (user input and scripted moves still move it). */
  holdStill(on: boolean): void;
  /** False leaves the canvas's pointer and wheel to the world map's own camera. */
  setInput(on: boolean): void;
  pullBackWin(): void;
  tour(): void;
  flyTo(point: THREE.Vector3): void;
  reset(): void;
  resize(width: number, height: number): void;
  setSideReserve(px: number): void;
  /** A database task's close-up box (metres), or null for the island's own box. */
  setFieldBox(box: { cx: number; cz: number; halfW: number; halfD: number; fillW: number; fillH?: number } | null): void;
  /** What the papers cover, in px from each window edge: the clipboard (right), the task sign (top), the Run plank (bottom). A side left out stays as it is; `snap` takes the new area with no slide. */
  setReserve(reserve: { top?: number; right?: number; bottom?: number; left?: number }, options?: { snap?: boolean }): void;
  nudge(dAzDeg?: number, dElDeg?: number, zoomFactor?: number): void;
  addTrauma(amount: number): void;
  dispose(): void;
  distanceTo(v: THREE.Vector3): number;
  readonly userActive: boolean;
  readonly zoom01: number;
  readonly busy: boolean;
  readonly state: RigState;
}

/** An island's hero pose (its own table, or Home Farm's), as a copy. */
export function heroPoseOf(island?: RigIsland): RigPose;

export function createRig(ctx: RigHost): Rig;
