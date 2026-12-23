// @vitest-environment node
// content:gen (M1 step 5a; AGENTS.md §5.1, §5.8): pure Node, no JDK. From content/islands/ it generates
// engine/src/farmbots/content/ContentIndex.java (the objective and feature registries) and
// lib/content/catalog.generated.json (islands with their world.json, objectives, the feature registry,
// grow ticks read from farmbots.api.Crop, the editor API catalog, and an empty research key). Both are
// gitignored and byte-identical across runs; a spec that breaks the schema stops generation.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { CATALOG_PATH, CHALLENGES_PATH, INDEX_PATH, REGISTRY_PATH, STEP_INDEX_PATH, generateContent, loadContent } from "../../scripts/content/gen.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const GEN_SCRIPT = join(REPO_ROOT, "scripts", "content", "gen.mjs");
const scratch = mkdtempSync(join(tmpdir(), "farm-bots-content-gen-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

const SPEC = {
  id: "plant-two",
  title: "Plant Two",
  ib: { primary: "B2.3.1", subskills: ["call drone methods in order"] },
  wrapper: "strategy-body",
  unlocks: [],
  caseCount: 20,
  structureRules: [{ kind: "requiresNestedLoop" }, { kind: "forbidsSymbol", symbol: "java.util.Arrays#sort" }],
  roots: [{ type: "Strategy", method: "compareTo", params: ["Strategy"] }],
  hints: ["Look at the top row.", "Move, then plant, twice.", "drone.moveEast();\ndrone.plant(Crop.____);"],
  starter: { fails: "planted" },
  fakes: [
    { name: "one-tile", fails: "planted", why: "Plants one tile." },
    { name: "loop-free", fails: "gate:requires-nested-loop", why: "No loop inside a loop." },
  ],
};

const MARKET_SPEC = {
  ...SPEC,
  id: "count-stalls",
  title: "Count Stalls",
  ib: { primary: "B2.2.2", secondary: ["B2.3.3"], subskills: ["use an ArrayList"] },
  unlocks: ["java.arraylist"],
  structureRules: [{ kind: "requiresMethod", method: "count", params: ["int[]"], returns: "int", caller: "harness" }],
  roots: [],
  judgesThrows: true,
  readOnly: ["Helper.java"],
  wrapper: "none",
};

const MARKET_STARTER = "public class Strategy {\n    // public int count(int[] ignored)\n    public int count(int [] stalls) {\n        return 0;\n    }\n}\n";

const WORLD = { model: "island-home", landing: { x: 3, z: -2 }, approach: [[0, 0], [1, 2]], unlock: null };

function writeJson(file, value) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function writeText(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

/** A small content tree plus a copy of the real farmbots.api sources (the API catalog and the grow ticks come from them). */
function fixture(name, { spec = SPEC, world = WORLD } = {}) {
  const root = join(scratch, name);
  cpSync(join(REPO_ROOT, "engine", "src", "farmbots", "api"), join(root, "engine", "src", "farmbots", "api"), { recursive: true });
  // content:gen checks that each objective's checks class exists; javac never sees these placeholders here.
  writeText(join(root, "engine", "src", "farmbots", "islands", "homefarm", "PlantTwoChecks.java"), "// placeholder\n");
  writeText(join(root, "engine", "src", "farmbots", "islands", "markettown", "CountStallsChecks.java"), "// placeholder\n");
  const home = join(root, "content", "islands", "home-farm");
  writeJson(join(home, "island.json"), {
    id: "home-farm",
    name: "Home Farm",
    order: 1,
    goal: "Fields won't plant themselves.",
    hlOnly: false,
    live: false,
    objectives: [spec.id],
  });
  if (world) writeJson(join(home, "world.json"), world);
  const objective = join(home, "objectives", spec.id);
  writeJson(join(objective, "spec.json"), spec);
  writeText(join(objective, "lesson.md"), "# Plant Two\n\nPlant (1, 0) and (2, 0).\n");
  writeText(join(objective, "starter", "Strategy.java"), "drone.moveEast();\n");
  writeText(join(objective, "solution", "Strategy.java"), "drone.moveEast();\ndrone.plant(Crop.WHEAT);\n");
  writeText(join(objective, "variants", "with-move", "Strategy.java"), "drone.move(Direction.EAST);\n");
  for (const fake of spec.fakes) writeText(join(objective, "fakes", fake.name, "Strategy.java"), `// ${fake.why}\n`);

  const market = join(root, "content", "islands", "market-town");
  writeJson(join(market, "island.json"), {
    id: "market-town",
    name: "Market Town",
    order: 2,
    goal: "Stalls are chaos. Sort them.",
    hlOnly: false,
    live: false,
    objectives: [MARKET_SPEC.id],
  });
  const stall = join(market, "objectives", MARKET_SPEC.id);
  writeJson(join(stall, "spec.json"), MARKET_SPEC);
  writeText(join(stall, "lesson.md"), "# Count Stalls\n");
  // The visible test calls count, the first HARNESS method: the starter declares it, so the board can name it.
  writeText(join(stall, "starter", "Strategy.java"), MARKET_STARTER);
  writeText(join(stall, "starter", "Helper.java"), "public class Helper {\n}\n");
  writeText(join(stall, "solution", "Strategy.java"), "public class Strategy {\n}\n");
  writeText(join(stall, "solution", "Helper.java"), "public class Helper {\n}\n");
  for (const fake of MARKET_SPEC.fakes) writeText(join(stall, "fakes", fake.name, "Strategy.java"), "public class Strategy {\n}\n");
  return root;
}

const read = (root, path) => readFileSync(join(root, path));

describe("content:gen", () => {
  it("writes ContentIndex.java and the catalog, byte-identical on a second run", () => {
    const root = fixture("twice");
    const first = generateContent({ root });
    // Home Farm's lesson texts (its lesson.md files) come with it: its own file and the index.
    expect(first.changed).toEqual([INDEX_PATH, CATALOG_PATH, REGISTRY_PATH, CHALLENGES_PATH, STEP_INDEX_PATH, "lib/content/lessons/home-farm.generated.json", "lib/content/lessons/index.generated.json"]);
    const index = read(root, INDEX_PATH);
    const catalog = read(root, CATALOG_PATH);
    const registry = read(root, REGISTRY_PATH);
    const challenges = read(root, CHALLENGES_PATH);

    const second = generateContent({ root });
    expect(second.changed).toEqual([]);
    expect(read(root, INDEX_PATH).equals(index)).toBe(true);
    expect(read(root, CATALOG_PATH).equals(catalog)).toBe(true);
    expect(read(root, REGISTRY_PATH).equals(registry)).toBe(true);
    expect(read(root, CHALLENGES_PATH).equals(challenges)).toBe(true);
    // The hash in ContentIndex.java is over the catalog without each island's `live` flag (M1 step 8).
    const parsed = JSON.parse(catalog.toString("utf8"));
    parsed.islands = parsed.islands.map((island) => Object.fromEntries(Object.entries(island).filter(([key]) => key !== "live")));
    expect(second.catalogHash).toBe(sha256(`${JSON.stringify(parsed, null, 2)}\n`));
  });

  it("names the method a method challenge's visible test calls and its parameter names, read from the starter's declaration", () => {
    const root = fixture("visible-call");
    generateContent({ root });
    const entries = JSON.parse(read(root, CHALLENGES_PATH).toString("utf8")).islands.flatMap((island) => island.challenges);
    // The commented declaration does not count, and "int []" is the rule's int[].
    expect(entries.find((entry) => entry.id === MARKET_SPEC.id).visibleCall).toEqual({ method: "count", params: ["stalls"] });
    expect(entries.find((entry) => entry.id === SPEC.id).visibleCall).toBeNull();
    const starter = join(root, "content", "islands", "market-town", "objectives", MARKET_SPEC.id, "starter", "Strategy.java");
    writeText(starter, "public class Strategy {\n    // public int count(int[] stalls)\n    public int count(String stalls) {\n        return 0;\n    }\n}\n");
    expect(() => generateContent({ root })).toThrow(
      /count-stalls: the starter must declare int count\(int\[\]\), the method the visible test calls; it declares count\(String stalls\)/,
    );
  });

  it("puts every required key in the catalog: islands with world.json, objectives, features, crops, API, research", () => {
    const root = fixture("keys");
    generateContent({ root });
    const catalog = JSON.parse(read(root, CATALOG_PATH).toString("utf8"));
    expect(Object.keys(catalog)).toEqual(["catalogVersion", "islands", "objectives", "steps", "concepts", "features", "farmUnlocks", "crops", "api", "research"]);

    expect(catalog.islands.map((island) => island.id)).toEqual(["home-farm", "market-town"]);
    expect(catalog.islands[0]).toEqual({
      id: "home-farm",
      name: "Home Farm",
      order: 1,
      goal: "Fields won't plant themselves.",
      hlOnly: false,
      live: false,
      objectives: ["plant-two"],
      world: WORLD,
    });
    expect(catalog.islands[1]).not.toHaveProperty("world");

    const [plantTwo, countStalls] = catalog.objectives;
    expect(plantTwo).toEqual({
      id: "plant-two",
      island: "home-farm",
      title: "Plant Two",
      goal: null,
      ib: { primary: "B2.3.1", secondary: [], subskills: ["call drone methods in order"] },
      wrapper: "strategy-body",
      featuresUnlocked: [],
      unlocks: [],
      farmUnlocks: [],
      caseCount: 20,
      briefing: "# Plant Two\n\nPlant (1, 0) and (2, 0).\n",
      hints: SPEC.hints,
      starter: [{ name: "Strategy.java", content: "drone.moveEast();\n", readOnly: false }],
    });
    expect(countStalls.starter).toEqual([
      { name: "Helper.java", content: "public class Helper {\n}\n", readOnly: true },
      { name: "Strategy.java", content: MARKET_STARTER, readOnly: false },
    ]);
    expect(JSON.stringify(catalog)).not.toContain("drone.plant(Crop.WHEAT)");

    expect(catalog.features).toEqual([
      { id: "java.arraylist", objective: "count-stalls", title: "Count Stalls", island: "market-town", islandName: "Market Town" },
    ]);
    expect(catalog.crops).toEqual([
      { id: "NONE", growTicks: 0 },
      { id: "WHEAT", growTicks: 4 },
      { id: "CORN", growTicks: 6 },
      { id: "PUMPKIN", growTicks: 10 },
      { id: "CARROT", growTicks: 5 },
      { id: "SUNFLOWER", growTicks: 8 },
      { id: "BERRY", growTicks: 7 },
      { id: "PETAL", growTicks: 5 },
      { id: "MELON", growTicks: 12 },
      { id: "CLOVER", growTicks: 3 },
      { id: "GOURD", growTicks: 14 },
    ]);
    expect(catalog.research).toEqual([]);

    const drone = catalog.api.find((type) => type.type === "Drone");
    expect(drone.kind).toBe("interface");
    expect(drone.methods.find((method) => method.name === "plant")).toEqual({
      name: "plant",
      signature: "void plant(Crop crop)",
      doc: "Plants a crop on the tile below; the tile must be empty. Costs 2 ticks.",
    });
    const crop = catalog.api.find((type) => type.type === "Crop");
    expect(crop.kind).toBe("enum");
    expect(crop.constants).toEqual(["NONE", "WHEAT", "CORN", "PUMPKIN", "CARROT", "SUNFLOWER", "BERRY", "PETAL", "MELON", "CLOVER", "GOURD"]);
    expect(crop.methods).toEqual([{ name: "growTicks", signature: "int growTicks()", doc: "World ticks from planting until this crop is ripe." }]);
    expect(catalog.api.map((type) => type.type)).toEqual(["CrateStack", "Crop", "Direction", "Drone", "Farm", "Ledger", "PackingPress", "RowCart", "SeedHopper", "Shelf", "Silo", "SprinklerPost", "Tile", "TractorBench"]);
  });

  it("generates ContentIndex.java with each objective's checks class, the feature registry and the catalog's hash", () => {
    const root = fixture("index");
    const { catalogHash } = generateContent({ root });
    const index = read(root, INDEX_PATH).toString("utf8");
    expect(index).toContain("package farmbots.content;");
    expect(index).toContain(`public static final String CATALOG_HASH = "${catalogHash}";`);
    expect(index).toContain("new farmbots.islands.homefarm.PlantTwoChecks()");
    expect(index).toContain("new farmbots.islands.markettown.CountStallsChecks()");
    expect(index).toContain('"plant-two", "home-farm", 20, Set.of(), List.of(StructureRules.requiresNestedLoop(), '
      + 'StructureRules.forbidsSymbol("java.util.Arrays#sort")), List.of(new StructureRules.Root("Strategy", "compareTo", List.of("Strategy"))), false');
    expect(index).toContain('StructureRules.requiresMethod("count", List.of("int[]"), "int", StructureRules.Caller.HARNESS)');
    expect(index).toContain('Map.entry("java.arraylist", new FeatureSet.Unlock("count-stalls", "Count Stalls", "Market Town"))');
    expect(index).toContain('List.of("NONE", "WHEAT", "CORN", "PUMPKIN", "CARROT", "SUNFLOWER", "BERRY", "PETAL", "MELON", "CLOVER", "GOURD")');
    expect(index).toContain("List.of(0, 4, 6, 10, 5, 8, 7, 5, 12, 3, 14)");
  });

  it("derives each objective's unlocked features: the unlocks of every objective before it in curriculum order, plus its own", () => {
    // Golden rule 5 (fix round 1, review finding 7): no hand-kept featuresUnlocked list in spec.json.
    const root = fixture("derived", { spec: { ...SPEC, unlocks: ["java.hashset"] } });
    generateContent({ root });
    const catalog = JSON.parse(read(root, CATALOG_PATH).toString("utf8"));
    expect(catalog.objectives.map((objective) => [objective.id, objective.unlocks, objective.featuresUnlocked])).toEqual([
      ["plant-two", ["java.hashset"], ["java.hashset"]],
      ["count-stalls", ["java.arraylist"], ["java.arraylist", "java.hashset"]],
    ]);
    const index = read(root, INDEX_PATH).toString("utf8");
    expect(index).toContain('"plant-two", "home-farm", 20, Set.of("java.hashset"), ');
    expect(index).toContain('"count-stalls", "market-town", 20, Set.of("java.arraylist", "java.hashset"), ');
    const content = loadContent(root);
    expect(content.objectives.map((objective) => objective.featuresUnlocked)).toEqual([["java.hashset"], ["java.arraylist", "java.hashset"]]);
  });

  it.each([
    ["an unknown key", { ...SPEC, hint: [] }, /spec\.json: unknown key "hint"/],
    ["a case count outside 10-40", { ...SPEC, caseCount: 41 }, /caseCount must be an integer from 10 to 40/],
    ["a wrapper the contract lacks", { ...SPEC, wrapper: "method-body" }, /wrapper must be "strategy-body" or "none"/],
    ["a structure rule kind the engine lacks", { ...SPEC, structureRules: [{ kind: "requiresLoop" }] }, /unknown structure rule kind "requiresLoop"/],
    ["a fake without its folder", { ...SPEC, fakes: [...SPEC.fakes, { name: "ghost", fails: "planted", why: "x" }] }, /fakes\/ghost\/ is missing/],
    ["an id that is not its folder's name", { ...SPEC, id: "plant-three" }, /id "plant-three" must equal its folder name "plant-two"/],
    ["a starter that expects to pass", { ...SPEC, starter: { fails: "pass" } }, /starter must be \{"fails": "<check id>"\}/],
    ["a hand-kept featuresUnlocked list", { ...SPEC, featuresUnlocked: [] }, /spec\.json: unknown key "featuresUnlocked"/],
  ])("refuses a spec with %s and names the file", (_label, spec, message) => {
    const root = fixture(`bad-${_label.replace(/\W+/g, "-")}`);
    writeJson(join(root, "content", "islands", "home-farm", "objectives", "plant-two", "spec.json"), spec);
    expect(() => generateContent({ root })).toThrow(message);
    expect(() => generateContent({ root })).toThrow(/content\/islands\/home-farm\/objectives\/plant-two\/spec\.json/);
    expect(existsSync(join(root, INDEX_PATH))).toBe(false);
  });

  it("refuses an island whose objectives list differs from its objective folders", () => {
    const root = fixture("island-list");
    const island = join(root, "content", "islands", "home-farm", "island.json");
    writeJson(island, { ...JSON.parse(readFileSync(island, "utf8")), objectives: ["plant-two", "plant-three"] });
    expect(() => generateContent({ root })).toThrow(/island\.json: objectives lists plant-three, which has no folder/);
  });

  it("runs without a JDK and, with --check, fails on stale output without writing", () => {
    const root = fixture("cli");
    const bare = { PATH: "", HOME: process.env.HOME ?? "" };
    const generated = spawnSync(process.execPath, [GEN_SCRIPT, "--root", root], { encoding: "utf8", env: bare });
    expect(generated.status, generated.stderr).toBe(0);
    expect(generated.stdout).toMatch(/content:gen: 7 files written/);

    const fresh = spawnSync(process.execPath, [GEN_SCRIPT, "--root", root, "--check"], { encoding: "utf8", env: bare });
    expect(fresh.status, fresh.stderr).toBe(0);

    writeText(join(root, "content", "islands", "home-farm", "objectives", "plant-two", "lesson.md"), "# Changed\n");
    const before = read(root, CATALOG_PATH);
    const stale = spawnSync(process.execPath, [GEN_SCRIPT, "--root", root, "--check"], { encoding: "utf8", env: bare });
    expect(stale.status).toBe(1);
    expect(stale.stderr).toMatch(/lib\/content\/catalog\.generated\.json is stale: run npm run content:gen/);
    expect(read(root, CATALOG_PATH).equals(before)).toBe(true);
  });

  it("writes a slim registry without lesson text, and the live flag is in it", () => {
    const root = fixture("slim-registry");
    generateContent({ root });
    const registry = JSON.parse(read(root, REGISTRY_PATH).toString("utf8"));
    const catalog = JSON.parse(read(root, CATALOG_PATH).toString("utf8"));
    expect(Object.keys(registry)).toEqual(["registryVersion", "islands", "objectives", "steps"]);
    expect(registry.islands.map((i) => Object.keys(i))).toEqual(registry.islands.map(() => ["id", "order", "live", "objectives"]));
    expect(registry.objectives.map((o) => o.id)).toEqual(catalog.objectives.map((o) => o.id));
    for (const objective of registry.objectives) expect(Object.keys(objective)).toEqual(["id", "island", "ib", "unlocks", "farmUnlocks"]);
    expect(read(root, REGISTRY_PATH).toString("utf8")).not.toContain("briefing");
    expect(read(root, REGISTRY_PATH).length).toBeLessThan(read(root, CATALOG_PATH).length / 4);
  });

  it("carries an objective's optional goal line into the catalog, null without one, and never into the slim registry", () => {
    const root = fixture("goal-line", { spec: { ...SPEC, goal: "Plant both tiles of the top row." } });
    generateContent({ root });
    const catalog = JSON.parse(read(root, CATALOG_PATH).toString("utf8"));
    expect(catalog.objectives.map((entry) => entry.goal)).toEqual(["Plant both tiles of the top row.", null]);
    expect(read(root, REGISTRY_PATH).toString("utf8")).not.toContain("top row");
  });

  it("refuses a goal line that is not one capitalised sentence on one line, ending with a period, of at most 48 characters", () => {
    const root = fixture("goal-line-rules");
    const specFile = join(root, "content", "islands", "home-farm", "objectives", SPEC.id, "spec.json");
    const longest = `P${"l".repeat(46)}.`; // 48 characters: MAX_GOAL_CHARS in scripts/content/lib.mjs
    writeJson(specFile, { ...SPEC, goal: longest });
    expect(() => generateContent({ root })).not.toThrow();
    for (const goal of [42, "", " Plant two.", "Plant two", "plant two.", "Plant two!", "Plant\ntwo.", `P${"l".repeat(47)}.`]) {
      writeJson(specFile, { ...SPEC, goal });
      expect(() => generateContent({ root }), JSON.stringify(goal)).toThrow(/spec\.json: goal must be one sentence on one line/);
    }
  });

  it("requires island.json to say whether the island is live (M1 step 8)", () => {
    const root = fixture("island-live");
    const island = join(root, "content", "islands", "home-farm", "island.json");
    const withoutLive = Object.fromEntries(Object.entries(JSON.parse(readFileSync(island, "utf8"))).filter(([key]) => key !== "live"));
    writeJson(island, withoutLive);
    expect(() => generateContent({ root })).toThrow(/island\.json: live must be true or false/);
    writeJson(island, { ...withoutLive, live: "yes" });
    expect(() => generateContent({ root })).toThrow(/island\.json: live must be true or false/);
  });

  it("carries live into the catalog and leaves ContentIndex.java unchanged by it", () => {
    const root = fixture("island-live-catalog");
    const before = generateContent({ root });
    const island = join(root, "content", "islands", "home-farm", "island.json");
    writeJson(island, { ...JSON.parse(readFileSync(island, "utf8")), live: true });
    const after = generateContent({ root });
    const catalog = JSON.parse(read(root, CATALOG_PATH).toString("utf8"));
    expect(catalog.islands.map((entry) => entry.live)).toEqual([true, false]);
    // The catalog changed, ContentIndex.java did not: the engineHash does not move when an island goes live.
    expect(after.changed).toEqual([CATALOG_PATH, REGISTRY_PATH]);
    expect(after.catalogHash).toBe(before.catalogHash);
  });

  it("refuses a root without island folders instead of generating an empty registry", () => {
    const root = join(scratch, "no-islands");
    cpSync(join(REPO_ROOT, "engine", "src", "farmbots", "api"), join(root, "engine", "src", "farmbots", "api"), { recursive: true });
    expect(() => generateContent({ root })).toThrow(/content\/islands\/: no island folders/);
    expect(existsSync(join(root, INDEX_PATH))).toBe(false);
  });

  it("loads the repo's own content without errors: the 9 islands and the ported objectives", () => {
    const content = loadContent(REPO_ROOT);
    expect(content.errors).toEqual([]);
    expect(content.islands.map((island) => island.id)).toEqual([
      "home-farm",
      "market-town",
      "clockwork-workshop",
      "harbor-warehouse",
      "archive-tower",
      "signal-lighthouse",
      "windmill-works",
      "hedge-maze",
      "observatory",
    ]);
    expect(content.objectives.map((objective) => objective.id)).toEqual(expect.arrayContaining(["first-sprout", "sweep-the-field", "harvest-til-done"]));
  });
});
