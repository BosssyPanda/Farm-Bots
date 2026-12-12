// @vitest-environment node
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { NO_INSETS, insetViewOffset, visibleViewport, type WorldInsets } from "@/components/world/stage/insets";

const FOV_DEG = 30;
const SIZE = { width: 1440, height: 900 };
const DOCKED: WorldInsets = { top: 56, right: 420, bottom: 120, left: 360 };

/** A camera at a fixed pose looking at the origin, as both the stage and a plain canvas would place it. */
function placedCamera(aspect: number): PerspectiveCamera {
  const camera = new PerspectiveCamera(FOV_DEG, aspect, 0.5, 400);
  camera.position.set(3, 18, 24);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}

/** Where a world point lands, in CSS pixels from the canvas's top-left. */
function pixelOf(camera: PerspectiveCamera, size: { readonly width: number; readonly height: number }, point: Vector3): readonly [number, number] {
  const ndc = point.clone().project(camera);
  return [((ndc.x + 1) / 2) * size.width, ((1 - ndc.y) / 2) * size.height];
}

describe("visibleViewport", () => {
  it("is the canvas minus the docked panels", () => {
    expect(visibleViewport(SIZE, NO_INSETS)).toEqual(SIZE);
    expect(visibleViewport(SIZE, DOCKED)).toEqual({ width: 660, height: 724 });
  });

  it("is null while the canvas is unmeasured or the panels cover it all", () => {
    expect(visibleViewport({ width: 0, height: 0 }, NO_INSETS)).toBeNull();
    expect(visibleViewport(SIZE, { ...NO_INSETS, left: 800, right: 640 })).toBeNull();
  });

  it("refuses a negative or non-finite inset", () => {
    expect(() => visibleViewport(SIZE, { ...NO_INSETS, left: -1 })).toThrow("the left inset -1 must be a finite number of at least 0 px");
    expect(() => visibleViewport(SIZE, { ...NO_INSETS, top: Number.NaN })).toThrow(RangeError);
  });
});

describe("insetViewOffset", () => {
  it("clears the offset when nothing is docked", () => {
    expect(insetViewOffset(SIZE, NO_INSETS)).toBeNull();
  });

  it("puts the camera's aim at the centre of the visible area", () => {
    const camera = placedCamera(SIZE.width / SIZE.height);
    const offset = insetViewOffset(SIZE, DOCKED);
    if (offset === null) throw new Error("expected an offset");
    camera.setViewOffset(offset.fullWidth, offset.fullHeight, offset.offsetX, offset.offsetY, offset.width, offset.height);
    camera.updateProjectionMatrix();
    const [x, y] = pixelOf(camera, SIZE, new Vector3(0, 0, 0));
    expect(x).toBeCloseTo(DOCKED.left + 660 / 2, 6);
    expect(y).toBeCloseTo(DOCKED.top + 724 / 2, 6);
  });

  it("draws what a camera framed for the visible area draws on a canvas that size, moved to where it sits", () => {
    const visible = { width: 660, height: 724 };
    const plain = placedCamera(visible.width / visible.height);
    const staged = placedCamera(SIZE.width / SIZE.height);
    const offset = insetViewOffset(SIZE, DOCKED);
    if (offset === null) throw new Error("expected an offset");
    staged.setViewOffset(offset.fullWidth, offset.fullHeight, offset.offsetX, offset.offsetY, offset.width, offset.height);
    staged.updateProjectionMatrix();
    for (const point of [new Vector3(-5.5, 0, -5), new Vector3(6.5, 0.08, 3), new Vector3(0, 1.1, 0), new Vector3(-9, 0, 8)]) {
      const [plainX, plainY] = pixelOf(plain, visible, point);
      const [stagedX, stagedY] = pixelOf(staged, SIZE, point);
      expect(stagedX).toBeCloseTo(plainX + DOCKED.left, 6);
      expect(stagedY).toBeCloseTo(plainY + DOCKED.top, 6);
    }
  });

  it("is the identity offset in the limit of zero insets on one side only", () => {
    const offset = insetViewOffset(SIZE, { ...NO_INSETS, left: 1e-9 });
    expect(offset?.fullWidth).toBeCloseTo(SIZE.width, 6);
    expect(offset?.fullHeight).toBe(SIZE.height);
    expect(offset?.offsetX).toBeCloseTo(0, 6);
    expect(offset?.offsetY).toBeCloseTo(0, 9);
  });
});
