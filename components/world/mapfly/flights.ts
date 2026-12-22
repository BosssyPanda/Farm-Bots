/**
 * The 3 flights of the world map (the owner picks one by trying all 3). Each one has 2 halves that the director joins
 * inside the cover (clouds, spray or mist): `out` leaves the old island and `in` arrives at the new one, ending exactly on
 * its close view. Everything is a pure function of the time spent, so a flight can be held at any second for a picture.
 */
import { Vector3 } from "three";
import type { MapFlight, MapWay } from "@/lib/stores/mapView";
import { DEG, blendPose, clamp, easeInOutCubic, easeOutCubic, lerp, makePose, orbitPose, orbitPosition, smooth, aim, slerpDir, type CamPose, type Orbit } from "./camPose";
import type { BossyStep } from "./flightBossy";

export interface FlightStart {
  readonly way: MapWay;
  /** The map camera at take-off, drone shot and all. */
  readonly from: Orbit;
  /** Where Bossy stands on the island being left (its own space), and where its waterfall leaves the rim (null: the island names none). */
  readonly bossyAt: Vector3 | null;
  readonly fallAt: Vector3 | null;
}

/** What the island being arrived at offers the flight. */
export interface FlightEnd {
  readonly bossyAt: Vector3 | null;
  readonly fallAt: Vector3 | null;
}

/** The colours and light of the middle of a flight: the sky passes through them between the 2 islands' own. */
export interface FlightMid {
  readonly top: number;
  readonly horizon: number;
  /** 0 to 1: how strong the warm glow at the vanishing point is. */
  readonly glow: number;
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
  /** 0 to 1: foam and water streaks fill the picture (flight 3, where the water meets the cloud). */
  readonly foam?: number;
  /** Bossy as the pilot (flight 2 only). */
  readonly bossy?: BossyStep;
}

export interface FlightRun {
  readonly mid: FlightMid;
  /** A few very big clouds pass close in this flight. */
  readonly giants: boolean;
  /** This flight shows Bossy flying: the island's own Bossy is hidden while it lasts. */
  readonly pilot: boolean;
  /** Seconds the first half lasts before the swap may happen (the cover must be whole by then). */
  readonly outMinimum: number;
  readonly inSeconds: number;
  /** Advances the first half by `dt` and gives the camera. */
  out(dt: number): FlightStep;
  /** The second half at `seconds` since the swap, ending on the `close` view. */
  arrive(seconds: number, close: Orbit, to: FlightEnd): FlightStep & { readonly done: boolean };
}

const UP = new Vector3(0, 1, 0);
const rideForward = new Vector3();
const GOLD: FlightMid = { top: 0xffc76a, horizon: 0xffe9b0, glow: 1 };
const MIST: FlightMid = { top: 0x3f9cff, horizon: 0xa9d8ff, glow: 0.9 };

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
    return { pose, forward, speed, cover: smooth((t - 0.9) / 0.4), size: 1 };
  };
  const arrivePose = makePose();
  const arriveForward = new Vector3();
  const start: Orbit = { tx: 0, ty: 0, tz: 0, distance: 0, azimuth: 0, elevation: 0 };
  return {
    mid: GOLD,
    giants: true,
    pilot: false,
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
      return { pose: arrivePose, forward: arriveForward, speed, cover: 1 - smooth(u / 0.16), size: 1 - smooth((u - 0.28) / 0.34), done: u >= 1 };
    },
  };
}

/** The way a flight takes off: the view at take-off turned 100 degrees toward the next island, climbing a little. */
function headingOf(f0: Vector3, way: MapWay): Vector3 {
  const heading = f0.clone().applyAxisAngle(UP, -way * 100 * DEG);
  heading.y = 0.22;
  return heading.normalize();
}

/** Flight 2, behind Bossy: he lifts off the old island and flies, the camera follows behind and above him, and on the next island he pulls away from the camera, circles in, waves and lands where he stands. */
function bossyFlight({ way, from, bossyAt }: FlightStart): FlightRun {
  const OUT = 1.15;
  const IN = 2.6;
  const V_MAX = 190;
  const eye = orbitPosition(new Vector3(), from);
  const target = new Vector3(from.tx, from.ty, from.tz);
  const f0 = target.clone().sub(eye).normalize();
  const heading = headingOf(f0, way);
  const flatHeading = heading.clone().setY(0.08).normalize();
  const startPose = orbitPose(makePose(), from, 30);
  const pos = (bossyAt ?? target).clone();
  const dir = UP.clone();
  const camDir = flatHeading.clone();
  const camPos = new Vector3();
  const look = new Vector3();
  const toBossy = new Vector3();
  const chase = makePose();
  const pose = makePose();
  const forward = new Vector3();
  const boss: BossyStep = { pos, dir, bank: 0, wave: 0 };
  let t = 0;
  /** Looks past Bossy, so that he stands low in the middle of the picture (his feet about 15 % above the lower edge). */
  const lookPast = (out: Vector3, from3: Vector3, at: Vector3): Vector3 => out.copy(at).sub(from3).normalize().addScaledVector(UP, 0.34).normalize().multiplyScalar(60).add(from3);
  const out = (dt: number): FlightStep => {
    const step = Math.min(dt, 1 / 30);
    t += dt;
    const u = clamp(t / OUT, 0, 1);
    const speed = V_MAX * smooth((t - 0.12) / 0.95);
    slerpDir(dir, UP, heading, smooth(t / 0.75));
    pos.addScaledVector(dir, speed * step);
    pos.y += 3 * step * (1 - smooth(t / 0.45));
    slerpDir(camDir, flatHeading, dir, smooth((t - 0.2) / 0.8));
    camPos.copy(pos).addScaledVector(camDir, -lerp(18, 22, smooth(u)));
    camPos.y += lerp(15, 8, smooth(t / 0.9));
    lookPast(look, camPos, toBossy.copy(pos));
    const bank = way * 0.2 * Math.sin(Math.PI * clamp(t / 1.6, 0, 1));
    aim(chase, camPos, look, bank * 0.3);
    blendPose(pose, startPose, chase, easeInOutCubic(t / 0.8));
    pose.fov = lerp(30, 58, easeInOutCubic(t / 0.9));
    forward.copy(look).sub(camPos).normalize();
    boss.bank = bank;
    return { pose, forward, speed, cover: smooth((t - 0.9) / 0.4), size: 1, bossy: boss };
  };
  const arrivePose = makePose();
  const closePose = makePose();
  const orbit: Orbit = { tx: 0, ty: 0, tz: 0, distance: 0, azimuth: 0, elevation: 0 };
  const cam = makePose();
  const landAt = new Vector3();
  const lead = new Vector3();
  const side = new Vector3();
  const arriveForward = new Vector3();
  const arriveDir = new Vector3();
  const arrivePos = new Vector3();
  const nextPos = new Vector3();
  const arriveBoss: BossyStep = { pos: arrivePos, dir: arriveDir, bank: 0, wave: 0 };
  const rideOf = (u: number, close: Orbit, out2: CamPose): CamPose => {
    // The camera spirals in on the island, which stays in the middle, and ends exactly on the resting picture.
    const d0 = Math.max(close.distance * 3.4, 210);
    const slow = easeOutCubic(u);
    orbit.tx = close.tx;
    orbit.ty = close.ty;
    orbit.tz = close.tz;
    orbit.distance = lerp(d0, close.distance, slow);
    orbit.azimuth = lerp(close.azimuth - way * 85 * DEG, close.azimuth, easeInOutCubic(u));
    orbit.elevation = lerp(close.elevation * 0.2 + 3 * DEG, close.elevation, slow);
    return orbitPose(out2, orbit, lerp(58, 30, slow));
  };
  /** Bossy: always ahead of the camera and low in the picture, until he leaves the camera's line for his landing place. */
  const bossyAtU = (u: number, close: Orbit, out2: Vector3): Vector3 => {
    rideOf(u, close, cam);
    forward.set(0, 0, -1).applyQuaternion(cam.quat);
    lead.copy(cam.pos).addScaledVector(forward, lerp(22, 30, smooth(u))).addScaledVector(UP, -lerp(6, 8, smooth(u)));
    const k = smooth((u - 0.3) / 0.52);
    out2.lerpVectors(lead, landAt, k);
    side.set(forward.z, 0, -forward.x).normalize();
    out2.addScaledVector(side, way * Math.sin(Math.PI * k) * 14);
    out2.y += Math.sin(Math.PI * k) * 5;
    return out2;
  };
  return {
    mid: GOLD,
    giants: true,
    pilot: true,
    outMinimum: OUT + 0.15,
    inSeconds: IN,
    out,
    arrive(seconds, close, to) {
      const u = clamp(seconds / IN, 0, 1);
      landAt.copy(to.bossyAt ?? nextPos.set(close.tx, close.ty, close.tz));
      bossyAtU(u, close, arrivePos);
      bossyAtU(Math.min(u + 0.02, 1), close, nextPos);
      arriveDir.copy(nextPos).sub(arrivePos);
      if (arriveDir.lengthSq() < 1e-6) arriveDir.set(0, 0, 1);
      arriveDir.normalize();
      // He turns to the player, waves, and stands as the island's Bossy stands (south, toward the map's camera).
      slerpDir(arriveDir, arriveDir, rideForward.set(0, 0, 1), smooth((u - 0.62) / 0.2));
      arriveBoss.bank = way * 0.2 * Math.sin(Math.PI * clamp((u - 0.25) / 0.5, 0, 1));
      arriveBoss.wave = smooth((u - 0.62) / 0.06) * (1 - smooth((u - 0.86) / 0.05));
      rideOf(u, close, arrivePose);
      orbitPose(closePose, close, 30);
      arriveForward.set(close.tx, close.ty, close.tz).sub(arrivePose.pos).normalize();
      const speed = ((Math.max(close.distance * 3.4, 210) - close.distance) * 3 * (1 - u) ** 2) / IN;
      return { pose: arrivePose, forward: arriveForward, speed, cover: 1 - smooth(u / 0.16), size: 1 - smooth((u - 0.28) / 0.34), bossy: arriveBoss, done: u >= 1 };
    },
  };
}

/** Flight 3, down the waterfall and up under the next island: the camera falls beside the old island's fall into the spray, and rises along the next one's. */
function fallFlight({ way, from, fallAt }: FlightStart): FlightRun {
  const OUT = 1.15;
  const IN = 2.7;
  const RIM_Y = -0.15;
  const eye = orbitPosition(new Vector3(), from);
  const rim = (fall: Vector3 | null, o: Orbit, outOf: Vector3, into: { fall: Vector3; outward: Vector3 }): { fall: Vector3; outward: Vector3 } => {
    // An island that names no fall: dive over the rim on the side of the map's camera, 24 m from the landmark.
    const f = into.fall;
    if (fall !== null) f.copy(fall);
    else f.set(o.tx + Math.sin(o.azimuth) * 24, -8, o.tz + Math.cos(o.azimuth) * 24);
    outOf.set(f.x - o.tx, 0, f.z - o.tz);
    if (outOf.lengthSq() < 1) outOf.set(Math.sin(o.azimuth), 0, Math.cos(o.azimuth));
    outOf.normalize();
    into.outward = outOf;
    return into;
  };
  const old = rim(fallAt, from, new Vector3(), { fall: new Vector3(), outward: new Vector3() });
  const approach = new Vector3(old.fall.x, RIM_Y + 8, old.fall.z).addScaledVector(old.outward, 22);
  const lip = new Vector3(old.fall.x, RIM_Y - 3, old.fall.z);
  const startTarget = new Vector3(from.tx, from.ty, from.tz);
  const pos = new Vector3();
  const look = new Vector3();
  const pose = makePose();
  const forward = new Vector3();
  const prev = eye.clone();
  const deep = new Vector3();
  let t = 0;
  const out = (dt: number): FlightStep => {
    t += dt;
    const w = easeInOutCubic(t / 0.55);
    if (t < 0.55) {
      pos.lerpVectors(eye, approach, w);
      look.lerpVectors(startTarget, lip, w);
    } else {
      const s = t - 0.55;
      const drop = 0.5 * 380 * s * s;
      pos.set(approach.x, approach.y - drop, approach.z).addScaledVector(old.outward, -12 * smooth(s / 0.4));
      deep.set(old.fall.x, pos.y - 22, old.fall.z);
      look.copy(lip).lerp(deep, smooth(s / 0.3));
    }
    const speed = dt > 0 ? pos.distanceTo(prev) / dt : 0;
    prev.copy(pos);
    aim(pose, pos, look, way * 6 * DEG * Math.sin(Math.PI * clamp(t / 1.6, 0, 1)));
    pose.fov = lerp(30, 66, easeInOutCubic(t / 0.95));
    forward.copy(look).sub(pos).normalize();
    return { pose, forward, speed: Math.min(speed, 320), cover: smooth((t - 1.02) / 0.26), size: 1, foam: smooth((t - 0.7) / 0.35) };
  };
  const arrivePose = makePose();
  const risePose = makePose();
  const closePose = makePose();
  const arrivePos = new Vector3();
  const arriveLook = new Vector3();
  const arriveForward = new Vector3();
  const closeAt = new Vector3();
  const outward = new Vector3();
  const entryBox = { fall: new Vector3(), outward };
  return {
    mid: MIST,
    giants: false,
    pilot: false,
    outMinimum: OUT + 0.15,
    inSeconds: IN,
    out,
    arrive(seconds, close, to) {
      const u = clamp(seconds / IN, 0, 1);
      const entry = rim(to.fallAt, close, outward, entryBox);
      const rise = easeOutCubic(clamp(u / 0.72, 0, 1));
      // The rise starts above the cloud that catches the fall's foot (y -36), so that cloud lies below the camera, never across the view.
      const y = lerp(-30, RIM_Y + 14, rise);
      arrivePos.set(entry.fall.x, y, entry.fall.z).addScaledVector(entry.outward, lerp(13, 24, smooth(u)));
      arriveLook.set(entry.fall.x, y + lerp(12, 3, smooth(u / 0.72)), entry.fall.z).lerp(closeAt.set(close.tx, close.ty, close.tz), smooth(u / 0.4));
      aim(risePose, arrivePos, arriveLook, -way * 5 * DEG * Math.sin(Math.PI * u));
      risePose.fov = lerp(66, 36, smooth(u));
      orbitPose(closePose, close, 30);
      blendPose(arrivePose, risePose, closePose, easeInOutCubic((u - 0.42) / 0.58));
      arriveForward.copy(arriveLook).sub(arrivePos).normalize();
      const speed = ((RIM_Y + 156) * 3 * (1 - rise) ** 2 * (u < 0.72 ? 1 : 0)) / (0.72 * IN);
      return { pose: arrivePose, forward: arriveForward, speed: Math.max(speed, 0), cover: 1 - smooth(u / 0.1), size: 1 - smooth((u - 0.28) / 0.34), foam: 1 - smooth(u / 0.2), done: u >= 1 };
    },
  };
}

export function beginFlight(kind: MapFlight, start: FlightStart): FlightRun {
  switch (kind) {
    case 2:
      return bossyFlight(start);
    case 3:
      return fallFlight(start);
    default:
      return cloudsFlight(start);
  }
}
