// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import {
  MAX_PINNED_TILES,
  clearSelection,
  focusOn,
  hoverTile,
  pinTile,
  selectFocusTarget,
  selectHoveredTile,
  selectPinned,
  unpinTile,
  useSelectionStore,
} from "@/lib/stores/selection";

const state = () => useSelectionStore.getState();

beforeEach(() => {
  clearSelection();
});

describe("selection store", () => {
  it("starts empty: no hovered tile, no pins, no focus target", () => {
    expect([selectHoveredTile(state()), selectPinned(state()), selectFocusTarget(state())]).toEqual([null, [], null]);
  });

  it("tracks the hovered tile with its screen position", () => {
    hoverTile({ x: 3, y: 1, screenX: 120, screenY: 80 });
    expect(selectHoveredTile(state())).toEqual({ x: 3, y: 1, screenX: 120, screenY: 80 });
    hoverTile(null);
    expect(selectHoveredTile(state())).toBeNull();
  });

  it("pins at most three tiles in pin order and refuses a fourth with a typed result", () => {
    expect(MAX_PINNED_TILES).toBe(3);
    expect([pinTile({ x: 0, y: 0 }), pinTile({ x: 1, y: 0 }), pinTile({ x: 2, y: 0 })]).toEqual([
      "pinned",
      "pinned",
      "pinned",
    ]);
    expect(pinTile({ x: 3, y: 0 })).toBe("limit-reached");
    expect(pinTile({ x: 1, y: 0 })).toBe("already-pinned");
    expect(selectPinned(state())).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ]);
  });

  it("unpins a tile, which frees its slot", () => {
    pinTile({ x: 0, y: 0 });
    pinTile({ x: 1, y: 0 });
    pinTile({ x: 2, y: 0 });
    unpinTile({ x: 1, y: 0 });
    expect(pinTile({ x: 5, y: 7 })).toBe("pinned");
    expect(selectPinned(state())).toEqual([
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 5, y: 7 },
    ]);
  });

  it("replaces the pin list instead of changing it", () => {
    const before = selectPinned(state());
    pinTile({ x: 4, y: 4 });
    expect(before).toEqual([]);
    expect(selectPinned(state())).not.toBe(before);
  });

  it("sets and clears the focus target: a tile or Bossy", () => {
    focusOn({ kind: "tile", x: 2, y: 3 });
    expect(selectFocusTarget(state())).toEqual({ kind: "tile", x: 2, y: 3 });
    focusOn({ kind: "bossy" });
    expect(selectFocusTarget(state())).toEqual({ kind: "bossy" });
    focusOn(null);
    expect(selectFocusTarget(state())).toBeNull();
  });

  it("exposes pin and unpin on the store state", () => {
    expect(state().pin({ x: 1, y: 1 })).toBe("pinned");
    state().unpin({ x: 1, y: 1 });
    expect(selectPinned(state())).toEqual([]);
  });

  it("rejects tile coordinates that are not whole numbers of at least 0", () => {
    expect(() => pinTile({ x: -1, y: 0 })).toThrow(RangeError);
    expect(() => hoverTile({ x: 0.5, y: 0, screenX: 0, screenY: 0 })).toThrow(RangeError);
    expect(() => focusOn({ kind: "tile", x: 0, y: Number.NaN })).toThrow(RangeError);
  });
});
