// @vitest-environment node
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import fullCatalog from "@/lib/content/catalog.generated.json";
import challengesJson from "@/lib/content/challenges.generated.json";
import { ChallengeCatalogError, islandChallenges, nextChallenge, parseChallengeCatalog } from "@/lib/ui/challenges";
import { kitChallengeOf, type KitChallengeSource } from "@/lib/ui/kit/challenge";
import { kitChallenges } from "@/lib/ui/kitChallenges";

type Json = Record<string, unknown>;

/** TEST DATA, not real content: a hand-made catalog in the agreed shape, islands listed out of order on purpose. */
const testFile = (name: string, content = ""): Json => ({ name, content, readOnly: false });

function testChallenge(id: string, kind: "run" | "method", wrapper: "strategy-body" | "none" = "strategy-body"): Json {
  const starter = wrapper === "strategy-body" ? [testFile("Strategy.java")] : [testFile("Main.java", "class Main {}"), testFile("Helper.java")];
  return {
    id,
    title: `Test ${id}`,
    goal: kind === "run" ? `Test goal for ${id}` : null,
    briefing: `Test briefing for ${id}.`,
    hints: ["Test hint 1", "Test hint 2", "Test hint 3"],
    ib: { primary: "B2.1.1", secondary: ["B2.1.2"], subskills: ["test subskill"] },
    wrapper,
    kind,
    visibleCall: kind === "method" ? { method: "testMethod", params: ["first", "second"] } : null,
    startField: kind === "method" ? null : { width: 5, height: 2, crops: [{ x: 1, y: 0, crop: "PUMPKIN", ripe: true }] },
    starter,
  };
}

/** TEST DATA (see testChallenge). */
function testCatalog(): Json {
  return {
    catalogVersion: 1,
    islands: [
      { id: "market-town", name: "Market Town", order: 2, challenges: [testChallenge("test-market-one", "run")] },
      { id: "home-farm", name: "Home Farm", order: 1, challenges: [testChallenge("test-farm-one", "run"), testChallenge("test-farm-two", "method"), testChallenge("test-farm-three", "run", "none")] },
      { id: "harbor-warehouse", name: "Harbor Warehouse", order: 4, challenges: [] },
    ],
  };
}

const islandAt = (raw: Json, index: number): Json => (raw.islands as Json[])[index] as Json;
const challengeAt = (raw: Json, island: number, index: number): Json => (islandAt(raw, island).challenges as Json[])[index] as Json;

describe("parseChallengeCatalog", () => {
  it("reads the agreed shape and sorts the islands by order", () => {
    const catalog = parseChallengeCatalog(testCatalog());
    expect(catalog.catalogVersion).toBe(1);
    expect(catalog.islands.map((island) => island.id)).toEqual(["home-farm", "market-town", "harbor-warehouse"]);
    const [run, method, plain] = catalog.islands[0]?.challenges ?? [];
    expect(run).toMatchObject({ id: "test-farm-one", goal: "Test goal for test-farm-one", kind: "run", wrapper: "strategy-body" });
    expect(run?.hints).toEqual(["Test hint 1", "Test hint 2", "Test hint 3"]);
    expect(run?.ib).toEqual({ primary: "B2.1.1", secondary: ["B2.1.2"], subskills: ["test subskill"] });
    expect(method).toMatchObject({ id: "test-farm-two", goal: null, kind: "method" });
    expect(run?.visibleCall).toBeNull();
    expect(method?.visibleCall).toEqual({ method: "testMethod", params: ["first", "second"] });
    expect(run?.startField).toEqual({ width: 5, height: 2, crops: [{ x: 1, y: 0, crop: "PUMPKIN", ripe: true }] });
    expect(method?.startField).toBeNull();
    expect(plain?.starter.map((file) => file.name)).toEqual(["Main.java", "Helper.java"]);
  });

  it.each<[string, (raw: Json) => void, string]>([
    ["a missing key", (raw) => delete challengeAt(raw, 1, 1).kind, "islands[1].challenges[1].kind is missing"],
    ["an unknown key", (raw) => (challengeAt(raw, 0, 0).difficulty = 3), "islands[0].challenges[0].difficulty is not in the agreed shape"],
    ["two hints", (raw) => (challengeAt(raw, 1, 0).hints = ["a", "b"]), "islands[1].challenges[0].hints must hold exactly 3 hints, got 2"],
    ["an empty hint", (raw) => (challengeAt(raw, 1, 0).hints = ["a", "", "c"]), "islands[1].challenges[0].hints[1] must be a non-empty string"],
    ["an unknown wrapper", (raw) => (challengeAt(raw, 1, 0).wrapper = "lambda"), "islands[1].challenges[0].wrapper must be one of strategy-body, none"],
    ["an unknown kind", (raw) => (challengeAt(raw, 1, 0).kind = "drill"), "islands[1].challenges[0].kind must be one of run, method"],
    ["a missing visibleCall", (raw) => delete challengeAt(raw, 1, 1).visibleCall, "islands[1].challenges[1].visibleCall is missing"],
    ["a run challenge with a visible call", (raw) => (challengeAt(raw, 1, 0).visibleCall = { method: "plant", params: [] }), "islands[1].challenges[0].visibleCall must be null on a run challenge"],
    ["a method challenge without a visible call", (raw) => (challengeAt(raw, 1, 1).visibleCall = null), "islands[1].challenges[1].visibleCall must name the method and parameters on a method challenge"],
    ["a visible call method that is not a Java name", (raw) => ((challengeAt(raw, 1, 1).visibleCall as Json).method = "full baskets"), 'islands[1].challenges[1].visibleCall.method "full baskets" is not a Java name'],
    ["a repeated parameter name", (raw) => ((challengeAt(raw, 1, 1).visibleCall as Json).params = ["first", "first"]), 'islands[1].challenges[1].visibleCall.params[1] repeats "first"'],
    ["an unknown key in the visible call", (raw) => ((challengeAt(raw, 1, 1).visibleCall as Json).returns = "int"), "islands[1].challenges[1].visibleCall.returns is not in the agreed shape"],
    ["a run challenge without its field", (raw) => (challengeAt(raw, 1, 0).startField = null), "islands[1].challenges[0].startField must hold the shown test's field on a run challenge: run npm run content:verify"],
    ["a method challenge with a field", (raw) => (challengeAt(raw, 1, 1).startField = { width: 5, height: 2, crops: [] }), "islands[1].challenges[1].startField must be null on a method challenge"],
    ["a crop outside the field", (raw) => ((((challengeAt(raw, 1, 0).startField as Json).crops as Json[])[0] as Json).x = 5), "islands[1].challenges[0].startField.crops[0].x must be an integer from 0 to 4"],
    ["a crop the game does not have", (raw) => ((((challengeAt(raw, 1, 0).startField as Json).crops as Json[])[0] as Json).crop = "NONE"), "islands[1].challenges[0].startField.crops[0].crop must be one of WHEAT, CORN"],
    ["a goal that is not text", (raw) => (challengeAt(raw, 1, 0).goal = 7), "islands[1].challenges[0].goal must be a non-empty string"],
    ["a bad IB code", (raw) => ((challengeAt(raw, 1, 0).ib as Json).primary = "Z9"), 'islands[1].challenges[0].ib.primary "Z9" is not an IB code'],
    ["a strategy-body challenge with two files", (raw) => (challengeAt(raw, 1, 0).starter = [testFile("Strategy.java"), testFile("Extra.java")]), "islands[1].challenges[0].starter a strategy-body challenge starts from exactly Strategy.java"],
    ["a starter file that is not Java", (raw) => (challengeAt(raw, 1, 2).starter = [testFile("notes.txt")]), 'islands[1].challenges[2].starter[0].name "notes.txt" is not a Java file name'],
    ["an id with capitals", (raw) => (challengeAt(raw, 1, 0).id = "Test-One"), 'islands[1].challenges[0].id "Test-One" is not a lowercase hyphenated id'],
    ["a repeated challenge id", (raw) => (challengeAt(raw, 0, 0).id = "test-farm-one"), 'islands[1].challenges[0].id repeats "test-farm-one"'],
    ["an island not in the registry", (raw) => (islandAt(raw, 0).id = "atlantis"), 'islands[0].id "atlantis" is not an island in the registry'],
    ["a repeated island order", (raw) => (islandAt(raw, 0).order = 1), "islands[1].order repeats 1"],
    ["no islands list", (raw) => delete raw.islands, "catalog.islands is missing"],
    ["a starter file without readOnly", (raw) => delete ((challengeAt(raw, 1, 0).starter as Json[])[0] as Json).readOnly, "islands[1].challenges[0].starter[0].readOnly is missing"],
    ["a readOnly that is not true or false", (raw) => (((challengeAt(raw, 1, 0).starter as Json[])[0] as Json).readOnly = "no"), 'islands[1].challenges[0].starter[0].readOnly must be true or false, got "no"'],
    ["a text catalogVersion", (raw) => (raw.catalogVersion = "1"), "catalogVersion must be an integer from 1 to"],
    ["a catalogVersion of 0", (raw) => (raw.catalogVersion = 0), "catalogVersion must be an integer from 1 to"],
  ])("throws a named error on %s", (_label, drift, problem) => {
    const raw = testCatalog();
    drift(raw);
    const parse = (): unknown => parseChallengeCatalog(raw);
    expect(parse).toThrow(ChallengeCatalogError);
    expect(parse).toThrow(`challenges.generated.json: ${problem}`);
  });

  it("throws a named error on a catalog that is not an object", () => {
    expect(() => parseChallengeCatalog(null)).toThrow(new ChallengeCatalogError("challenges.generated.json: catalog must be an object, got null"));
    expect(() => parseChallengeCatalog([])).toThrow(ChallengeCatalogError);
  });
});

describe("islandChallenges and nextChallenge", () => {
  const catalog = parseChallengeCatalog(testCatalog());

  it("lists an island's challenges in island order, and none for an island with none yet", () => {
    expect(islandChallenges(catalog, "home-farm").map((challenge) => challenge.id)).toEqual(["test-farm-one", "test-farm-two", "test-farm-three"]);
    expect(islandChallenges(catalog, "harbor-warehouse")).toEqual([]);
    expect(() => islandChallenges(catalog, "observatory")).toThrow(ChallengeCatalogError);
  });

  it("walks to the next challenge, and gives null after the last", () => {
    const list = islandChallenges(catalog, "home-farm");
    expect(nextChallenge(list, "test-farm-one")?.id).toBe("test-farm-two");
    expect(nextChallenge(list, "test-farm-two")?.id).toBe("test-farm-three");
    expect(nextChallenge(list, "test-farm-three")).toBeNull();
    expect(() => nextChallenge(list, "not-in-the-list")).toThrow(ChallengeCatalogError);
  });
});

/**
 * Server-only by use, without new dependencies: no module that ships to the browser imports the generated catalog.
 * The guard walks every runtime import (type-only imports are erased) from every "use client" module under app/,
 * components/ and lib/, and fails on any path that reaches challenges.generated.json.
 */
const ROOT = path.resolve(__dirname, "..", "..");
const SCANNED = ["app", "components", "lib"];
const CATALOG_JSON = /(?:^|\/)challenges\.generated(?:\.json)?$/;
const CLIENT_DIRECTIVE = /^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*["']use client["']/;
const CODE_FILE = /\.(?:ts|tsx|mts|mjs|js)$/;
const DECLARATION_FILE = /\.d\.m?ts$/;
const RESOLVE_SUFFIXES = ["", ".ts", ".tsx", ".mts", ".mjs", ".js", "/index.ts", "/index.tsx"];
const FROM_IMPORT = /(?:^|\n)\s*(?:import|export)\s+(type\s+)?[^;"'`]*?\bfrom\s*["']([^"']+)["']/g;
const BARE_IMPORT = /(?:^|\n)\s*import\s*["']([^"']+)["']/g;
const DYNAMIC_IMPORT = /\bimport\(\s*["']([^"']+)["']\s*\)/g;

type Source = (file: string) => string;
type Resolve = (from: string, specifier: string) => string | null;

function runtimeImports(source: string): string[] {
  const fromImports = [...source.matchAll(FROM_IMPORT)].filter((match) => match[1] === undefined).map((match) => match[2] ?? "");
  const others = [...source.matchAll(BARE_IMPORT), ...source.matchAll(DYNAMIC_IMPORT)].map((match) => match[1] ?? "");
  return [...fromImports, ...others];
}

/** Every import chain from a client entry to the catalog JSON, as "a -> b -> specifier". */
function catalogLeaks(entries: readonly string[], source: Source, resolveImport: Resolve): string[] {
  const parent = new Map<string, string | null>(entries.map((entry) => [entry, null]));
  const queue = [...entries];
  const leaks: string[] = [];
  for (const file of queue) {
    for (const specifier of runtimeImports(source(file))) {
      if (CATALOG_JSON.test(specifier)) leaks.push([...chainTo(parent, file), specifier].join(" -> "));
      const next = resolveImport(file, specifier);
      if (next !== null && !parent.has(next)) {
        parent.set(next, file);
        queue.push(next);
      }
    }
  }
  return leaks;
}

function chainTo(parent: ReadonlyMap<string, string | null>, file: string): string[] {
  const chain: string[] = [];
  for (let at: string | null = file; at !== null; at = parent.get(at) ?? null) chain.unshift(at);
  return chain;
}

function repoFiles(dir: string): string[] {
  return readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return entry.name === "node_modules" || entry.name.startsWith(".") ? [] : repoFiles(rel);
    return CODE_FILE.test(entry.name) && !DECLARATION_FILE.test(entry.name) ? [rel] : [];
  });
}

const repoSource: Source = (file) => readFileSync(path.join(ROOT, file), "utf8");

const repoResolve: Resolve = (from, specifier) => {
  const base = specifier.startsWith("@/") ? specifier.slice(2) : specifier.startsWith(".") ? path.posix.join(path.posix.dirname(from), specifier) : null;
  if (base === null) return null;
  const found = RESOLVE_SUFFIXES.map((suffix) => base + suffix).find((candidate) => CODE_FILE.test(candidate) && existsSync(path.join(ROOT, candidate)) && statSync(path.join(ROOT, candidate)).isFile());
  return found ?? null;
};

describe("the challenge catalog stays on the server", () => {
  it("is imported by no module that ships to the browser (kitChallenges.ts imports it, for the server page)", () => {
    const files = SCANNED.flatMap(repoFiles);
    const clients = files.filter((file) => CLIENT_DIRECTIVE.test(repoSource(file)));
    const importers = files.filter((file) => runtimeImports(repoSource(file)).some((specifier) => CATALOG_JSON.test(specifier)));
    expect(clients.length).toBeGreaterThan(10);
    expect(importers).toContain("lib/ui/kitChallenges.ts");
    expect(importers).not.toContain("lib/ui/challenges.ts");
    expect(catalogLeaks(clients, repoSource, repoResolve)).toEqual([]);
  });

  it("catches a client module that reaches the JSON through another module, and ignores type-only imports", () => {
    const files = new Map([
      ["client.tsx", '"use client";\nimport { list } from "./mid";\n'],
      ["types-only.tsx", '"use client";\nimport type { Challenge } from "./mid";\n'],
      ["mid.ts", 'import catalog from "@/lib/content/challenges.generated.json";\nexport const list = catalog;\n'],
    ]);
    const source: Source = (file) => files.get(file) ?? "";
    const resolveImport: Resolve = (_from, specifier) => (specifier === "./mid" ? "mid.ts" : null);
    expect(catalogLeaks(["client.tsx", "types-only.tsx"], source, resolveImport)).toEqual(["client.tsx -> mid.ts -> @/lib/content/challenges.generated.json"]);
  });
});

describe("the real generated file (content:gen) and the kit's list from it", () => {
  const real = parseChallengeCatalog(challengesJson);
  const home = islandChallenges(real, "home-farm");
  const order = (JSON.parse(readFileSync(path.join(ROOT, "content/islands/home-farm/island.json"), "utf8")) as { objectives: string[] }).objectives;

  it("holds all 9 islands, and Home Farm's 25 in island.json's order: 12 runs, 13 method challenges, no read-only file", () => {
    expect(real.islands).toHaveLength(9);
    expect(home.map((challenge) => challenge.id)).toEqual(order);
    expect(home).toHaveLength(25);
    expect(home.filter((challenge) => challenge.kind === "run")).toHaveLength(12);
    expect(home.filter((challenge) => challenge.kind === "method")).toHaveLength(13);
    expect(home.flatMap((challenge) => challenge.starter).filter((file) => file.readOnly)).toEqual([]);
  });

  it("names the visible test's method and parameters on every method challenge (backend ed6c7bf), and none on a run", () => {
    expect(home.find((challenge) => challenge.id === "split-the-harvest")?.visibleCall).toEqual({ method: "fullBaskets", params: ["crops", "basketSize"] });
    expect(home.filter((challenge) => challenge.kind === "run").map((challenge) => challenge.visibleCall)).toEqual(Array(12).fill(null));
  });

  it("gives the kit the same Home Farm list the full catalog gave (migration check), each with its visible call from the challenge file", () => {
    type FullObjective = Omit<KitChallengeSource, "goal" | "visibleCall" | "startField"> & { readonly goal?: string | null };
    const objectives = fullCatalog.objectives as unknown as readonly FullObjective[];
    const before = order.map((id) => {
      const objective = objectives.find((candidate) => candidate.id === id);
      const challenge = home.find((candidate) => candidate.id === id);
      if (objective === undefined || challenge === undefined) throw new Error(`the full catalog or the challenge file holds no "${id}"`);
      return kitChallengeOf({ ...objective, goal: objective.goal ?? null, visibleCall: challenge.visibleCall, startField: challenge.startField });
    });
    expect(kitChallenges("home-farm")).toEqual(before);
    const withCall = kitChallenges("home-farm").filter((challenge) => challenge.visibleCall !== null);
    expect(withCall.map((challenge) => challenge.id)).toEqual(home.filter((challenge) => challenge.kind === "method").map((challenge) => challenge.id));
  });

  it("holds the read-only files of Clockwork Workshop and Harbor Warehouse for the clipboard to lock, 14 challenges with several files", () => {
    const several = [...kitChallenges("clockwork-workshop"), ...kitChallenges("harbor-warehouse")].filter((challenge) => challenge.starter.length > 1);
    expect(several).toHaveLength(14);
    for (const challenge of several) {
      expect(challenge.starter.some((file) => file.readOnly)).toBe(true);
      expect(challenge.starter.some((file) => !file.readOnly)).toBe(true);
    }
  });
});
