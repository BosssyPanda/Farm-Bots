// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createSceneActivity, createSceneBridge } from "@/components/world/scene/sceneBridge";

describe("createSceneActivity", () => {
  it("starts still and reports what the scene parts set", () => {
    const activity = createSceneActivity();
    expect(activity.read()).toEqual({ bossyMoving: false, cameraMoving: false, liftMoving: false, ambient: false });
    activity.setBossyMoving(true);
    activity.setCameraMoving(true);
    activity.setLiftMoving(true);
    activity.setAmbient(true);
    expect(activity.read()).toEqual({ bossyMoving: true, cameraMoving: true, liftMoving: true, ambient: true });
    activity.setCameraMoving(false);
    expect(activity.read().cameraMoving).toBe(false);
  });

  it("keeps each scene's activity apart", () => {
    const first = createSceneActivity();
    const second = createSceneActivity();
    first.setBossyMoving(true);
    expect(second.read().bossyMoving).toBe(false);
  });
});

describe("createSceneBridge", () => {
  it("has no camera and no projector until the canvas provides them", () => {
    const bridge = createSceneBridge();
    expect(bridge.camera()).toBeNull();
    expect(bridge.project(0, 0)).toBeNull();
  });

  it("hands the canvas's camera commands and projector to the DOM side, and drops them on unmount", () => {
    const bridge = createSceneBridge();
    const home = vi.fn();
    const focusBossy = vi.fn();
    bridge.setCamera({ home, focusBossy });
    bridge.setProjector((x, z) => ({ x: x * 10, y: z * 10 }));
    bridge.camera()?.home();
    bridge.camera()?.focusBossy();
    expect(home).toHaveBeenCalledTimes(1);
    expect(focusBossy).toHaveBeenCalledTimes(1);
    expect(bridge.project(1, 2)).toEqual({ x: 10, y: 20 });
    bridge.setCamera(null);
    bridge.setProjector(null);
    expect(bridge.camera()).toBeNull();
    expect(bridge.project(1, 2)).toBeNull();
  });
});
