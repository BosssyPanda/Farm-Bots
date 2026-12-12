// @vitest-environment node
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import {
  CAMERA_FOV_DEG,
  FRAME_BORDER_M,
  HOME_TILT_DEG,
  MAX_DISTANCE_M,
  MAX_TILT_DEG,
  MIN_DISTANCE_M,
  MIN_TILT_DEG,
  borderedRect,
  clampDistance,
  clampTilt,
  homePose,
  tiltToPolar,
  type CameraPose,
  type GroundRect,
} from "@/components/world/camera/frame";

const DEG = Math.PI / 180;
const FIELD: GroundRect = { centerX: 0.5, centerZ: -1, width: 12, depth: 8 };

/** Projects the rectangle's corners with a real three.js camera at the pose: an independent check of the math. */
function cornersInNdc(pose: CameraPose, rect: GroundRect, aspect: number): Vector3[] {
  const camera = new PerspectiveCamera(CAMERA_FOV_DEG, aspect, 0.1, 500);
  camera.position.set(pose.position.x, pose.position.y, pose.position.z);
  camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
  camera.updateMatrixWorld(true);
  const halfW = rect.width / 2;
  const halfD = rect.depth / 2;
  return [
    [-halfW, -halfD],
    [halfW, -halfD],
    [-halfW, halfD],
    [halfW, halfD],
  ].map(([dx, dz]) => new Vector3(rect.centerX + dx, 0, rect.centerZ + dz).project(camera));
}

describe("camera framing constants", () => {
  it("uses the ruled values: FOV 30°, Home tilt 50°, tilt 25-65°, distance 12-42 m, 1 m border", () => {
    expect([CAMERA_FOV_DEG, HOME_TILT_DEG, MIN_TILT_DEG, MAX_TILT_DEG]).toEqual([30, 50, 25, 65]);
    expect([MIN_DISTANCE_M, MAX_DISTANCE_M, FRAME_BORDER_M]).toEqual([12, 42, 1]);
  });

  it("turns tilt above the ground into camera-controls' polar angle from straight up", () => {
    expect(tiltToPolar(50)).toBeCloseTo(40 * DEG, 12);
    expect(tiltToPolar(65)).toBeCloseTo(25 * DEG, 12);
    expect(tiltToPolar(25)).toBeCloseTo(65 * DEG, 12);
  });

  it("clamps tilt and distance to the ruled ranges", () => {
    expect([clampTilt(10), clampTilt(50), clampTilt(80)]).toEqual([25, 50, 65]);
    expect([clampDistance(3), clampDistance(20), clampDistance(90)]).toEqual([12, 20, 42]);
  });
});

describe("homePose", () => {
  it("adds the 1 m border on every side", () => {
    expect(borderedRect(FIELD, FRAME_BORDER_M)).toEqual({ centerX: 0.5, centerZ: -1, width: 14, depth: 10 });
  });

  it.each([16 / 9, 4 / 3, 21 / 9, 1])("fits the field plus 1 m inside the view at aspect %f, touching an edge", (aspect) => {
    const pose = homePose(FIELD, aspect);
    const corners = cornersInNdc(pose, borderedRect(FIELD, FRAME_BORDER_M), aspect);
    const extent = Math.max(...corners.flatMap((corner) => [Math.abs(corner.x), Math.abs(corner.y)]));
    expect(extent).toBeLessThanOrEqual(1 + 1e-9);
    expect(extent).toBeCloseTo(1, 6);
  });

  it("stands south of the field, looking north at a 50° tilt", () => {
    const pose = homePose(FIELD, 16 / 9);
    expect(pose.target).toEqual({ x: 0.5, y: 0, z: -1 });
    expect(pose.position.x).toBeCloseTo(0.5, 12);
    expect(pose.position.z).toBeGreaterThan(pose.target.z);
    const tilt = Math.atan2(pose.position.y - pose.target.y, pose.position.z - pose.target.z);
    expect(tilt).toBeCloseTo(HOME_TILT_DEG * DEG, 12);
    expect(pose.distance).toBeCloseTo(17.91, 2);
  });

  it("keeps the distance within 12-42 m for very small and very large fields", () => {
    expect(homePose({ centerX: 0, centerZ: 0, width: 1, depth: 1 }, 16 / 9).distance).toBe(MIN_DISTANCE_M);
    expect(homePose({ centerX: 0, centerZ: 0, width: 80, depth: 80 }, 16 / 9).distance).toBe(MAX_DISTANCE_M);
  });

  it("rejects an aspect that is not a positive number", () => {
    expect(() => homePose(FIELD, 0)).toThrow(RangeError);
    expect(() => homePose(FIELD, Number.NaN)).toThrow(RangeError);
  });
});
