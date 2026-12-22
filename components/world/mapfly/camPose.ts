/**
 * A camera pose as plain numbers (position, orientation, lens) and the few moves the world map makes with it: an orbit
 * round a target, a blend between two poses, and writing one to the stage's camera. The map's camera and its three
 * flights are all made of these.
 */
import { Matrix4, Quaternion, Vector3, type PerspectiveCamera } from "three";

export const DEG = Math.PI / 180;
const UP = new Vector3(0, 1, 0);
const LOOK = new Matrix4();
const ROLL_AXIS = new Vector3(0, 0, 1);
const ROLL_Q = new Quaternion();

export interface CamPose {
  readonly pos: Vector3;
  readonly quat: Quaternion;
  fov: number;
}

export const makePose = (): CamPose => ({ pos: new Vector3(), quat: new Quaternion(), fov: 30 });

export interface Orbit {
  tx: number;
  ty: number;
  tz: number;
  distance: number;
  /** Radians, as the rig's azimuth: 0 stands on +z, looking at -z. */
  azimuth: number;
  elevation: number;
}

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
export const smooth = (k: number): number => {
  const c = clamp(k, 0, 1);
  return c * c * (3 - 2 * c);
};
export const easeOutCubic = (k: number): number => 1 - (1 - clamp(k, 0, 1)) ** 3;
export const easeInOutCubic = (k: number): number => {
  const c = clamp(k, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
};

/** The rig's own placement: the camera stands `distance` metres from the target at the azimuth and elevation, looking at it. */
export function orbitPosition(out: Vector3, o: Orbit): Vector3 {
  const ce = Math.cos(o.elevation);
  return out.set(o.tx + o.distance * Math.sin(o.azimuth) * ce, o.ty + o.distance * Math.sin(o.elevation), o.tz + o.distance * Math.cos(o.azimuth) * ce);
}

/** Aims a pose from `pos` at `target`, then rolls it about its own view axis (radians, positive banks to the right). */
export function aim(out: CamPose, pos: Vector3, target: Vector3, roll = 0): CamPose {
  out.pos.copy(pos);
  LOOK.lookAt(pos, target, UP);
  out.quat.setFromRotationMatrix(LOOK);
  if (roll !== 0) out.quat.multiply(ROLL_Q.setFromAxisAngle(ROLL_AXIS, roll));
  return out;
}

const AIM_TARGET = new Vector3();
const AIM_POS = new Vector3();

export function orbitPose(out: CamPose, o: Orbit, fov: number, roll = 0): CamPose {
  orbitPosition(AIM_POS, o);
  AIM_TARGET.set(o.tx, o.ty, o.tz);
  aim(out, AIM_POS, AIM_TARGET, roll);
  out.fov = fov;
  return out;
}

export function copyPose(out: CamPose, from: CamPose): CamPose {
  out.pos.copy(from.pos);
  out.quat.copy(from.quat);
  out.fov = from.fov;
  return out;
}

export function blendPose(out: CamPose, a: CamPose, b: CamPose, k: number): CamPose {
  out.pos.lerpVectors(a.pos, b.pos, k);
  out.quat.slerpQuaternions(a.quat, b.quat, k);
  out.fov = lerp(a.fov, b.fov, k);
  return out;
}

/** The camera as a pose (what the island rig has just written). */
export function readCamera(out: CamPose, camera: PerspectiveCamera): CamPose {
  out.pos.copy(camera.position);
  out.quat.copy(camera.quaternion);
  out.fov = camera.fov;
  return out;
}

export function writeCamera(camera: PerspectiveCamera, pose: CamPose): void {
  camera.position.copy(pose.pos);
  camera.quaternion.copy(pose.quat);
  if (camera.fov !== pose.fov) {
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
}

/** Unit-vector slerp for headings. */
export function slerpDir(out: Vector3, a: Vector3, b: Vector3, k: number): Vector3 {
  const dot = clamp(a.dot(b), -1, 1);
  const angle = Math.acos(dot) * k;
  const sin = Math.sin(Math.acos(dot));
  if (sin < 1e-5) return out.copy(k < 0.5 ? a : b);
  const wa = Math.sin(Math.acos(dot) - angle) / sin;
  const wb = Math.sin(angle) / sin;
  return out.set(a.x * wa + b.x * wb, a.y * wa + b.y * wb, a.z * wa + b.z * wb).normalize();
}
