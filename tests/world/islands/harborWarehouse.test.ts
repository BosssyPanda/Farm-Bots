// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildHarbor, LIGHT_BAND, packLight } from "@/components/world/blocky/islands/harbor/harbor.mjs";
import { numberBoxes, plateText, textColumns } from "@/components/world/blocky/islands/harbor/numberBoxes.mjs";
import { buildIslandPayload } from "@/components/world/host/islandPayload";
import { collectTransferables } from "@/components/world/host/islandWorkerProtocol";
import type { IslandReply } from "@/components/world/host/islandScene";
import { buildHarborWarehouse } from "@/components/world/islands/harbor-warehouse/blockyBuild";
import { HARBOR_WAREHOUSE_SCENE } from "@/components/world/islands/harbor-warehouse/blockyScene";
import { fitsManifest, MANIFEST_SLOTS, parseIntArray, planManifest } from "@/components/world/islands/harbor-warehouse/manifestData";
import type { ReplayRun } from "@/lib/sim/types";

const DIR = path.join(process.cwd(), "fixtures", "engine", "harbor-warehouse");

/** The 8 captured real engine runs of Harbor Warehouse's reference solutions (fixtures/engine/harbor-warehouse). */
function replayOf(id: string): IslandReply {
  const run = (JSON.parse(readFileSync(path.join(DIR, `${id}.json`), "utf8")) as { run: ReplayRun }).run;
  return { start: run.start, call: run.call ?? null, frames: run.frames };
}

describe("the island worker's payload for Harbor Warehouse (real build, look-samples commit 587a904)", () => {
  const request = { kind: "build", protocol: 1, id: 1, islandId: "harbor-warehouse", seed: HARBOR_WAREHOUSE_SCENE.seed } as const;
  const payload = buildIslandPayload(request, { "harbor-warehouse": buildHarborWarehouse });

  it("carries the pinned island and its two islets", () => {
    expect(payload.counts).toEqual({ solidTriangles: 166884, waterTriangles: 1008, bits: 3444, details: 7781 });
    expect(payload.islets.map((islet) => islet.at)).toEqual([
      [-31, 3, -4],
      [29, -3, -14],
    ]);
    expect(payload.island.anchors.bossy).toBeDefined();
  });

  it("sends the lantern light the movable parts read, sorted by world index, and the sample's calls for the six buoys", () => {
    const { light, buoyCalls, isletGlows } = payload.site as ReturnType<typeof buildHarborWarehouse>["site"];
    expect(light.packed.length).toBeGreaterThan(0);
    for (let i = 1; i < light.packed.length; i += 1) expect(light.packed[i] >>> 8).toBeGreaterThan(light.packed[i - 1] >>> 8);
    expect(buoyCalls).toHaveLength(6);
    expect(isletGlows).toHaveLength(2);
  });

  it("packs exactly the world's lit cells in the band, each with its own warm and cool value", () => {
    const { island } = buildHarbor();
    const light = packLight(island.world);
    let lit = 0;
    for (let y = LIGHT_BAND.yMin; y <= LIGHT_BAND.yMax; y += 1) {
      for (let z = light.oz; z < light.oz + light.nz; z += 1) {
        for (let x = light.ox; x < light.ox + light.nx; x += 1) {
          const i = island.world.index(x, y, z);
          if (island.world.warm[i] || island.world.cool[i]) lit += 1;
        }
      }
    }
    expect(light.packed).toHaveLength(lit);
    const sample = light.packed[Math.floor(lit / 2)];
    const index = sample >>> 8;
    expect([island.world.warm[index], island.world.cool[index]]).toEqual([(sample >> 4) & 15, sample & 15]);
  });

  it("survives a structured clone with every typed array transferred, and holds no functions", () => {
    const lit = (payload.site as ReturnType<typeof buildHarborWarehouse>["site"]).light.packed.length;
    const transfer = collectTransferables(payload);
    expect(transfer.length).toBeGreaterThanOrEqual(10);
    const copy = structuredClone(payload, { transfer });
    expect(copy.counts).toEqual(payload.counts);
    expect((copy.site as ReturnType<typeof buildHarborWarehouse>["site"]).light.packed).toHaveLength(lit);
  });
});

describe("the number plates", () => {
  it("carries whole numbers from -9 to 99 and nothing else", () => {
    expect(plateText(0)).toBe("0");
    expect(plateText(-9)).toBe("-9");
    expect(plateText(99)).toBe("99");
    expect(plateText(100)).toBeNull();
    expect(plateText(-10)).toBeNull();
    expect(plateText(1.5)).toBeNull();
  });

  it("draws every digit and the minus sign as boxes, 3 pixels wide with a pixel between", () => {
    expect(textColumns(2)).toBe(7);
    for (const text of ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "-1", "88"]) expect(numberBoxes(text).length).toBeGreaterThan(0);
    expect(() => numberBoxes("x")).toThrow(RangeError);
  });
});

describe("array literals the engine sends (run.call.args, run.call.returned)", () => {
  it("reads int arrays, spaces and all", () => {
    expect(parseIntArray("{37, 43,24,36}")).toEqual([37, 43, 24, 36]);
    expect(parseIntArray("{-5, 7}")).toEqual([-5, 7]);
  });

  it("refuses what is not an int array: names, scalars, strings", () => {
    expect(parseIntArray('{"melon", "pumpkin"}')).toBeNull();
    expect(parseIntArray("4")).toBeNull();
    expect(parseIntArray('"SHEIL"')).toBeNull();
  });
});

describe("what fits the 12 crates", () => {
  it("takes 1 to 12 whole numbers, each -9 to 99", () => {
    expect(fitsManifest([-9, 0, 99])).toBe(true);
    expect(fitsManifest(Array.from({ length: MANIFEST_SLOTS }, () => 1))).toBe(true);
    expect(fitsManifest([])).toBe(false);
    expect(fitsManifest(Array.from({ length: MANIFEST_SLOTS + 1 }, () => 1))).toBe(false);
    expect(fitsManifest([-10])).toBe(false);
    expect(fitsManifest([100])).toBe(false);
  });
});

describe("which array the manifest row shows for each of the 8 real runs", () => {
  const ids = readdirSync(DIR).filter((name) => name.endsWith(".json") && !name.endsWith(".meta.json")).map((name) => name.replace(".json", ""));

  it("has all 8 challenges captured", () => {
    expect(ids).toHaveLength(8);
  });

  it("every captured run is one end frame: the engine sends no in-between steps", () => {
    for (const id of ids) {
      const { frames } = replayOf(id);
      expect(frames.map((frame) => frame.a)).toEqual(["end"]);
    }
  });

  it("shows the first array argument as passed, then an int[] the method returned (crate-stacker)", () => {
    expect(planManifest(replayOf("crate-stacker"))).toEqual({ kind: "row", start: [0, 0, 74, 0, 51, 17, 34, 38, 0], end: [74, 38] });
  });

  it("shows the real start and end of dock-queue and crate-bag", () => {
    expect(planManifest(replayOf("dock-queue"))).toEqual({ kind: "row", start: [0, 49, 0, 60, 29, 0, 0, 84], end: [49, 60, 29] });
    expect(planManifest(replayOf("crate-bag"))).toMatchObject({ kind: "row", start: [2, 1, 1, 4, 2, 3, 1, 4, 1, 1, 1, 3], end: [0, 1, 2, 2, 1, 0, 2, 2, 3, 4, 5, 1] });
  });

  it("shows no end when the method returned a number or a boolean (manifest-match)", () => {
    expect(planManifest(replayOf("manifest-match"))).toEqual({ kind: "row", start: [8, 11, 1], end: null });
  });

  it("goes quiet, never invents, when the case does not fit", () => {
    const plan = planManifest(replayOf("pigeonhole-prices"));
    expect(plan.kind).toBe("none");
    expect(plan).toMatchObject({ why: expect.stringContaining("no whole-number array argument") });
  });

  it("every run either shows a row that fits, or is quiet", () => {
    for (const id of ids) {
      const plan = planManifest(replayOf(id));
      if (plan.kind === "row") {
        expect(fitsManifest(plan.start)).toBe(true);
        if (plan.end !== null) expect(fitsManifest(plan.end)).toBe(true);
      }
    }
  });
});
