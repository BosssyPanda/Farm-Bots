/**
 * The 3 flights of the world map (the owner picks one by trying all 3). Each one has 2 halves that the director joins
 * inside the cover (clouds, spray or mist): `out` leaves the old island and `in` arrives at the new one, ending exactly on
 * its close view. Everything is a pure function of the time spent, so a flight can be held at any second for a picture.
 */
import { Vector3 } from "three";
import type { MapFlight, MapWay } from "@/lib/stores/mapView";
import { DEG, clamp, easeInOutCubic, easeOutCubic, lerp, makePose, orbitPose, orbitPosition, smooth, aim, slerpDir, type CamPose, type Orbit } from "./camPose";

export interface FlightStart {
  readonly way: MapWay;
  /** The map camera at take-off, drone shot and all. */
  readonly from: Orbit;
}

export interface FlightStep {
  readonly pose: CamPose;
  /** The way the camera travels, for the clouds and the lines. */
  readonly forward: Vector3;
  /** Metres a second. */
  readonly speed: number;
  /** 0 to 1: the cover's strength. */
  readonly cover: number;
  /** 1 to 0: how much of the flight's clouds is left (they dissolve at the end). */
  readonly size: number;
}

export interface FlightRun {
  /** Seconds the first half lasts before the swap may happen (the cover must be whole by then). */
  readonly outMinimum: number;
  readonly inSeconds: number;
  /** Advances the first half by `dt` and gives the camera. */
  out(dt: number): FlightStep;
  /** The second half at `seconds` since the swap, ending on the `close` view. */
  arrive(seconds: number, close: Orbit): FlightStep & { readonly done: boolean };
}

const UP = new Vector3(0, 1, 0);

/** Flight 1, through the clouds. */
function cloudsFlight({ way, from }: FlightStart): FlightRun {
  const OUT = 1.15;
  const IN = 2.5;
  const V_MAX = 230;
  const eye = orbitPosition(new Vector3(), from);
  const target = new Vector3(from.tx, from.ty, from.tz);
  const f0 = target.clone().sub(eye).normalize();
  // The next island lies to the right when flying on, to the left when flying back: the heading is the view turned 100 degrees, climbing a little.
  const heading = f0.clone().applyAxisAngle(UP, -way * 100 * DEG);
  heading.y = 0.2;
  heading.normalize();
  const away = f0.clone().multiplyScalar(-1);
  away.y = 0.3;
  away.normalize();
  const pos = eye.clone();
  const look = f0.clone();
  const dir = new Vector3();
  const aimAt = new Vector3();
  const pose = makePose();
  const forward = new Vector3();
  let t = 0;
  const outStep = (dt: number): FlightStep => {
    const step = Math.min(dt, 1 / 30);
    t += dt;
    const u = clamp(t / OUT, 0, 1);
    const eased = easeInOutCubic(u);
    const speed = V_MAX * smooth(u * 1.05);
    slerpDir(look, f0, heading, eased);
    slerpDir(dir, away, heading, smooth(u / 0.7));
    pos.addScaledVector(dir, speed * step);
    const bank = way * 12 * DEG * (u < 1 ? Math.sin(Math.PI * u) : 0) + way * 2.2 * DEG * Math.sin(t * 2.3) * smooth(u);
    aimAt.copy(pos).add(look);
    aim(pose, pos, aimAt, bank);
    pose.fov = lerp(30, 62, easeInOutCubic(u * 1.1));
    forward.copy(look);
    return { pose, forward, speed, cover: smooth((t - 0.3) / 0.85), size: 1 };
  };
  const arrivePose = makePose();
  const arriveForward = new Vector3();
  const start: Orbit = { tx: 0, ty: 0, tz: 0, distance: 0, azimuth: 0, elevation: 0 };
  return {
    outMinimum: OUT + 0.15,
    inSeconds: IN,
    out: outStep,
    arrive(seconds, close) {
      const u = clamp(seconds / IN, 0, 1);
      const d0 = Math.max(close.distance * 3.4, 210);
      const slow = easeOutCubic(u);
      start.tx = close.tx;
      start.ty = close.ty;
      start.tz = close.tz;
      start.distance = lerp(d0, close.distance, slow);
      start.azimuth = lerp(close.azimuth - way * 85 * DEG, close.azimuth, easeInOutCubic(u));
      start.elevation = lerp(close.elevation * 0.2 - 5 * DEG, close.elevation, slow);
      orbitPose(arrivePose, start, lerp(62, 30, slow), -way * 8 * DEG * Math.sin(Math.PI * u));
      arriveForward.set(close.tx, close.ty, close.tz).sub(arrivePose.pos).normalize();
      const speed = ((d0 - close.distance) * 3 * (1 - u) ** 2) / IN;
      return { pose: arrivePose, forward: arriveForward, speed, cover: 1 - smooth((u - 0.12) / 0.6), size: 1 - smooth((u - 0.28) / 0.34), done: u >= 1 };
    },
  };
}

export function beginFlight(kind: MapFlight, start: FlightStart): FlightRun {
  switch (kind) {
    case 1:
      return cloudsFlight(start);
    default:
      return cloudsFlight(start);
  }
}
