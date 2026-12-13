// @vitest-environment node
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { B, VoxelWorld, bakeLight } from "@/components/world/blocky/grid.mjs";
import { meshWorld as coreMeshWorld, type MeshArrays } from "@/components/world/blocky/voxels-core.mjs";
import { meshWorld, toGeometry } from "@/components/world/blocky/voxels.mjs";

const smallWorld = (): VoxelWorld => new VoxelWorld([-4, -4, -4], [4, 4, 4]);

/** Vertices (position, aData[0]) of every quad whose normal is `normal`. */
function faceVertices(arrays: MeshArrays, normal: [number, number, number]): { p: number[]; ao: number }[] {
  const out: { p: number[]; ao: number }[] = [];
  const count = arrays.positions.length / 3;
  for (let v = 0; v < count; v++) {
    const n = [arrays.normals[v * 3], arrays.normals[v * 3 + 1], arrays.normals[v * 3 + 2]];
    if (n[0] !== normal[0] || n[1] !== normal[1] || n[2] !== normal[2]) continue;
    out.push({ p: [arrays.positions[v * 3], arrays.positions[v * 3 + 1], arrays.positions[v * 3 + 2]], ao: arrays.data[v * 4] });
  }
  return out;
}

const aoAt = (verts: { p: number[]; ao: number }[], x: number, z: number): number => {
  const hit = verts.find((v) => v.p[0] === x && v.p[2] === z);
  if (!hit) throw new Error(`no vertex at ${x},${z}`);
  return hit.ao;
};

describe("mesher", () => {
  it("gives one block 12 triangles", () => {
    const w = smallWorld();
    w.set(0, 0, 0, B.stone);
    const arrays = coreMeshWorld(w).solid.toArrays();
    expect(arrays.index.length / 3).toBe(12);
    expect(arrays.positions.length / 3).toBe(24);
  });

  it("hides the shared face of two touching blocks (10 quads)", () => {
    const w = smallWorld();
    w.set(0, 0, 0, B.stone);
    w.set(1, 0, 0, B.stone);
    const arrays = coreMeshWorld(w).solid.toArrays();
    expect(arrays.positions.length / 3 / 4).toBe(10);
    expect(arrays.index.length / 3).toBe(20);
  });

  it("shades an open top corner at 1.0 and darkens it by the AO curve", () => {
    const w = smallWorld();
    w.set(0, 0, 0, B.stone);
    let top = faceVertices(coreMeshWorld(w).solid.toArrays(), [0, 1, 0]);
    for (const [x, z] of [[0, 0], [1, 0], [0, 1], [1, 1]]) expect(aoAt(top, x, z)).toBeCloseTo(1.0, 6);

    // One neighbour block beside the top face: the two corners next to it drop to the 0.84 step.
    w.set(1, 1, 0, B.stone);
    top = faceVertices(coreMeshWorld(w).solid.toArrays(), [0, 1, 0]).filter((v) => v.p[1] === 1 && v.p[0] <= 1 && v.p[2] <= 1 && v.p[0] >= 0 && v.p[2] >= 0);
    expect(aoAt(top, 1, 0)).toBeCloseTo(0.84, 6);
    expect(aoAt(top, 1, 1)).toBeCloseTo(0.84, 6);
    expect(aoAt(top, 0, 0)).toBeCloseTo(1.0, 6);
    expect(aoAt(top, 0, 1)).toBeCloseTo(1.0, 6);
  });

  it("drops a corner to the darkest step (0.45) when both side neighbours are solid", () => {
    const w = smallWorld();
    w.set(0, 0, 0, B.stone);
    w.set(1, 1, 0, B.stone);
    w.set(0, 1, 1, B.stone);
    const top = faceVertices(coreMeshWorld(w).solid.toArrays(), [0, 1, 0]).filter((v) => v.p[1] === 1 && v.p[0] >= 0 && v.p[0] <= 1 && v.p[2] >= 0 && v.p[2] <= 1);
    expect(aoAt(top, 1, 1)).toBeCloseTo(0.45, 6);
  });

  it("uses a 16-bit index below 65536 vertices", () => {
    const w = smallWorld();
    w.set(0, 0, 0, B.stone);
    expect(coreMeshWorld(w).solid.toArrays().index).toBeInstanceOf(Uint16Array);
  });
});

function fillMixed(world: VoxelWorld, ids: Record<string, number>): void {
  let s = 12345;
  const next = (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const names = ["stone", "grass", "plank", "lantern", "window", "water", "crystal", "dirt"];
  for (let y = -5; y <= 3; y++)
    for (let z = -6; z <= 6; z++)
      for (let x = -6; x <= 6; x++) {
        const r = next();
        if (r < 0.45) world.set(x, y, z, ids[names[Math.floor(next() * names.length)]]);
      }
  bakeLight(world);
}

const sha256 = (a: ArrayBufferView): string => createHash("sha256").update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)).digest("hex");

// Pinned from the original at look-samples commit 6362a5d on 2026-12-13; byte-identical to the port at pin time.
const PINS = {
  cells: "4ac4eadadb5bccd5427c2ef184c7e6490e616f1a1c3a6fff03df61e29cb20373",
  solid: {
    position: "f3cf981496281ab5349d1b5edc79dc8bde0ca610a2a6430560d115e0877108ca",
    normal: "46af04fcbce553f24e1e7dcdae82f9da8dfe1054247608b0d2e6f9688fb834f8",
    aColor: "7d4d87a195e0a4ba943ad18bdc130611c67c5c81be0bf8766a3e70979ebd5194",
    aData: "1ef168b3907e13c7287a198983f4deab76259a0d0ef61f6afefe3c72788b02d5",
    index: "3be959404019b4f3a123364530de79f7469bcfcccba0074430740e82ccbe3c5f",
    radius: 10.23474474522936,
  },
  water: {
    position: "589defc3a7007a8b468c5e5746c70733f640a1063349f3a68b01f009aa11cbf0",
    normal: "d3da82e5149888005b35f27dd1dd1ea95580e6996bc381eb0d3639ad20c82228",
    aColor: "7e96de4d8eec3249f3d7e6f80326a8446a963c2516d25854af1849eef7ebc291",
    aData: "9e75a863398281dda54a22d1d84edd0cbae0eba869afdbfca0dc56138d225cfb",
    index: "85a005dce1bbb735826f5c3aecaac280ebf41d7031d96d8d0686a26ea4af8ed8",
    radius: 10.191172640584186,
  },
};

describe("D3: array core plus toGeometry equals the original mesher", () => {
  it("matches the original mesher's pinned output on a mixed world", () => {
    const world = new VoxelWorld([-8, -8, -8], [8, 8, 8]);
    fillMixed(world, B);
    expect(sha256(world.cells)).toBe(PINS.cells);

    const now = meshWorld(world);
    for (const key of ["solid", "water"] as const) {
      const arrays = now[key].toArrays();
      const made = toGeometry(arrays);
      const pin = PINS[key];
      for (const [attr, field] of [["position", "positions"], ["normal", "normals"], ["aColor", "colors"], ["aData", "data"]] as const) {
        expect(sha256(arrays[field]), `${key} ${attr} (core)`).toBe(pin[attr]);
        expect(sha256(made.getAttribute(attr).array), `${key} ${attr} (geometry)`).toBe(pin[attr]);
      }
      expect(sha256(arrays.index), `${key} index`).toBe(pin.index);
      expect(made.index?.array).toBeInstanceOf(Uint16Array);
      expect(made.boundingSphere?.radius).toBeCloseTo(pin.radius, 9);
    }
  });

  it("build() on a core builder works once voxels.mjs is loaded", () => {
    const w = smallWorld();
    w.set(0, 0, 0, B.stone);
    const geometry = meshWorld(w).solid.build();
    expect(geometry.getAttribute("position").count).toBe(24);
  });
});
