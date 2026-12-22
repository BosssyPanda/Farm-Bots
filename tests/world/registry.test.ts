// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  ISLAND_CATALOG_SOURCE,
  ISLAND_IDS,
  getIsland,
  isIslandId,
  isPlayable,
  listIslands,
  type IslandId,
} from "@/components/world/islands/registry";
import registryJson from "@/components/world/islands/registry.generated.json";
import { availabilityOf, parseRegistry } from "@/components/world/islands/worldFields.mjs";
import catalog from "@/fixtures/engine/first-pass/catalog.json";

const UNLOCK_ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9];

describe("island registry (generated from world.json + the catalog)", () => {
  it("lists the nine catalog islands in unlock order 1-9", () => {
    const byOrder = [...catalog.islands].sort((a, b) => a.order - b.order);
    expect(ISLAND_IDS).toEqual(byOrder.map((island) => island.id));
    expect(listIslands().map((island) => island.order)).toEqual(UNLOCK_ORDER);
    expect(listIslands().map((island) => island.id)).toEqual(ISLAND_IDS);
  });

  it("joins each catalog island, field for field, with its own world fields", () => {
    for (const island of catalog.islands) {
      const { world, availability, ...catalogFields } = getIsland(island.id as IslandId);
      expect(catalogFields).toEqual(island);
      expect(world.id).toBe(island.id);
      expect(availability).toBe(availabilityOf(world.look));
    }
  });

  it("returns an island by id and refuses an id it does not hold", () => {
    expect(getIsland("observatory").hlOnly).toBe(false);
    expect(getIsland("home-farm").world.anchor).toEqual({ x: 0, z: 0 });
    expect(() => getIsland("atlantis" as IslandId)).toThrow(new RangeError('island "atlantis" is not in the registry'));
  });

  it("tells island ids from other text", () => {
    expect(ISLAND_IDS.every(isIslandId)).toBe(true);
    expect(isIslandId("map")).toBe(false);
    expect(isIslandId("Home Farm")).toBe(false);
  });

  it("hands out frozen data", () => {
    expect(Object.isFrozen(ISLAND_IDS)).toBe(true);
    expect(Object.isFrozen(listIslands())).toBe(true);
    expect(Object.isFrozen(getIsland("market-town"))).toBe(true);
    expect(Object.isFrozen(getIsland("market-town").world.anchor)).toBe(true);
  });

  it("keeps every island coming soon while its look is a placeholder (founder ruling 2026-12-12)", () => {
    expect(listIslands().map((island) => island.availability)).toEqual(ISLAND_IDS.map(() => "coming-soon"));
    expect(ISLAND_IDS.some(isPlayable)).toBe(false);
    expect([availabilityOf("placeholder"), availabilityOf("approved")]).toEqual(["coming-soon", "playable"]);
  });

  it("names the catalog it was joined with, so screens can label the fixture", () => {
    expect(ISLAND_CATALOG_SOURCE).toBe("fixtures/engine/first-pass/catalog.json");
  });
});

describe("parseRegistry (the check registry.ts runs once at module load)", () => {
  const FILE = "components/world/islands/registry.generated.json";
  const islands = registryJson.islands;
  const withIslands = (next: unknown[]): unknown => ({ ...registryJson, islands: next });

  it("accepts the committed registry", () => {
    expect(parseRegistry(registryJson, FILE).islands.map((island) => island.id)).toEqual(ISLAND_IDS);
  });

  it.each([
    ["a hand-edited header", { ...registryJson, generatedBy: "me" }, "generatedBy must be"],
    ["islands out of unlock order", withIslands([islands[1], islands[0], ...islands.slice(2)]), "islands[1].order must not come before"],
    ["an entry whose world fields name another island", withIslands([{ ...islands[0], world: islands[1].world }, ...islands.slice(1)]), "islands[0].world.id must match the island id"],
    ["an unknown entry field", withIslands([{ ...islands[0], colour: "red" }, ...islands.slice(1)]), "islands[0].colour is not a known field"],
    ["a broken world field", withIslands([{ ...islands[0], world: { ...islands[0].world, radius: -1 } }, ...islands.slice(1)]), "islands[0].world.radius must be above 0"],
    [
      "a placeholder island marked playable",
      withIslands([{ ...islands[0], availability: "playable" }, ...islands.slice(1)]),
      'islands[0].availability must be "coming-soon" for the look "placeholder", got "playable"',
    ],
    ["an unknown availability", withIslands([{ ...islands[0], availability: "soon" }, ...islands.slice(1)]), 'islands[0].availability must be one of "coming-soon", "playable", got "soon"'],
    ["a missing availability", withIslands([{ ...islands[0], availability: undefined }, ...islands.slice(1)]), "islands[0].availability"],
  ])("throws on %s instead of falling back", (_label, value, message) => {
    expect(() => parseRegistry(value, FILE)).toThrow(`${FILE}: ${message}`);
  });
});
