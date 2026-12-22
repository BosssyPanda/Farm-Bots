/** Types for shared/camera.mjs (orbit rig). Keep in step with the implementation. */
import type * as THREE from 'three';

export type PoseName = 'hero' | 'windmill' | 'under' | 'waterfall' | 'wide' | 'field';

export interface RigHost {
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  scene: THREE.Scene;
  reducedMotion?: boolean;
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
  /** Advances the rig; call once per frame. */
  update(dt: number): void;
  /** False when the pose name is unknown. */
  pose(name: string, options?: { instant?: boolean }): boolean;
  glideIn(): void;
  focusField(): void;
  /** On while a lesson step or challenge is open: the view never drifts by itself (user input and scripted moves still move it). */
  holdStill(on: boolean): void;
  pullBackWin(): void;
  tour(): void;
  flyTo(point: THREE.Vector3): void;
  reset(): void;
  resize(width: number, height: number): void;
  setSideReserve(px: number): void;
  /** What the papers cover, in px from each window edge: the clipboard (right), the task sign (top), the Run plank (bottom). A side left out stays as it is; `snap` takes the new area with no slide. */
  setReserve(reserve: { top?: number; right?: number; bottom?: number }, options?: { snap?: boolean }): void;
  nudge(dAzDeg?: number, dElDeg?: number, zoomFactor?: number): void;
  addTrauma(amount: number): void;
  dispose(): void;
  distanceTo(v: THREE.Vector3): number;
  readonly userActive: boolean;
  readonly zoom01: number;
  readonly busy: boolean;
  readonly state: RigState;
}

export function createRig(ctx: RigHost): Rig;
