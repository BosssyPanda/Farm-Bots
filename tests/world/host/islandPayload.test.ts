// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildIsland } from "@/components/world/blocky/island.mjs";
import { FIELD_LAYER_MARGIN } from "@/components/world/host/fieldLayer";
import { buildIslandPayload } from "@/components/world/host/islandPayload";
import { loadIslandBuilder } from "@/components/world/islands/blockyBuilders";
import { buildHomeFarm } from "@/components/world/islands/home-farm/blockyBuild";
import { HOME_FARM_SCENE } from "@/components/world/islands/home-farm/blockyScene";
import { buildMarketTown } from "@/components/world/islands/market-town/blockyBuild";
import { collectTransferables } from "@/components/world/host/islandWorkerProtocol";
import { lightProbeOf } from "@/components/world/host/lightProbe";

const request = { kind: "build", protocol: 1, id: 1, islandId: "home-farm", seed: HOME_FARM_SCENE.seed } as const;
const HOME_FARM_ONLY = { "home-farm": buildHomeFarm };

describe("buildIslandPayload: what the island worker sends back (real build, look-samples commit 6362a5d)", () => {
  const payload = buildIslandPayload(request, HOME_FARM_ONLY);

  it("carries the pinned island: 98,624 solid and 332 water triangles, 1,027 plant bits, 1,176 detail boxes", () => {
    expect(payload.counts).toEqual({ solidTriangles: 98624, waterTriangles: 332, bits: 1027, details: 1176 });
    expect(payload.island.solid?.index.length).toBe(98624 * 3);
    expect(payload.island.bitLight).toHaveLength(2 * 1027);
  });

  it("builds the field as grass (D2) and hands over the sample's field site and anchors", () => {
    expect(payload.site.field).toEqual({ bx0: -12, bz0: 2, cols: 12, rows: 8, y: 0 });
    expect(payload.island.anchors.bossy).toEqual([-11, 0, 3]);
    expect(payload.site.petals).toHaveLength(2);
    expect(payload.island.glows.length).toBeGreaterThan(0);
  });

  it("includes the two islets of the sample's createWorld, each placed where the sample puts it", () => {
    expect(payload.islets.map((islet) => islet.at)).toEqual([
      [-30, 4, -6],
      [29, -3, -14],
    ]);
    expect(payload.islets[0].fallBox).toBeNull();
    expect(payload.islets[1].fallBox).not.toBeNull();
  });

  it("copies the open layer above the field, with a 1-block margin, for the field pad's shading", () => {
    const layer = payload.site.fieldLayer;
    expect([layer.x0, layer.z0, layer.width, layer.depth]).toEqual([-12 - FIELD_LAYER_MARGIN, 2 - FIELD_LAYER_MARGIN, 26, 18]);
    expect([layer.cells.length, layer.warm.length, layer.cool.length]).toEqual([26 * 18, 26 * 18, 26 * 18]);
    expect(layer.cells.every((cell) => cell === 0)).toBe(true);
    expect(layer.topY + 1).toBe(0);
  });

  it("survives a structured clone with every typed array transferred, and holds no functions", () => {
    const transfer = collectTransferables(payload);
    expect(transfer.length).toBeGreaterThanOrEqual(10);
    const copy = structuredClone(payload, { transfer });
    expect(copy.counts).toEqual(payload.counts);
    expect(copy.island.solid?.positions.length).toBe(copy.island.solid?.normals.length);
  });

  it("refuses an island that has no block build yet", async () => {
    await expect(loadIslandBuilder("signal-lighthouse")).rejects.toThrow(/signal-lighthouse/);
    expect(() => buildIslandPayload({ ...request, islandId: "signal-lighthouse" }, HOME_FARM_ONLY)).toThrow(/signal-lighthouse/);
  });

  it("is what the worker's loaders build for home-farm and market-town", async () => {
    expect(await loadIslandBuilder("home-farm")).toBe(buildHomeFarm);
    expect(await loadIslandBuilder("market-town")).toBe(buildMarketTown);
    expect(payload).toMatchObject({ islandId: "home-farm", seed: 20261212 });
  });
});

describe("lightProbeOf: createGrowth's light lookups without the voxel world", () => {
  it("answers each plant bit exactly as the island's own world does", () => {
    const fresh = buildIslandPayload(request, HOME_FARM_ONLY);
    const probe = lightProbeOf(fresh.island);
    const world = buildIsland(HOME_FARM_SCENE.seed, { soil: false }).world;
    for (const bit of fresh.island.bits) {
      expect(probe.lightAt(bit.x, bit.y + 0.5, bit.z)).toEqual(world.lightAt(bit.x, bit.y + 0.5, bit.z));
    }
  });

  it("throws for a position no bit asked about, instead of returning darkness", () => {
    const probe = lightProbeOf(buildIslandPayload(request, HOME_FARM_ONLY).island);
    expect(() => probe.lightAt(9999, 0, 9999)).toThrow(/no baked light/);
  });
});

describe("buildIslandPayload: Market Town (look-samples commit 3541bc7)", () => {
  const payload = buildIslandPayload({ ...request, islandId: "market-town", seed: 0 }, { "market-town": buildMarketTown });

  it("builds the town, its two islets and the site its scene reads", () => {
    expect(payload.islets).toHaveLength(2);
    expect(payload.counts.solidTriangles).toBeGreaterThan(100000);
    expect(Object.keys(payload.site as object).sort()).toEqual(["dress", "fall", "petals"]);
    expect(Object.keys((payload.site as { dress: object }).dress).sort()).toEqual(["bell", "cast", "chimneys", "clockCentre", "clutter", "lines", "perches", "roof3", "signs", "spire"]);
  });

  it("survives a structured clone with every typed array transferred, and holds no functions", () => {
    const copy = structuredClone(payload, { transfer: collectTransferables(payload) });
    expect(copy.counts).toEqual(payload.counts);
  });
});
