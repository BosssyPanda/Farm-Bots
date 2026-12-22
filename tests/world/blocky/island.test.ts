// @vitest-environment node
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { B } from "@/components/world/blocky/grid.mjs";
import { SITE, buildIsland } from "@/components/world/blocky/island.mjs";

const sha256 = (a: ArrayBufferView): string => createHash("sha256").update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)).digest("hex");

// Pinned from the original at look-samples commit 6362a5d on 2026-12-13; re-pinned 2026-12-22 for the gate and its two lamps (cells, positions, vertex data).
const ORIGINAL = {
  cells: "661669b7da6fd405ef744a5188184dd3131ca078ffdfc377afe14002fcefc0a0",
  position: "f6fc574fc0619846464fe103ce72127e41fc8cf69d00dcbf6a78947794111570",
  aData: "c508c9ab98012406b0d7ca968be2116a512f7a56b9a7b20d7533ccfe81162e35",
  index: "5298a3c4c4ba3312f854be7bb6d2340ce23bdddb1e17b3dd39a03f02d7a3513d",
  bits: "63e5daaa9d8aea5c7760d03d2e87fcc34207db410bea0d6ec095019e6088498d",
};

const island = buildIsland();
const F = SITE.field;
const fx0 = F.bx0;
const fx1 = F.bx0 + F.cols * 2 - 1;
const fz0 = F.bz0;
const fz1 = F.bz0 + F.rows * 2 - 1;

describe("buildIsland", () => {
  it("builds the same cells twice", () => {
    const again = buildIsland();
    expect(sha256(again.world.cells)).toBe(sha256(island.world.cells));
    expect(sha256(island.world.cells)).toBe("661669b7da6fd405ef744a5188184dd3131ca078ffdfc377afe14002fcefc0a0");
  });

  it("pins the triangle and plant-bit counts at 6362a5d", () => {
    expect(island.mesh.solid.toArrays().index.length / 3).toBe(98624);
    expect(island.mesh.water.toArrays().index.length / 3).toBe(332);
    expect(island.kit.bits).toHaveLength(1027);
    expect(island.kit.details).toHaveLength(1176);
  });

  it("matches the original island's pinned cells, mesh arrays and plant bits", () => {
    const arrays = island.mesh.solid.toArrays();
    expect(sha256(island.world.cells)).toBe(ORIGINAL.cells);
    expect(sha256(arrays.positions)).toBe(ORIGINAL.position);
    expect(sha256(arrays.data)).toBe(ORIGINAL.aData);
    expect(sha256(arrays.index)).toBe(ORIGINAL.index);
    expect(createHash("sha256").update(JSON.stringify(island.kit.bits)).digest("hex")).toBe(ORIGINAL.bits);
  });
});

describe("D2: { soil: false }", () => {
  const plain = buildIsland(20261212, { soil: false });

  it("changes only the field's soil rows, from soil to grass", () => {
    const a = island.world;
    const b = plain.world;
    const changed: number[] = [];
    for (let i = 0; i < a.cells.length; i++) if (a.cells[i] !== b.cells[i]) changed.push(i);
    expect(changed).toHaveLength(F.cols * 2 * F.rows * 2);
    for (const i of changed) {
      expect(a.cells[i]).toBe(B.soil);
      expect(b.cells[i]).toBe(B.grass);
    }
    for (let z = fz0; z <= fz1; z++) for (let x = fx0; x <= fx1; x++) expect(b.get(x, -1, z)).toBe(B.grass);
  });

  it("keeps the fence, gate, path border and every detail box as written", () => {
    expect(JSON.stringify(plain.kit.details)).toBe(JSON.stringify(island.kit.details));
    for (let x = fx0 - 2; x <= fx1 + 2; x++) {
      expect(plain.world.get(x, -1, fz0 - 2)).toBe(island.world.get(x, -1, fz0 - 2));
      expect(plain.world.get(x, -1, fz1 + 2)).toBe(island.world.get(x, -1, fz1 + 2));
    }
  });

  it("keeps every plant bit, mesh triangle and detail as before (nothing is planted on the grass)", () => {
    expect(JSON.stringify(plain.kit.bits)).toBe(JSON.stringify(island.kit.bits));
    expect(plain.mesh.solid.toArrays().index.length).toBe(island.mesh.solid.toArrays().index.length);
    expect(plain.kit.inventory).toEqual(island.kit.inventory);
  });
});
