/**
 * The close view of an island, fitted to the island's own size (brief B): from the points of its land and landmark
 * (taken once from the built scene) the camera's distance, height of its target and elevation are searched so that
 * the land spans 85 to 94 % of the window's width, nothing of the land or the landmark is cut at any edge, and the
 * grass and the buildings end above the signs' strip at the bottom (only rock and sky behind the signs).
 * Pure maths over points, with a collector for the scene; the picture tools measure the result with the real camera.
 */
import { Box3, Vector3, type BufferAttribute, type Mesh, type Object3D, type PerspectiveCamera, type Scene } from "three";
import type { RigPose } from "@/components/world/blocky/shared/camera.mjs";
import { DEG, clamp, type Orbit } from "./camPose";
import { MAP_ELEVATION, SIGN_AREA_PX, SKY_BAND_PX } from "./mapCam";

/** The camera's vertical lens on the map (mapDirector RIG_FOV). */
const FOV = 30 * DEG;
const TAN_HALF = Math.tan(FOV / 2);
/** Land (grass level and above) reaches from this height down to here; rock lies under it. */
const LAND_FLOOR = -1;
const ANGLE_BINS = 120;
const HEIGHT_BINS = 80;
const SIDE_MARGIN_PX = 14;
const TOP_MARGIN_PX = 24;
/** The land's share of the window width: wanted between 0.85 and 0.94. */
export const FILL = Object.freeze({ min: 0.85, max: 0.94 });

export interface FitPoints {
  /** x, y, z triples in world metres: the silhouette points of the land and the landmark (y at or above LAND_FLOOR). */
  readonly land: Float32Array;
  /** The same for the whole island with its rock. */
  readonly all: Float32Array;
  /** The land without the top tenth of its landmark's height. */
  readonly landNoTip: Float32Array;
  readonly count: number;
}

const tmp = new Vector3();

/** Reduces every vertex of the island to its widest point in each (angle, height) bin round the island's middle, plus the highest ones. */
export function collectFitPoints(scene: Scene): FitPoints | null {
  const land = scene.getObjectByName("island");
  if (land === undefined) return null;
  land.updateWorldMatrix(true, true);
  const meshes: Mesh[] = [];
  land.traverse((o: Object3D) => {
    const mesh = o as Mesh;
    if (mesh.isMesh === true && mesh.visible && (mesh.geometry.getAttribute("position") as BufferAttribute | undefined) !== undefined && !mesh.userData.noPick) meshes.push(mesh);
  });
  if (meshes.length === 0) return null;
  const box = new Box3();
  for (const mesh of meshes) {
    mesh.geometry.computeBoundingBox();
    const b = mesh.geometry.boundingBox;
    if (b !== null) box.union(b.clone().applyMatrix4(mesh.matrixWorld));
  }
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  const y0 = box.min.y;
  const dy = Math.max(1e-3, box.max.y - box.min.y);
  const keepLand = new Float32Array(ANGLE_BINS * HEIGHT_BINS * 3);
  const radLand = new Float32Array(ANGLE_BINS * HEIGHT_BINS).fill(-1);
  const keepAll = new Float32Array(ANGLE_BINS * HEIGHT_BINS * 3);
  const radAll = new Float32Array(ANGLE_BINS * HEIGHT_BINS).fill(-1);
  const top: number[] = [];
  let topMin = -Infinity;
  for (const mesh of meshes) {
    const position = mesh.geometry.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < position.count; i += 1) {
      tmp.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      const rx = tmp.x - cx;
      const rz = tmp.z - cz;
      const r = rx * rx + rz * rz;
      const a = Math.min(ANGLE_BINS - 1, Math.floor(((Math.atan2(rz, rx) + Math.PI) / (2 * Math.PI)) * ANGLE_BINS));
      const h = Math.min(HEIGHT_BINS - 1, Math.floor(((tmp.y - y0) / dy) * HEIGHT_BINS));
      const slot = a * HEIGHT_BINS + h;
      if (r > radAll[slot]) {
        radAll[slot] = r;
        keepAll.set([tmp.x, tmp.y, tmp.z], slot * 3);
      }
      if (tmp.y >= LAND_FLOOR && r > radLand[slot]) {
        radLand[slot] = r;
        keepLand.set([tmp.x, tmp.y, tmp.z], slot * 3);
      }
      if (tmp.y > topMin) {
        top.push(tmp.x, tmp.y, tmp.z);
        if (top.length > 3 * 64) {
          // Keep the 32 highest: drop the lowest half.
          const rows: number[][] = [];
          for (let k = 0; k < top.length; k += 3) rows.push([top[k] as number, top[k + 1] as number, top[k + 2] as number]);
          rows.sort((p, q) => (q[1] as number) - (p[1] as number));
          rows.length = 32;
          top.length = 0;
          for (const row of rows) top.push(...(row as number[]));
          topMin = rows[31]?.[1] ?? -Infinity;
        }
      }
    }
  }
  const pick = (keep: Float32Array, rad: Float32Array, extra: number[]): Float32Array => {
    const out: number[] = [];
    for (let s = 0; s < rad.length; s += 1) if ((rad[s] as number) >= 0) out.push(keep[s * 3] as number, keep[s * 3 + 1] as number, keep[s * 3 + 2] as number);
    out.push(...extra);
    return Float32Array.from(out);
  };
  const landPts = pick(keepLand, radLand, top);
  const allPts = pick(keepAll, radAll, top);
  let topAt = -Infinity;
  for (let k = 1; k < landPts.length; k += 3) topAt = Math.max(topAt, landPts[k] as number);
  const tipFrom = topAt - TIP_SHARE * Math.max(1, topAt - LAND_FLOOR);
  const noTip: number[] = [];
  for (let k = 0; k < landPts.length; k += 3) if ((landPts[k + 1] as number) <= tipFrom) noTip.push(landPts[k] as number, landPts[k + 1] as number, landPts[k + 2] as number);
  return { land: landPts, all: allPts, landNoTip: Float32Array.from(noTip), count: landPts.length / 3 };
}

export interface Screen {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const SCREEN: Screen = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
const right = new Vector3();
const upv = new Vector3();
const fwd = new Vector3();
const eye = new Vector3();
const UP = new Vector3(0, 1, 0);

/** Where the points land on a W x H window for a camera on this orbit (distance, azimuth, elevation round the target). */
export function projectBounds(points: Float32Array, o: Orbit, width: number, height: number, out: Screen = SCREEN): Screen {
  const ce = Math.cos(o.elevation);
  eye.set(o.tx + o.distance * Math.sin(o.azimuth) * ce, o.ty + o.distance * Math.sin(o.elevation), o.tz + o.distance * Math.cos(o.azimuth) * ce);
  fwd.set(o.tx - eye.x, o.ty - eye.y, o.tz - eye.z).normalize();
  right.crossVectors(fwd, UP).normalize();
  upv.crossVectors(right, fwd);
  const aspect = width / height;
  out.minX = out.minY = Infinity;
  out.maxX = out.maxY = -Infinity;
  for (let i = 0; i < points.length; i += 3) {
    const x = (points[i] as number) - eye.x;
    const y = (points[i + 1] as number) - eye.y;
    const z = (points[i + 2] as number) - eye.z;
    const depth = x * fwd.x + y * fwd.y + z * fwd.z;
    if (depth < 0.5) continue;
    const sx = (x * right.x + y * right.y + z * right.z) / (depth * TAN_HALF * aspect);
    const sy = (x * upv.x + y * upv.y + z * upv.z) / (depth * TAN_HALF);
    const px = ((sx + 1) / 2) * width;
    // The rig slides the picture up by half of what the signs cover (its view offset), so the target sits in the middle of the free band.
    const py = ((1 - sy) / 2) * height - (SIGN_AREA_PX - SKY_BAND_PX) / 2;
    if (px < out.minX) out.minX = px;
    if (px > out.maxX) out.maxX = px;
    if (py < out.minY) out.minY = py;
    if (py > out.maxY) out.maxY = py;
  }
  return out;
}

export interface FitResult {
  readonly orbit: Orbit;
  /** The land's share of the window width at this orbit. */
  readonly fill: number;
  /** The tip of a tall landmark leaves the picture at the top (the top tenth of its height): only when the width stays under 65 % otherwise. */
  readonly tipCut: boolean;
}

const probe: Orbit = { tx: 0, ty: 0, tz: 0, distance: 0, azimuth: 0, elevation: 0 };
/** The grass's front edge may come down to the top of the big name sign (170 px above the bottom, about 730 of 900). */
const FRONT_EDGE_FROM_BOTTOM_PX = 170;
/** Elevation of the close view: the island's own hero angle, never lower than this (the field and the animals must be seen from above). */
export const MIN_ELEVATION = 18 * DEG;
const TIP_SHARE = 0.1;

/** The rock does not count: only the land (grass level and above) and its landmark must stand inside the picture. */
function place(points: FitPoints, hero: RigPose, distance: number, elevation: number, width: number, height: number, tipCut: boolean, topY: number): { orbit: Orbit; fits: boolean; fill: number } {
  probe.tx = hero.tx;
  probe.tz = hero.tz;
  probe.ty = hero.ty;
  probe.distance = distance;
  probe.azimuth = hero.azimuth;
  probe.elevation = elevation;
  // The top band stays sky for the daily goal's arc and sun (dailySun.ts): the land and its landmark are framed below it.
  const freeTop = Math.max(TOP_MARGIN_PX, SKY_BAND_PX);
  const freeBottom = height - FRONT_EDGE_FROM_BOTTOM_PX;
  const sample = tipCut ? points.landNoTip : points.land;
  void topY;
  for (let pass = 0; pass < 4; pass += 1) {
    const land = projectBounds(sample, probe, width, height);
    const shiftPx = (freeTop + freeBottom) / 2 - (land.minY + land.maxY) / 2;
    probe.ty += shiftPx / (height / (2 * distance * TAN_HALF));
  }
  const land = projectBounds(sample, probe, width, height);
  const fill = (land.maxX - land.minX) / width;
  const fits = land.minY >= freeTop - 1 && land.maxY <= freeBottom + 1 && land.minX >= SIDE_MARGIN_PX && land.maxX <= width - SIDE_MARGIN_PX && fill <= FILL.max + 1e-3;
  return { orbit: { ...probe }, fits, fill };
}

/** The nearest distance (bisection; nearer is never easier) at which the land and landmark fit. */
function nearest(points: FitPoints, hero: RigPose, elevation: number, width: number, height: number, tipCut: boolean): { orbit: Orbit; fits: boolean; fill: number } {
  let lo = 12;
  let hi = 900;
  let best = place(points, hero, hi, elevation, width, height, tipCut, 0);
  for (let i = 0; i < 28; i += 1) {
    const mid = (lo + hi) / 2;
    const at = place(points, hero, mid, elevation, width, height, tipCut, 0);
    if (at.fits) {
      hi = mid;
      best = at;
    } else lo = mid;
  }
  return best;
}

/** The close view for this window: the hero view's side and (at least 18 degrees) elevation, as near as the land and landmark allow. */
export function fitClose(points: FitPoints, hero: RigPose, width: number, height: number): FitResult {
  const elevation = clamp(Math.max(hero.elevation, MIN_ELEVATION), MAP_ELEVATION.min, MAP_ELEVATION.max);
  const whole = nearest(points, hero, elevation, width, height, false);
  // A tall landmark's tip no longer leaves the picture at the top: the sky band above is kept clear of every island.
  if (SKY_BAND_PX > 0 || whole.fill >= 0.65) return { orbit: whole.orbit, fill: whole.fill, tipCut: false };
  const cut = nearest(points, hero, elevation, width, height, true);
  return cut.fill > whole.fill ? { orbit: cut.orbit, fill: cut.fill, tipCut: true } : { orbit: whole.orbit, fill: whole.fill, tipCut: false };
}

export interface Measured {
  readonly width: number;
  readonly height: number;
  /** Pixels on the window of the land (grass level and above) and of the whole island, from every vertex through the real camera. */
  readonly land: Screen;
  readonly all: Screen;
  /** The land's share of the window's width. */
  readonly fill: number;
  /** Where the bottom of the grass and buildings stands against the signs' strip (negative: it reaches into the strip). */
  readonly clearOfSigns: number;
  readonly predicted?: Screen;
  readonly orbit?: Orbit;
  readonly points?: number;
}

/** The picture tools' measure: every vertex of the island through the camera as it stands now (not the solver's points). */
export function measureIsland(scene: Scene, camera: PerspectiveCamera, width: number, height: number): Measured | null {
  const land = scene.getObjectByName("island");
  if (land === undefined) return null;
  land.updateWorldMatrix(true, true);
  camera.updateMatrixWorld();
  const landB: Screen = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  const allB: Screen = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  const v = new Vector3();
  land.traverse((o: Object3D) => {
    const mesh = o as Mesh;
    if (mesh.isMesh !== true || !mesh.visible || mesh.userData.noPick) return;
    const position = mesh.geometry.getAttribute("position") as BufferAttribute | undefined;
    if (position === undefined) return;
    for (let i = 0; i < position.count; i += 1) {
      v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      const isLand = v.y >= LAND_FLOOR;
      v.project(camera);
      if (v.z > 1) continue;
      const px = ((v.x + 1) / 2) * width;
      const py = ((1 - v.y) / 2) * height;
      for (const b of isLand ? [landB, allB] : [allB]) {
        if (px < b.minX) b.minX = px;
        if (px > b.maxX) b.maxX = px;
        if (py < b.minY) b.minY = py;
        if (py > b.maxY) b.maxY = py;
      }
    }
  });
  return { width, height, land: landB, all: allB, fill: (landB.maxX - landB.minX) / width, clearOfSigns: height - SIGN_AREA_PX - landB.maxY };
}
