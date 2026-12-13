// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HOME_FIELD } from "@/components/world/islands/home-farm/layout";
import { createSceneBridge } from "@/components/world/scene/sceneBridge";
import { handleSceneKey, type SceneKeyContext } from "@/components/world/scene/sceneKeys";
import { clearSelection, useSelectionStore } from "@/lib/stores/selection";

function setup(): { context: SceneKeyContext; home: () => void; focusBossy: () => void; pin: () => void } {
  const bridge = createSceneBridge();
  bridge.setProjector((x, z) => ({ x: x * 10, y: z * 10 }));
  const home = vi.fn();
  const focusBossy = vi.fn();
  bridge.setCamera({ home, focusBossy });
  const pin = vi.fn();
  return { context: { placement: HOME_FIELD, bridge, pin }, home, focusBossy, pin };
}

const hovered = () => useSelectionStore.getState().hoveredTile;

describe("handleSceneKey", () => {
  beforeEach(() => clearSelection());

  it("puts the cursor on tile (0, 0) at the first arrow, then moves it; the tooltip goes to the tile's screen point", () => {
    const { context } = setup();
    expect(handleSceneKey("ArrowDown", context)).toBe(true);
    expect(hovered()).toEqual({ x: 0, y: 0, screenX: -50, screenY: -45 });
    expect(handleSceneKey("ArrowRight", context)).toBe(true);
    expect(hovered()).toEqual({ x: 1, y: 0, screenX: -40, screenY: -45 });
  });

  it("pins the tile under the cursor on Enter, and pins nothing without a cursor", () => {
    const { context, pin } = setup();
    expect(handleSceneKey("Enter", context)).toBe(true);
    expect(pin).not.toHaveBeenCalled();
    handleSceneKey("ArrowRight", context);
    handleSceneKey("Enter", context);
    expect(pin).toHaveBeenCalledWith({ x: 0, y: 0 });
  });

  it("sends F to focus Bossy and Home to the Home view", () => {
    const { context, home, focusBossy } = setup();
    expect(handleSceneKey("f", context)).toBe(true);
    expect(handleSceneKey("F", context)).toBe(true);
    expect(handleSceneKey("Home", context)).toBe(true);
    expect(focusBossy).toHaveBeenCalledTimes(2);
    expect(home).toHaveBeenCalledTimes(1);
  });

  it("leaves every other key to the page", () => {
    const { context } = setup();
    for (const key of ["a", "Tab", "Escape", " "]) expect(handleSceneKey(key, context)).toBe(false);
    expect(hovered()).toBeNull();
  });

  it("refuses to move the cursor or the camera before the canvas provides them", () => {
    const bridge = createSceneBridge();
    const context: SceneKeyContext = { placement: HOME_FIELD, bridge, pin: vi.fn() };
    expect(() => handleSceneKey("ArrowUp", context)).toThrow(/not ready/);
    expect(() => handleSceneKey("Home", context)).toThrow(/not mounted/);
  });
});
