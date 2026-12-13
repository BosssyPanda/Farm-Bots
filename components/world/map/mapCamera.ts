/**
 * The World Map camera (brief step 3), pure. One fixed pose per viewport: looking due north at a fixed
 * tilt, as close as it can be while every island's footprint (anchor ± radius) and every DOM label box
 * stays 16 px inside the viewport, centred on the content. The pose is solved from the viewport, never
 * hard-coded; mapAnchors projects with exactly the pose the canvas gets, so [ui]'s labels sit on the islands.
 *
 * Ground frame: x runs east, z runs south, the plateau tops are y = 0. For a camera at
 * target + d·(0, sin t, cos t) looking at the target, a point P with Δ = P - target sits at camera
 * x = Δx, camera y = Δy·cos t - Δz·sin t and depth d - Δy·sin t - Δz·cos t (three.js lookAt basis).
 */
import { CAMERA_FOV_DEG, type Vec3 } from "@/components/world/camera/frame";
import { listIslands, type IslandId } from "@/components/world/islands/registry";

export interface Viewport {
  readonly width: number;
  readonly height: number;
}

export interface ScreenAnchor {
  readonly x: number;
  readonly y: number;
  readonly visible: boolean;
}

type MapPose = { position: Vec3; target: Vec3; fov: number };

/** [ui]'s label box around each anchor, CSS px: centred across the anchor, its top 16 px above it. */
export const MAP_LABEL_BOX = Object.freeze({ width: 148, height: 64, top: -16 } as const);
export const MAP_EDGE_SPARE_PX = 16;
/** The map camera's angle above the ground plane. */
export const MAP_TILT_DEG = 35;
export const MAP_CAMERA_NEAR_M = 5;
export const MAP_CAMERA_FAR_M = 2400;

const DEG_TO_RAD = Math.PI / 180;
const SIN_TILT = Math.sin(MAP_TILT_DEG * DEG_TO_RAD);
const COS_TILT = Math.cos(MAP_TILT_DEG * DEG_TO_RAD);
const FOOTPRINT_SAMPLES = 16;
/** Bisection steps: each halves the interval, so 48 steps resolve a 2 km range to well under a micrometre. */
const SEARCH_STEPS = 48;
const FIRST_DISTANCE_M = 40;
const MAX_DISTANCE_M = 4000;
/** How far past the islands the target may move while centring. */
const TARGET_SLACK_M = 60;
/** Solving a hair inside the 16 px keeps rounding in the canvas pose from crossing the line. */
const SOLVE_SPARE_PX = MAP_EDGE_SPARE_PX + 0.01;
const POSE_CACHE_SIZE = 4;
/** A pose whose camera sits further east or west of its target than this is turned, not due north. */
const NORTH_TOLERANCE_M = 1e-9;

interface GroundPoint {
  readonly x: number;
  readonly z: number;
}

/** A pose reduced to what the projection needs. */
interface Frame {
  readonly targetX: number;
  readonly targetY: number;
  readonly targetZ: number;
  readonly distance: number;
  readonly sin: number;
  readonly cos: number;
  readonly halfFovTan: number;
  readonly width: number;
  readonly height: number;
}

interface Projected {
  readonly x: number;
  readonly y: number;
  readonly depth: number;
}

interface Extent {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

const ISLANDS = listIslands();
const ANCHORS: ReadonlyArray<GroundPoint> = ISLANDS.map((island) => island.world.anchor);
const FOOTPRINT: ReadonlyArray<GroundPoint> = ISLANDS.flatMap((island) =>
  Array.from({ length: FOOTPRINT_SAMPLES }, (_, sample) => {
    const angle = (sample / FOOTPRINT_SAMPLES) * Math.PI * 2;
    return { x: island.world.anchor.x + island.world.radius * Math.cos(angle), z: island.world.anchor.z + island.world.radius * Math.sin(angle) };
  }),
);
const BOUNDS = {
  west: Math.min(...FOOTPRINT.map((point) => point.x)) - TARGET_SLACK_M,
  east: Math.max(...FOOTPRINT.map((point) => point.x)) + TARGET_SLACK_M,
  north: Math.min(...FOOTPRINT.map((point) => point.z)) - TARGET_SLACK_M,
  south: Math.max(...FOOTPRINT.map((point) => point.z)) + TARGET_SLACK_M,
};

function project(frame: Frame, x: number, y: number, z: number): Projected {
  const dx = x - frame.targetX;
  const dy = y - frame.targetY;
  const dz = z - frame.targetZ;
  const depth = frame.distance - dy * frame.sin - dz * frame.cos;
  const scale = depth * frame.halfFovTan;
  const cameraY = dy * frame.cos - dz * frame.sin;
  return {
    x: ((dx / (scale * (frame.width / frame.height)) + 1) / 2) * frame.width,
    y: ((1 - cameraY / scale) / 2) * frame.height,
    depth,
  };
}

function checkViewport(viewport: Viewport): void {
  const { width, height } = viewport;
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new RangeError(`viewport ${width} x ${height} must have a positive, finite width and height`);
  }
}

function frameOf(pose: MapPose, viewport: Viewport): Frame {
  const offsetX = pose.position.x - pose.target.x;
  const offsetY = pose.position.y - pose.target.y;
  const offsetZ = pose.position.z - pose.target.z;
  if (Math.abs(offsetX) > NORTH_TOLERANCE_M) throw new RangeError("the World Map camera looks due north; this pose is turned");
  const distance = Math.hypot(offsetY, offsetZ);
  return {
    targetX: pose.target.x,
    targetY: pose.target.y,
    targetZ: pose.target.z,
    distance,
    sin: offsetY / distance,
    cos: offsetZ / distance,
    halfFovTan: Math.tan((pose.fov * DEG_TO_RAD) / 2),
    width: viewport.width,
    height: viewport.height,
  };
}

/** A world point on screen, CSS px from the viewport's top-left; behind the camera it has no position. */
export function projectToViewport(pose: MapPose, viewport: Viewport, point: Vec3): ScreenAnchor {
  checkViewport(viewport);
  const screen = project(frameOf(pose, viewport), point.x, point.y, point.z);
  if (screen.depth <= 0) return { x: Number.NaN, y: Number.NaN, visible: false };
  const inside = screen.x >= 0 && screen.x <= viewport.width && screen.y >= 0 && screen.y <= viewport.height;
  const inRange = screen.depth > MAP_CAMERA_NEAR_M && screen.depth < MAP_CAMERA_FAR_M;
  return { x: screen.x, y: screen.y, visible: inside && inRange };
}

const HALF_FOV_TAN = Math.tan((CAMERA_FOV_DEG * DEG_TO_RAD) / 2);

function solveFrame(viewport: Viewport, distance: number, targetX: number, targetZ: number): Frame {
  return { targetX, targetY: 0, targetZ, distance, sin: SIN_TILT, cos: COS_TILT, halfFovTan: HALF_FOV_TAN, width: viewport.width, height: viewport.height };
}

/** The screen box around every footprint and label, or null when part of it falls behind the near plane. */
function extentOf(frame: Frame): Extent | null {
  // Local accumulators: this runs tens of thousands of times per solve, so it allocates nothing per point.
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  for (const point of FOOTPRINT) {
    const screen = project(frame, point.x, 0, point.z);
    if (screen.depth <= MAP_CAMERA_NEAR_M) return null;
    left = Math.min(left, screen.x);
    right = Math.max(right, screen.x);
    top = Math.min(top, screen.y);
    bottom = Math.max(bottom, screen.y);
  }
  for (const anchor of ANCHORS) {
    const screen = project(frame, anchor.x, 0, anchor.z);
    left = Math.min(left, screen.x - MAP_LABEL_BOX.width / 2);
    right = Math.max(right, screen.x + MAP_LABEL_BOX.width / 2);
    top = Math.min(top, screen.y + MAP_LABEL_BOX.top);
    bottom = Math.max(bottom, screen.y + MAP_LABEL_BOX.top + MAP_LABEL_BOX.height);
  }
  return { left, right, top, bottom };
}

/** Bisects for where `excess` turns from positive to not; it must fall as the value rises. Returns the bracket. */
function bisect(low: number, high: number, excess: (value: number) => number): { readonly below: number; readonly above: number } {
  let below = low;
  let above = high;
  for (let step = 0; step < SEARCH_STEPS; step += 1) {
    const middle = (below + above) / 2;
    if (excess(middle) > 0) below = middle;
    else above = middle;
  }
  return { below, above };
}

const middleOf = (bracket: { readonly below: number; readonly above: number }): number => (bracket.below + bracket.above) / 2;

/** The target that centres the content at this distance: equal top and bottom, then equal left and right margins. */
function centred(viewport: Viewport, distance: number): { readonly frame: Frame; readonly extent: Extent | null } {
  // Moving the target south lifts every point on screen; a target too far north puts content behind the camera.
  const targetZ = middleOf(
    bisect(BOUNDS.north, BOUNDS.south, (z) => {
      const extent = extentOf(solveFrame(viewport, distance, 0, z));
      return extent === null ? Infinity : extent.top - (viewport.height - extent.bottom);
    }),
  );
  // Moving the target east shifts every point left; x leaves depth untouched, so it cannot spoil the vertical fit.
  const targetX = middleOf(
    bisect(BOUNDS.west, BOUNDS.east, (x) => {
      const extent = extentOf(solveFrame(viewport, distance, x, targetZ));
      return extent === null ? Infinity : extent.left - (viewport.width - extent.right);
    }),
  );
  const frame = solveFrame(viewport, distance, targetX, targetZ);
  return { frame, extent: extentOf(frame) };
}

function fits(viewport: Viewport, distance: number): boolean {
  const { extent } = centred(viewport, distance);
  if (extent === null) return false;
  return extent.right - extent.left <= viewport.width - 2 * SOLVE_SPARE_PX && extent.bottom - extent.top <= viewport.height - 2 * SOLVE_SPARE_PX;
}

/** The closest distance that fits (the bracket's feasible end), centred, as a frozen pose. */
function solvePose(viewport: Viewport): MapPose {
  let near = 0;
  let far = FIRST_DISTANCE_M;
  while (!fits(viewport, far)) {
    near = far;
    far *= 2;
    if (far > MAX_DISTANCE_M) throw new RangeError(`a ${viewport.width} x ${viewport.height} viewport is too small for the World Map`);
  }
  const distance = bisect(near, far, (d) => (fits(viewport, d) ? -1 : 1)).above;
  const { frame } = centred(viewport, distance);
  return Object.freeze({
    position: Object.freeze({ x: frame.targetX, y: distance * SIN_TILT, z: frame.targetZ + distance * COS_TILT }),
    target: Object.freeze({ x: frame.targetX, y: 0, z: frame.targetZ }),
    fov: CAMERA_FOV_DEG,
  });
}

const poseCache = new Map<string, MapPose>();

/** The map's fixed camera for this viewport (CSS px). Recompute on resize; there are no orbit controls. */
export function mapCameraPose(viewport: Viewport): { position: Vec3; target: Vec3; fov: number } {
  checkViewport(viewport);
  const key = `${viewport.width}x${viewport.height}`;
  const cached = poseCache.get(key);
  if (cached !== undefined) return cached;
  const pose = solvePose({ width: viewport.width, height: viewport.height });
  if (poseCache.size >= POSE_CACHE_SIZE) poseCache.delete(poseCache.keys().next().value ?? key);
  poseCache.set(key, pose);
  return pose;
}

/** Every island's anchor on screen, projected with exactly the pose mapCameraPose gives the canvas. */
export function mapAnchors(viewport: Viewport): Readonly<Record<IslandId, ScreenAnchor>> {
  const pose = mapCameraPose(viewport);
  const entries = ISLANDS.map((island) => [island.id, projectToViewport(pose, viewport, { x: island.world.anchor.x, y: 0, z: island.world.anchor.z })]);
  return Object.freeze(Object.fromEntries(entries)) as Readonly<Record<IslandId, ScreenAnchor>>;
}
