// The small win on the island (components/world/host/smallWin.ts): one hop of 0.8 m over 0.7 s and a ring of sparkles on the tile or round Bossy.
import { Group, Scene, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { HOP_METRES, HOP_SECONDS, SPARK_COUNT } from "@/components/world/blocky/shared/smallWin.mjs";
import { createSmallWin } from "@/components/world/host/smallWin";

function made(field: { x0: number; z0: number; cols: number; rows: number; y?: number } | undefined = { x0: 2, z0: 3, cols: 5, rows: 1, y: 0.4 }) {
  const scene = new Scene();
  const root = new Group();
  root.position.set(1, 0.6, 1);
  const bossy = { root, position: new Vector3(1, 0.6, 1) };
  const win = createSmallWin({ scene, bossy, field: () => field });
  /** What the world does each tick: it sets Bossy's height, then the win adds its hop. */
  const tick = (dt: number): number => {
    root.position.y = 0.6;
    win.update(dt);
    return root.position.y - 0.6;
  };
  return { win, tick, scene };
}

const spawned = (scene: Scene): number => scene.children.filter((child) => (child as { isInstancedMesh?: boolean }).isInstancedMesh === true).reduce((sum, mesh) => sum + (mesh as unknown as { count: number }).count, 0);

describe("the small win", () => {
  it("hops once: up to 0.8 m in the middle of 0.7 s, back on the ground at the end, never above", () => {
    const { win, tick } = made();
    expect(win.busy).toBe(false);
    win.play({ id: 1, tile: null, row: 1 });
    expect(win.busy).toBe(true);
    let peak = 0;
    let t = 0;
    while (t < HOP_SECONDS - 0.001) {
      peak = Math.max(peak, tick(0.05));
      t += 0.05;
    }
    expect(peak).toBeGreaterThan(HOP_METRES * 0.95);
    expect(peak).toBeLessThanOrEqual(HOP_METRES + 1e-9);
    expect(tick(0.1)).toBe(0);
    expect(tick(0.1)).toBe(0);
  });

  it("makes one ring of sparkles round Bossy, and plays a win once only", () => {
    const { win, scene, tick } = made();
    win.play({ id: 1, tile: null, row: 1 });
    tick(0.016);
    expect(spawned(scene)).toBe(SPARK_COUNT);
    win.play({ id: 1, tile: null, row: 1 });
    tick(0.016);
    expect(spawned(scene)).toBe(SPARK_COUNT);
  });

  it("puts the sparkles on the named tile when the field has it, else round Bossy", () => {
    const { win, scene, tick } = made();
    win.play({ id: 2, tile: { x: 3, y: 0 }, row: 1 });
    tick(0.016);
    expect(spawned(scene)).toBe(SPARK_COUNT);
    const off = made(undefined);
    off.win.play({ id: 3, tile: { x: 3, y: 0 }, row: 1 });
    off.tick(0.016);
    expect(spawned(off.scene)).toBe(SPARK_COUNT);
  });

  it("cancel puts Bossy down at once", () => {
    const { win, tick } = made();
    win.play({ id: 1, tile: null, row: 1 });
    expect(tick(0.2)).toBeGreaterThan(0.3);
    win.cancel();
    expect(tick(0.05)).toBe(0);
  });

  it("is busy until the sparkles are gone, and free takes its mesh off the scene", () => {
    const { win, scene, tick } = made();
    win.play({ id: 1, tile: null, row: 1 });
    for (let i = 0; i < 40; i += 1) tick(0.05);
    expect(win.busy).toBe(false);
    win.free();
    expect(spawned(scene)).toBe(0);
  });
});
