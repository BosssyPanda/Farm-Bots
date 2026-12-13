/**
 * Camera framing math (AGENTS.md §6.6, ruling 2026-12-07): FOV 30°, looking north; the default and
 * Home view tilt 50° and frame the active field plus a 1 m border at the current aspect; players may
 * tilt 25-65° and zoom 12-42 m.
 *
 * Tilt is the camera's angle above the ground plane (0° level, 90° straight down). camera-controls
 * measures a polar angle from straight up instead: polar = 90° - tilt.
 */

export const CAMERA_FOV_DEG = 30;
export const HOME_TILT_DEG = 50;
export const MIN_TILT_DEG = 25;
export const MAX_TILT_DEG = 65;
export const MIN_DISTANCE_M = 12;
export const MAX_DISTANCE_M = 42;
export const FRAME_BORDER_M = 1;

const DEG_TO_RAD = Math.PI / 180;
const RIGHT_ANGLE_DEG = 90;

/** A rectangle on the ground (y = 0): x runs east, z runs south. */
export interface GroundRect {
  readonly centerX: number;
  readonly centerZ: number;
  readonly width: number;
  readonly depth: number;
}

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface CameraPose {
  readonly position: Vec3;
  readonly target: Vec3;
  readonly distance: number;
}

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

export function tiltToPolar(tiltDeg: number): number {
  return (RIGHT_ANGLE_DEG - tiltDeg) * DEG_TO_RAD;
}

export function clampTilt(tiltDeg: number): number {
  return clamp(tiltDeg, MIN_TILT_DEG, MAX_TILT_DEG);
}

export function clampDistance(distanceM: number): number {
  return clamp(distanceM, MIN_DISTANCE_M, MAX_DISTANCE_M);
}

export function borderedRect(rect: GroundRect, borderM: number): GroundRect {
  return { ...rect, width: rect.width + 2 * borderM, depth: rect.depth + 2 * borderM };
}

/**
 * The shortest distance from the rectangle's centre at which a camera looking north at `tiltDeg` sees
 * the whole rectangle. The near (south) edge is the binding one: it is closest to the camera, so it
 * projects largest. In camera space a ground point (dx, dz) from the target sits at depth d - dz·cos(tilt)
 * and height -dz·sin(tilt), so the south edge fits when d ≥ (depth/2)(sin/tan(fov/2) + cos) and its
 * corners fit across when d ≥ (width/2)/(aspect·tan(fov/2)) + (depth/2)·cos.
 */
export function framingDistance(rect: GroundRect, tiltDeg: number, fovDeg: number, aspect: number): number {
  if (!Number.isFinite(aspect) || aspect <= 0) throw new RangeError(`aspect ${aspect} must be a positive number`);
  const tilt = tiltDeg * DEG_TO_RAD;
  const halfFovTan = Math.tan((fovDeg * DEG_TO_RAD) / 2);
  const nearEdgeDepth = (rect.depth / 2) * Math.cos(tilt);
  const vertical = (rect.depth / 2) * (Math.sin(tilt) / halfFovTan) + nearEdgeDepth;
  const horizontal = rect.width / 2 / (aspect * halfFovTan) + nearEdgeDepth;
  return Math.max(vertical, horizontal);
}

/** The Home view: the field plus 1 m at tilt 50°, from the south, distance kept within 12-42 m. */
export function homePose(field: GroundRect, aspect: number): CameraPose {
  const framed = borderedRect(field, FRAME_BORDER_M);
  const distance = clampDistance(framingDistance(framed, HOME_TILT_DEG, CAMERA_FOV_DEG, aspect));
  const tilt = HOME_TILT_DEG * DEG_TO_RAD;
  const target: Vec3 = { x: field.centerX, y: 0, z: field.centerZ };
  const position: Vec3 = {
    x: target.x,
    y: target.y + distance * Math.sin(tilt),
    z: target.z + distance * Math.cos(tilt),
  };
  return { position, target, distance };
}
