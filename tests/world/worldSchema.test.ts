// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { IslandWorldError, parseIslandWorld } from "@/components/world/islands/worldSchema";

const FILE = "content/islands/market-town/world.json";
const VALID = {
  v: 1,
  id: "market-town",
  look: "placeholder",
  anchor: { x: -52, z: -18 },
  radius: 12.5,
  model: null,
  mapProxy: null,
  approach: [],
  music: null,
  unlock: null,
};

/** The hub-and-arc anchors (founder ruling 2026-12-08), in unlock order. */
const RULED_ANCHORS = [
  ["home-farm", 0, 0],
  ["market-town", -52, -18],
  ["clockwork-workshop", -35, -37],
  ["harbor-warehouse", -12.5, -47],
  ["archive-tower", 12.5, -47],
  ["signal-lighthouse", 35, -37],
  ["windmill-works", 52, -18],
  ["hedge-maze", -18, -96],
  ["observatory", 18, -96],
] as const;
/** Every island stands on the 18 x 16 m plateau centred on its anchor. */
const PLATEAU_HALF_DIAGONAL_M = Math.hypot(9, 8);

function errorOf(value: unknown): IslandWorldError {
  try {
    parseIslandWorld(value, FILE);
  } catch (error) {
    if (error instanceof IslandWorldError) return error;
    throw error;
  }
  throw new Error("parsed without an error");
}

const withField = (field: string, value: unknown): Record<string, unknown> => ({ ...VALID, [field]: value });
const without = (field: string): Record<string, unknown> =>
  Object.fromEntries(Object.entries(VALID).filter(([key]) => key !== field));

describe("parseIslandWorld (content/islands/<id>/world.json)", () => {
  it("returns the world fields of a valid file, frozen", () => {
    const world = parseIslandWorld(VALID, FILE);
    expect(world).toEqual(VALID);
    expect(Object.isFrozen(world)).toBe(true);
    expect(Object.isFrozen(world.anchor)).toBe(true);
    expect(Object.isFrozen(world.approach)).toBe(true);
  });

  it("accepts an approved look", () => {
    expect(parseIslandWorld(withField("look", "approved"), FILE).look).toBe("approved");
  });

  it("accepts asset, music and unlock keys plus finite approach points", () => {
    const filled = {
      ...VALID,
      model: "island.market-town",
      mapProxy: "PROXY_market_town",
      music: "market",
      unlock: "research.market",
      approach: [
        { x: -40, y: 30, z: 10 },
        { x: -52, y: 4, z: -18 },
      ],
    };
    expect(parseIslandWorld(filled, FILE)).toEqual(filled);
  });

  it.each([
    ["a non-object", null, "(root)", "must be an object, got null"],
    ["another version", withField("v", 2), "v", "must be 1, got 2"],
    ["a missing field", without("radius"), "radius", "is missing"],
    ["an unknown field", { ...VALID, mapproxy: null }, "mapproxy", "is not a known field"],
    ["a text coordinate", withField("anchor", { x: "12", z: 0 }), "anchor.x", 'must be a finite number, got "12"'],
    ["a NaN coordinate", withField("anchor", { x: 0, z: Number.NaN }), "anchor.z", "must be a finite number, got NaN"],
    ["an infinite radius", withField("radius", Number.POSITIVE_INFINITY), "radius", "must be a finite number, got Infinity"],
    ["a zero radius", withField("radius", 0), "radius", "must be above 0, got 0"],
    ["a display name as id", withField("id", "Market Town"), "id", 'must be a lowercase kebab-case island id, got "Market Town"'],
    ["no look", without("look"), "look", "is missing"],
    ["a look that is not one of the two", withField("look", "final"), "look", 'must be one of "placeholder", "approved", got "final"'],
    ["an empty model key", withField("model", ""), "model", 'must be a non-empty string or null, got ""'],
    ["an approach that is not a list", withField("approach", {}), "approach", "must be an array, got an object"],
    [
      "an infinite approach altitude",
      withField("approach", [{ x: 0, y: Number.NEGATIVE_INFINITY, z: 0 }]),
      "approach[0].y",
      "must be a finite number, got -Infinity",
    ],
    ["an approach point without z", withField("approach", [{ x: 0, y: 1, z: 2 }, { x: 0, y: 1 }]), "approach[1].z", "is missing"],
  ])("rejects %s, naming the file and the field", (_label, value, field, problem) => {
    const error = errorOf(value);
    expect(error.file).toBe(FILE);
    expect(error.field).toBe(field);
    expect(error.message).toBe(`${FILE}: ${field} ${problem}`);
  });
});

describe("the nine world.json files", () => {
  it.each(RULED_ANCHORS)("%s sits at the ruled anchor (%d, %d) with its plateau inside the radius", (id, x, z) => {
    const file = path.join("content", "islands", id, "world.json");
    const world = parseIslandWorld(JSON.parse(readFileSync(path.join(process.cwd(), file), "utf8")), file);
    expect(world.id).toBe(id);
    expect(world.anchor).toEqual({ x, z });
    expect(world.radius).toBeGreaterThanOrEqual(PLATEAU_HALF_DIAGONAL_M);
    expect([world.model, world.mapProxy, world.music, world.unlock]).toEqual([null, null, null, null]);
    // Founder ruling 2026-12-12: every island stays a placeholder until its real look is approved.
    expect(world.look).toBe("placeholder");
    expect(world.approach).toEqual([]);
  });
});
