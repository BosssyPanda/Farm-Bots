// @vitest-environment node
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { createBossy, type Bossy } from "@/components/world/blocky/bossy.mjs";
import { Tweens } from "@/components/world/blocky/shared/util.mjs";
import type { BlockyMaterials } from "@/components/world/blocky/materials.mjs";
import type { SpawnOptions } from "@/components/world/blocky/shared/fx.mjs";

const DT = 1 / 60;

interface Rig {
  bossy: Bossy;
  tweens: Tweens;
  spawned: SpawnOptions[];
}

function makeBossy(options: { seed?: number; reducedMotion?: boolean } = {}): Rig {
  const spawned: SpawnOptions[] = [];
  const tweens = new Tweens();
  const material = new THREE.MeshBasicMaterial();
  const bossy = createBossy({
    scene: new THREE.Scene(),
    materials: { block: material, glass: material } as unknown as BlockyMaterials,
    tweens,
    pools: { glow: { spawn: (o: SpawnOptions) => spawned.push(o) } as never },
    start: [0, 0, 0],
    ...options,
  });
  return { bossy, tweens, spawned };
}

function playVictory(rig: Rig, seconds: number): void {
  rig.bossy.victoryLoop(1.0, 2.0);
  for (let t = 0; t < seconds; t += DT) {
    rig.tweens.update(DT);
    rig.bossy.update(DT, t);
  }
}

describe("Bossy victory trail", () => {
  it("is identical across two runs with the same seed, without Math.random", () => {
    const a = makeBossy({ seed: 7 });
    const b = makeBossy({ seed: 7 });
    // three's constructors call Math.random for UUIDs, so only the play-through is watched.
    const random = vi.spyOn(Math, "random");
    playVictory(a, 1.2);
    playVictory(b, 1.2);
    expect(random).not.toHaveBeenCalled();
    random.mockRestore();
    expect(a.spawned.length).toBeGreaterThan(10);
    const pick = (r: Rig): number[][] => r.spawned.map((s) => [s.x, s.y, s.z]);
    expect(pick(a)).toEqual(pick(b));
  });

  it("differs for a different seed", () => {
    const a = makeBossy({ seed: 7 });
    const b = makeBossy({ seed: 8 });
    playVictory(a, 1.2);
    playVictory(b, 1.2);
    expect(a.spawned.map((s) => s.x)).not.toEqual(b.spawned.map((s) => s.x));
  });
});

describe("Bossy reducedMotion", () => {
  const heightAt = (rig: Rig, t: number): number => {
    rig.bossy.update(DT, t);
    return rig.bossy.root.position.y;
  };

  it("bobs when motion is on", () => {
    const rig = makeBossy();
    expect(heightAt(rig, 0.1)).not.toBeCloseTo(heightAt(rig, 0.4), 4);
  });

  it("holds a constant height when reducedMotion is true", () => {
    const rig = makeBossy({ reducedMotion: true });
    const first = heightAt(rig, 0.1);
    expect(heightAt(rig, 0.4)).toBeCloseTo(first, 9);
    expect(heightAt(rig, 0.7)).toBeCloseTo(first, 9);
  });
});

describe("Bossy place", () => {
  it("stops a victory loop under way, so he stands level where he is placed (back to ready, or a new run, mid-loop)", () => {
    const rig = makeBossy();
    rig.bossy.place(1, 1);
    rig.bossy.victoryLoop(1.0, 2.0);
    for (let t = 0; t < 0.4; t += DT) rig.tweens.update(DT);
    rig.bossy.place(5, 7);
    for (let t = 0; t < 2; t += DT) {
      rig.tweens.update(DT);
      rig.bossy.update(DT, t);
    }
    const { x, z, looping, pitch, lift, yawGoal } = rig.bossy.state;
    expect({ x, z, looping, pitch, lift, yawGoal }).toEqual({ x: 5, z: 7, looping: false, pitch: 0, lift: 0, yawGoal: 0 });
  });
});
