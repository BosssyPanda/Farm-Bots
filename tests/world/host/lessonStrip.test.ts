import { MeshBasicMaterial, Scene } from "three";
import { describe, expect, it, vi } from "vitest";
import { Emitter, Timeline, Tweens } from "@/components/world/blocky/shared/util.mjs";
import type { WorldContext } from "@/components/world/blocky/world.mjs";
import { createLessonStrip } from "@/components/world/host/lessonStrip";
import type { IslandStage, IslandWorld } from "@/components/world/host/islandScene";
import { routeOf, stripFrameOf, stripLookOf } from "@/components/world/host/stripDecision";
import { buildRunReplay } from "@/components/world/run/useRunReplay";

const PLACE = Object.freeze({ x0: -5, z0: 8.5, y: 0 });

describe("which stage a run goes to", () => {
  it("sends a run with a call to the island and any other run to the strip while a step is open", () => {
    expect(routeOf(true, false)).toBe("strip");
    expect(routeOf(true, true)).toBe("island");
    expect(routeOf(false, false)).toBe("island");
    expect(routeOf(false, true)).toBe("island");
  });
});

describe("the strip's tiles", () => {
  it("takes the step's own size from the place's corner", () => {
    expect(stripFrameOf(PLACE, { width: 6, height: 1 })).toEqual({ x0: -5, z0: 8.5, cols: 6, rows: 1, y: 0 });
    expect(stripFrameOf(PLACE, { width: 9, height: 4 })).toMatchObject({ cols: 9, rows: 4 });
    expect(stripFrameOf(PLACE, { width: 6, height: 10 })).toMatchObject({ cols: 6, rows: 10 });
  });

  it("refuses a size it cannot stand", () => {
    expect(() => stripFrameOf(PLACE, { width: 0, height: 1 })).toThrow(RangeError);
    expect(() => stripFrameOf(PLACE, { width: 11, height: 1 })).toThrow(RangeError);
    expect(() => stripFrameOf(PLACE, { width: 4, height: 1.5 })).toThrow(RangeError);
  });
});

describe("the look the address asks for", () => {
  it("is look 1 outside development and without an option", () => {
    expect(stripLookOf("?opt=strip-2", false)).toBe(1);
    expect(stripLookOf("?step=B2.4.3/watch", true)).toBe(1);
    expect(stripLookOf("?opt=numbers-1", true)).toBe(1);
  });
  it("reads looks 2 and 3 and the off switch in development, and throws on an unknown one", () => {
    expect(stripLookOf("?opt=strip-2", true)).toBe(2);
    expect(stripLookOf("?x=1&opt=strip-3", true)).toBe(3);
    expect(stripLookOf("?opt=strip-off", true)).toBe("off");
    expect(() => stripLookOf("?opt=strip-4", true)).toThrow("unknown lesson strip look");
  });
});

function setup() {
  const scene = new Scene();
  const tweens = new Tweens();
  const bossyState = { x: 3, z: 2, baseY: 0.5 };
  const places: Array<[number, number]> = [];
  const bossy = {
    state: bossyState,
    place: (x: number, z: number) => {
      places.push([x, z]);
      bossyState.x = x;
      bossyState.z = z;
    },
    moveTo: vi.fn(() => ({ cancel() {} })),
    dip: vi.fn(),
  };
  const world = { bossy, materials: { block: new MeshBasicMaterial(), bit: new MeshBasicMaterial() } } as unknown as IslandWorld;
  const ctx = { scene, bus: new Emitter(), tweens, timeline: new Timeline() } as unknown as WorldContext;
  const resets = vi.fn();
  const strip = createLessonStrip({ scene, ctx, world, tweens, islandId: "market-town", place: PLACE, look: 1, reduced: true, resetVictory: resets, returnToField: vi.fn() });
  const inner = { sync: vi.fn(), busy: false } satisfies IslandStage;
  return { scene, ctx, bossy, bossyState, places, strip, stage: strip.wrap(inner), inner, tweens };
}

const clockOf = (width: number, height: number) => buildRunReplay(null, `k${width}x${height}`, { width, height }).clock;

describe("the strip in front of an island's stage", () => {
  it("hands every run to the island while no step is open", () => {
    const { stage, inner, ctx } = setup();
    stage.sync(clockOf(6, 1), null, 0, false, false);
    expect(inner.sync).toHaveBeenCalledTimes(1);
    expect(ctx.field).toBeUndefined();
  });

  it("stands the step's tiles, puts Bossy on tile (0, 0) and keeps a run without a call off the island's stage", () => {
    const { stage, inner, ctx, strip, bossyState } = setup();
    strip.hold({ width: 6, height: 1 });
    expect(strip.shown).toBe(true);
    expect(ctx.field).toMatchObject({ x0: -5, z0: 8.5, cols: 6, rows: 1 });
    expect([bossyState.x, bossyState.z, bossyState.baseY]).toEqual([-4.5, 9, 0]);
    stage.sync(clockOf(6, 1), null, 0, true, false);
    expect(inner.sync).not.toHaveBeenCalled();
  });

  it("sends a run with a call to the island even while a step is open", () => {
    const { stage, inner, strip } = setup();
    strip.hold({ width: 6, height: 1 });
    stage.sync(clockOf(6, 1), null, 0, true, true);
    expect(inner.sync).toHaveBeenCalledTimes(1);
  });

  it("changes its size with the next step", () => {
    const { strip, ctx } = setup();
    strip.hold({ width: 6, height: 1 });
    strip.hold({ width: 9, height: 4 });
    expect(ctx.field).toMatchObject({ cols: 9, rows: 4 });
  });

  it("is gone when a challenge opens: no field for the camera, Bossy back at the island's own place, the island's stage again", () => {
    const { stage, inner, strip, ctx, bossyState, scene } = setup();
    strip.hold({ width: 6, height: 1 });
    strip.hold(null);
    expect(strip.shown).toBe(false);
    expect(ctx.field).toBeUndefined();
    expect([bossyState.x, bossyState.z, bossyState.baseY]).toEqual([3, 2, 0.5]);
    stage.sync(clockOf(6, 1), null, 0, true, false);
    expect(inner.sync).toHaveBeenCalledTimes(1);
    strip.free();
    expect(scene.children.filter((child) => child.name === "lesson-strip")).toHaveLength(0);
  });
});
