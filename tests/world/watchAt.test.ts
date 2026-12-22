import { describe, expect, it } from "vitest";
import { watchesAtFrame } from "@/lib/sim/watchAt";
import type { WatchValue } from "@/lib/sim/types";

const FRAMES: ReadonlyArray<{ readonly w: Readonly<Record<string, WatchValue>> }> = [{ w: { i: 0 } }, { w: {} }, { w: { i: 1, label: "second" } }, { w: { i: 2 } }];

describe("the watched values at a frame of a replay", () => {
  it("reads the value a watch() call set, at the frame it rides on and after", () => {
    expect(watchesAtFrame(FRAMES, 0)).toEqual([["i", 0]]);
    expect(watchesAtFrame(FRAMES, 1)).toEqual([["i", 0]]);
  });

  it("lets a later change replace an earlier one and keeps the first-watched order", () => {
    expect(watchesAtFrame(FRAMES, 2)).toEqual([["i", 1], ["label", "second"]]);
    expect(watchesAtFrame(FRAMES, 3)).toEqual([["i", 2], ["label", "second"]]);
  });

  it("reads nothing before the first frame and everything past the last", () => {
    expect(watchesAtFrame(FRAMES, -1)).toEqual([]);
    expect(watchesAtFrame(FRAMES, 99)).toEqual(watchesAtFrame(FRAMES, 3));
    expect(watchesAtFrame([], 0)).toEqual([]);
  });
});
