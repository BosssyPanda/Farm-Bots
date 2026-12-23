// @vitest-environment node
// Lesson steps, stage 1 (backend item U2; docs/design/u2-step-runs.md): the step.json and concept.json schemas, the
// edit-marker rules, the loader, the generated outputs (StepIndex.java, the catalog's steps and concepts, the slim
// registry's steps, the per-island browser bodies) and the lint rules. Pure Node, no JDK. Every step here is a
// throwaway fixture written to a scratch folder: nothing under content/ is a step yet.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { CATALOG_PATH, REGISTRY_PATH, STEP_BODIES_DIR, STEP_INDEX_PATH, generateContent, loadContent } from "../../scripts/content/gen.mjs";
import { selectSteps, stepStyleProblems } from "../../scripts/content/lint.mjs";
import { validateStep } from "../../scripts/content/lib.mjs";
import { javacArgs } from "../../scripts/engine-build.mjs";
import { resolveJava17 } from "../../scripts/java-env.mjs";
import { jdk17Available } from "./production-flags.mjs";
import { bugLinesOf, codeLines, harnessIdOf, isSingleToken, parseMarked, stepEnginePayload, validateConcept } from "../../scripts/content/steps.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const scratch = mkdtempSync(join(tmpdir(), "farm-bots-content-steps-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function writeText(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

function writeJson(file, value) {
  writeText(file, `${JSON.stringify(value, null, 2)}\n`);
}

const read = (root, path) => readFileSync(join(root, path), "utf8");

const objectiveSpec = (id, primary, wrapper = "strategy-body") => ({
  id,
  title: id,
  ib: { primary, subskills: ["a skill"] },
  wrapper,
  unlocks: [],
  caseCount: 20,
  structureRules: [],
  roots: [],
  hints: ["Look.", "Do.", "x = ________;"],
  starter: { fails: "planted" },
  fakes: [],
});

const CASES_RUN = { call: { run: true }, plot: { width: [5, 8], height: [1, 3] } };

const TWEAK = {
  id: "B2.3.3/tweak",
  kind: "tweak",
  concept: "B2.3.3",
  title: "Pick the crop",
  wrapper: "strategy-body",
  goal: "Plant wheat on all three tiles.",
  hints: ["Look at the crop on the last plant line."],
  cases: CASES_RUN,
};

const FIX = {
  id: "B2.3.3/fix",
  kind: "fix",
  concept: "B2.3.3",
  title: "Count the rows",
  wrapper: "strategy-body",
  goal: "Plant wheat on every tile of the top row.",
  symptom: "Bossy stops one tile early.",
  hints: ["Look at the loop.", "The loop test is the bug.", "for (int x = 0; x ________ drone.width(); x++)"],
  bugLines: [1],
  cases: CASES_RUN,
};

const WRITE_LOOP = {
  id: "B2.3.3/write",
  kind: "write",
  concept: "B2.3.3",
  title: "Plant two more",
  wrapper: "strategy-body",
  goal: "Plant wheat on the next two tiles.",
  hints: ["Move, then plant.", "Do it twice.", "drone.________();"],
  cases: CASES_RUN,
};

const WRITE_METHOD = {
  id: "B2.3.4/write",
  kind: "write",
  concept: "B2.3.4",
  title: "Full packs",
  wrapper: "none",
  goal: "Return how many full packs of 6 crops fit.",
  hints: ["Divide.", "Whole-number division drops the rest.", "return crops ________ 6;"],
  maxLines: 1,
  compare: { ops: "equal" },
  cases: {
    call: { method: "packs", params: ["int"], returns: "int", args: [{ kind: "int", min: 0, max: 40 }] },
    plot: { width: 1, height: 1 },
    tickLimit: 50,
    pinned: { 1: { args: [0] } },
  },
};

const FILES = {
  tweakScaffold: "drone.moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.moveEast();\ndrone.plant(Crop./*<edit>*/CORN/*</edit>*/);\n",
  tweakReference: "drone.moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.moveEast();\ndrone.plant(Crop./*<edit>*/WHEAT/*</edit>*/);\n",
  fixScaffold: "for (int x = 1; x < drone.width(); x++) {\n    drone.plant(Crop.WHEAT);\n    drone.moveEast();\n}\n",
  fixReference: "for (int x = 0; x < drone.width(); x++) {\n    drone.plant(Crop.WHEAT);\n    drone.moveEast();\n}\n",
  writeScaffold: "drone.moveEast();\ndrone.plant(Crop.WHEAT);\n//<edit>\n// Move east and plant wheat once more.\n//</edit>\n",
  writeReference: "drone.moveEast();\ndrone.plant(Crop.WHEAT);\n//<edit>\ndrone.moveEast();\ndrone.plant(Crop.WHEAT);\n//</edit>\n",
  methodScaffold: "public class Strategy {\n    public int packs(int crops) {\n//<edit>\n        // Return the number of full packs.\n//</edit>\n    }\n}\n",
  methodReference: "public class Strategy {\n    public int packs(int crops) {\n//<edit>\n        return crops / 6;\n//</edit>\n    }\n}\n",
};

function putStep(root, concept, key, step, scaffold, reference, extra = {}) {
  const dir = join(root, "content", "islands", "home-farm", "concepts", concept, "steps", key);
  const file = step.wrapper === "none" ? "Strategy.java" : "Strategy.java";
  writeJson(join(dir, "step.json"), step);
  writeText(join(dir, "scaffold", file), scaffold);
  writeText(join(dir, "reference", file), reference);
  for (const [name, text] of Object.entries(extra.variants ?? {})) writeText(join(dir, "variants", name, file), text);
}

/** A content tree with 3 concepts: B2.3.3 (6-step walk: tweak, fix, write), B2.3.4 (4-step walk: write), and the gate objectives. */
function fixture(name, { skip = [] } = {}) {
  const root = join(scratch, name);
  cpSync(join(REPO_ROOT, "engine", "src", "farmbots", "api"), join(root, "engine", "src", "farmbots", "api"), { recursive: true });
  const specs = [objectiveSpec("loop-row", "B2.3.3"), objectiveSpec("pack-crops", "B2.3.4", "none")];
  for (const spec of specs) {
    const className = `${spec.id.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join("")}Checks`;
    writeText(join(root, "engine", "src", "farmbots", "islands", "homefarm", `${className}.java`), "// placeholder\n");
  }
  const home = join(root, "content", "islands", "home-farm");
  writeJson(join(home, "island.json"), { id: "home-farm", name: "Home Farm", order: 1, goal: "Fields won't plant themselves.", hlOnly: false, live: false, objectives: specs.map((spec) => spec.id) });
  for (const spec of specs) {
    const folder = join(home, "objectives", spec.id);
    writeJson(join(folder, "spec.json"), spec);
    writeText(join(folder, "lesson.md"), `# ${spec.id}\n`);
    for (const dir of ["starter", "solution"]) writeText(join(folder, dir, "Strategy.java"), spec.wrapper === "none" ? "public class Strategy {\n}\n" : "drone.moveEast();\n");
  }
  if (!skip.includes("loop")) {
    writeJson(join(home, "concepts", "B2.3.3", "concept.json"), { code: "B2.3.3", steps: ["watch", "predict", "tweak", "fill", "fix", "write"] });
    putStep(root, "B2.3.3", "tweak", TWEAK, FILES.tweakScaffold, FILES.tweakReference, { variants: {} });
    putStep(root, "B2.3.3", "fix", FIX, FILES.fixScaffold, FILES.fixReference);
    putStep(root, "B2.3.3", "write", WRITE_LOOP, FILES.writeScaffold, FILES.writeReference);
  }
  if (!skip.includes("method")) {
    writeJson(join(home, "concepts", "B2.3.4", "concept.json"), { code: "B2.3.4", steps: ["watch", "predict", "fill", "write"] });
    putStep(root, "B2.3.4", "write", WRITE_METHOD, FILES.methodScaffold, FILES.methodReference);
  }
  return root;
}

const CTX = { key: "tweak", concept: "B2.3.3", crops: new Set(["WHEAT", "CORN", "PUMPKIN", "CARROT"]) };

describe("parseMarked: the edit markers", () => {
  it("a tweak marks one token inline, strips the markers and records where the token sits", () => {
    const errors = [];
    const parsed = parseMarked("tweak", FILES.tweakScaffold, "f", errors);
    expect(errors).toEqual([]);
    expect(parsed.text).toBe("drone.moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.moveEast();\ndrone.plant(Crop.CORN);\n");
    expect(parsed.region).toEqual({
      kind: "token",
      prefix: "drone.moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.moveEast();\ndrone.plant(Crop.",
      given: "CORN",
      suffix: ");\n",
      line: 4,
      column: 17,
      length: 4,
    });
    expect(parsed.region.prefix + parsed.region.given + parsed.region.suffix).toBe(parsed.text);
  });

  it("a write marks whole lines, strips the two marker lines and records the placeholder's lines", () => {
    const errors = [];
    const parsed = parseMarked("write", FILES.writeScaffold, "f", errors);
    expect(errors).toEqual([]);
    expect(parsed.text).toBe("drone.moveEast();\ndrone.plant(Crop.WHEAT);\n// Move east and plant wheat once more.\n");
    expect(parsed.region).toMatchObject({ kind: "lines", given: "// Move east and plant wheat once more.\n", suffix: "", firstLine: 3, lastLine: 3 });
    expect(parsed.region.prefix).toBe("drone.moveEast();\ndrone.plant(Crop.WHEAT);\n");
  });

  it("keeps the lines after a write region in the suffix and reads CRLF files as LF", () => {
    const errors = [];
    const parsed = parseMarked("write", "a();\r\n//<edit>\r\n// x\r\n// y\r\n//</edit>\r\nb();\r\n", "f", errors);
    expect(errors).toEqual([]);
    expect(parsed.region).toMatchObject({ prefix: "a();\n", given: "// x\n// y\n", suffix: "b();\n", firstLine: 2, lastLine: 3 });
  });

  it("refuses markers of the wrong kind, a second pair, a pair out of order and any marker in a fix", () => {
    const refused = (kind, text) => {
      const errors = [];
      parseMarked(kind, text, "f", errors);
      return errors;
    };
    expect(refused("tweak", "a(/*<edit>*/1/*</edit>*/, /*<edit>*/2/*</edit>*/);")).toEqual(["f: a tweak step has exactly one /*<edit>*/ and one /*</edit>*/"]);
    expect(refused("tweak", "a(/*</edit>*/1/*<edit>*/);")[0]).toContain("must open before it closes");
    expect(refused("tweak", "//<edit>\n// x\n//</edit>\n")[0]).toContain("inline");
    expect(refused("write", "a(/*<edit>*/1/*</edit>*/);")[0]).toContain("on their own lines");
    expect(refused("write", "//<edit>\n//</edit>\n")[0]).toContain("one //<edit> line, then at least one line");
    expect(refused("write", "//<edit>\n// a\n//</edit>\n//<edit>\n// b\n//</edit>\n")[0]).toContain("one //<edit> line");
    expect(refused("fix", "a(/*<edit>*/1/*</edit>*/);")[0]).toContain("no edit markers");
    expect(refused("fix", "//<edit>\n// x\n//</edit>\n")[0]).toContain("no edit markers");
  });
});

describe("the one-token rule and the line rules", () => {
  it("accepts one name, number or sign and refuses anything longer", () => {
    for (const token of ["3", "-3", "2.5", "10L", "WHEAT", "moveEast", "<", "<=", "==", "&&", "!", " 4 ", "=>", "=<", "=", "|", "&", "^", "+=", "- 1", "-  2.5"]) expect(isSingleToken(token), token).toBe(true);
    for (const token of ["", "2 + 1", "WHEAT;", "a b", "// c", "3,", "( )", "x.y", "//", "/*", "- a", "=;"]) expect(isSingleToken(token), token).toBe(false);
  });

  it("counts only code lines against a write step's cap", () => {
    expect(codeLines("// plant\ndrone.plant(Crop.WHEAT);\n\n  // more\n")).toEqual(["drone.plant(Crop.WHEAT);"]);
    expect(codeLines("a();\nb();\nc();\nd();\n")).toHaveLength(4);
  });

  it("names the scaffold lines a reference changes, deletes or inserts before", () => {
    expect(bugLinesOf("a\nb\nc\n", "a\nB\nc\n")).toEqual([2]);
    expect(bugLinesOf("a\nb\nc\n", "a\nc\n")).toEqual([2]);
    expect(bugLinesOf("a\nc\n", "a\nb\nc\n")).toEqual([2]);
    expect(bugLinesOf("a\nb\n", "a\nb\nc\n")).toEqual([2]);
    expect(bugLinesOf("a\nb\n", "a\nb\n")).toEqual([]);
  });

  it("makes harness ids from step ids", () => {
    expect(harnessIdOf("B2.3.1/tweak")).toBe("b2-3-1-tweak");
    expect(harnessIdOf("B2.3.4/write-2")).toBe("b2-3-4-write-2");
  });
});

describe("validateStep: the schema", () => {
  it("accepts the fixture steps", () => {
    expect(validateStep(TWEAK, "s", CTX)).toEqual([]);
    expect(validateStep(FIX, "s", { ...CTX, key: "fix" })).toEqual([]);
    expect(validateStep(WRITE_LOOP, "s", { ...CTX, key: "write" })).toEqual([]);
    expect(validateStep(WRITE_METHOD, "s", { key: "write", concept: "B2.3.4", crops: CTX.crops })).toEqual([]);
  });

  const mutate = (base, change) => {
    const copy = JSON.parse(JSON.stringify(base));
    change(copy);
    return copy;
  };

  it.each([
    ["an unknown key", (s) => { s.extra = 1; }, 'unknown key "extra"'],
    ["a missing goal", (s) => { delete s.goal; }, 'missing key "goal"'],
    ["a wrong id", (s) => { s.id = "B2.3.3/fix"; }, 'id must be "B2.3.3/tweak"'],
    ["a kind that is not the folder's", (s) => { s.kind = "write"; }, 'kind must be "tweak"'],
    ["a symptom on a tweak", (s) => { s.symptom = "x"; }, "symptom belongs to fix steps only"],
    ["maxLines on a tweak", (s) => { s.maxLines = 1; }, "maxLines belongs to write steps only"],
    ["judgesThrows", (s) => { s.judgesThrows = true; }, '"judgesThrows" is not supported yet'],
    ["compare.calls", (s) => { s.compare = { calls: ["Drone.harvest"] }; }, '"compare.calls" is not supported yet'],
    ["compare.ops outside its modes", (s) => { s.compare = { ops: "less" }; }, "compare.ops must be equal, atMost, ignore"],
    ["plot.prices", (s) => { s.cases.plot.prices = { length: 3 }; }, '"cases.plot.prices" is not supported yet'],
    ["plot.shelf", (s) => { s.cases.plot.shelf = {}; }, '"cases.plot.shelf" is not supported yet'],
    ["plot.ledger", (s) => { s.cases.plot.ledger = {}; }, '"cases.plot.ledger" is not supported yet'],
    ["plot.grid", (s) => { s.cases.plot.grid = {}; }, '"cases.plot.grid" is not supported yet'],
    ["an unknown plot key", (s) => { s.cases.plot.colour = 1; }, 'unknown key "cases.plot.colour"'],
    ["a field over 16 wide", (s) => { s.cases.plot.width = [5, 20]; }, "cases.plot.width must be a whole number or a [min, max] pair within 1 to 16"],
    ["a reversed range", (s) => { s.cases.plot.height = [3, 1]; }, "cases.plot.height must be"],
    ["a plot without a height", (s) => { delete s.cases.plot.height; }, "cases.plot.height is required"],
    ["a crop the engine lacks", (s) => { s.cases.plot.crops = { density: 0.5, kinds: ["KALE"], ripe: 0.5 }; }, "crops the engine knows: WHEAT, CORN, PUMPKIN, CARROT"],
    ["a density over 1", (s) => { s.cases.plot.crops = { density: 2, kinds: ["WHEAT"], ripe: 0 }; }, "cases.plot.crops.density must be a number from 0 to 1"],
    ["moisture over 100", (s) => { s.cases.plot.moisture = [0, 200]; }, "cases.plot.moisture must be"],
    ["pinning case 0", (s) => { s.cases.pinned = { 0: { plot: { width: 3 } } }; }, "only cases 1 and 2 can be pinned"],
    ["a tick limit of 0", (s) => { s.cases.tickLimit = 0; }, "cases.tickLimit must be a whole number from 1 to 5000"],
    ["a call that is neither run nor a method", (s) => { s.cases.call = {}; }, "cases.call.method must be a Java method name"],
    ["no cases", (s) => { delete s.cases; }, 'missing key "cases"'],
    ["a fake without a reason", (s) => { s.fakes = [{ name: "x", why: "y" }]; }, "fakes must list {name, why, fails}"],
  ])("refuses %s", (_name, change, expected) => {
    const errors = validateStep(mutate(TWEAK, change), "s", CTX);
    expect(errors.some((error) => error.includes(expected)), `${expected} in ${JSON.stringify(errors)}`).toBe(true);
  });

  it("refuses a fix without a symptom or bugLines, and a write whose maxLines is over 3", () => {
    expect(validateStep(mutate(FIX, (s) => { delete s.symptom; delete s.bugLines; }), "s", { ...CTX, key: "fix" })).toEqual(
      expect.arrayContaining([expect.stringContaining("needs a symptom"), expect.stringContaining("needs bugLines")]),
    );
    expect(validateStep(mutate(WRITE_LOOP, (s) => { s.maxLines = 4; }), "s", { ...CTX, key: "write" })[0]).toContain("maxLines must be 1 to 3");
  });

  it("refuses method calls the vocabulary lacks, a method on a strategy-body step and mismatched args", () => {
    const ctx = { key: "write", concept: "B2.3.4", crops: CTX.crops };
    const call = (change) => mutate(WRITE_METHOD, (s) => change(s.cases.call));
    expect(validateStep(call((c) => { c.params = ["long"]; c.args = [{ kind: "long" }]; }), "s", ctx)).toEqual(
      expect.arrayContaining([expect.stringContaining('cases.call.params[0] "long" is not supported yet'), expect.stringContaining('cases.call.args[0].kind "long" is not supported yet')]),
    );
    expect(validateStep(call((c) => { c.args = [{ kind: "boolean" }]; }), "s", ctx)[0]).toContain('args[0].kind must be "int"');
    expect(validateStep(call((c) => { c.args = []; }), "s", ctx)[0]).toContain("one spec per param");
    expect(validateStep(call((c) => { c.returns = "Object"; }), "s", ctx)[0]).toContain("cases.call.returns must be one of");
    expect(validateStep(mutate(WRITE_METHOD, (s) => { s.wrapper = "strategy-body"; }), "s", ctx)[0]).toContain('needs wrapper "none"');
    expect(validateStep(mutate(WRITE_METHOD, (s) => { s.cases.pinned = { 1: { args: ["x"] } }; }), "s", ctx)[0]).toContain("args[0] must be a int value");
  });

  it("checks concept.json against the three walks", () => {
    expect(validateConcept({ code: "B2.3.1", steps: ["watch", "predict", "tweak", "fill", "write"] }, "c", "B2.3.1")).toEqual([]);
    expect(validateConcept({ code: "B2.3.1", steps: ["watch", "predict", "fill", "write"] }, "c", "B2.3.1")).toEqual([]);
    expect(validateConcept({ code: "B2.3.1", steps: ["write", "watch"] }, "c", "B2.3.1")[0]).toContain("steps must be one of the walks");
    expect(validateConcept({ code: "B2.3.2", steps: ["watch", "predict", "fill", "write"] }, "c", "B2.3.1")[0]).toContain("code must be the IB code");
    expect(validateConcept({ code: "B2.3.1", steps: ["watch", "predict", "fill", "write"], extra: 1 }, "c", "B2.3.1")[0]).toContain('unknown key "extra"');
  });
});

describe("the loader", () => {
  it("loads the fixture's concepts and server-run steps in walk order, with derived ids and features", () => {
    const content = loadContent(fixture("load"));
    expect(content.errors).toEqual([]);
    expect(content.concepts).toEqual([
      { code: "B2.3.3", island: "home-farm", steps: ["B2.3.3/watch", "B2.3.3/predict", "B2.3.3/tweak", "B2.3.3/fill", "B2.3.3/fix", "B2.3.3/write"] },
      { code: "B2.3.4", island: "home-farm", steps: ["B2.3.4/watch", "B2.3.4/predict", "B2.3.4/fill", "B2.3.4/write"] },
    ]);
    expect(content.steps.map((step) => step.id)).toEqual(["B2.3.3/tweak", "B2.3.3/fix", "B2.3.3/write", "B2.3.4/write"]);
    const tweak = content.steps[0];
    expect(tweak).toMatchObject({ kind: "tweak", gate: "loop-row", harnessId: "b2-3-3-tweak", featuresUnlocked: [] });
    expect(tweak.reference.region.given).toBe("WHEAT");
    expect(tweak.contentHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("gives a step the features its gate objective and the objectives before it unlock, plus its own list", () => {
    const root = fixture("features");
    const home = join(root, "content", "islands", "home-farm");
    const loop = JSON.parse(read(root, "content/islands/home-farm/objectives/loop-row/spec.json"));
    writeJson(join(home, "objectives", "loop-row", "spec.json"), { ...loop, unlocks: ["java.arraylist"] });
    const step = { ...WRITE_METHOD, features: ["java.hashmap"] };
    writeJson(join(home, "concepts", "B2.3.4", "steps", "write", "step.json"), step);
    const content = loadContent(root);
    expect(content.errors).toEqual([]);
    expect(content.steps.find((entry) => entry.id === "B2.3.4/write").featuresUnlocked).toEqual(["java.arraylist", "java.hashmap"]);
    expect(content.steps.find((entry) => entry.id === "B2.3.3/tweak").featuresUnlocked).toEqual(["java.arraylist"]);
  });

  const broken = (name, change) => {
    const root = fixture(name);
    change(root, join(root, "content", "islands", "home-farm", "concepts"));
    return loadContent(root).errors;
  };

  it("refuses a reference that differs from the scaffold outside the marked edit", () => {
    const errors = broken("ref-drift", (_root, concepts) => {
      writeText(join(concepts, "B2.3.3", "steps", "tweak", "reference", "Strategy.java"), FILES.tweakReference.replace("moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.moveEast", "moveWest();\ndrone.plant(Crop.WHEAT);\ndrone.moveEast"));
    });
    expect(errors).toEqual([expect.stringContaining("the reference must equal the scaffold outside the marked edit")]);
  });

  it("refuses a variant that edits outside the marked part, and a scaffold with no marked edit", () => {
    const errors = broken("variant-drift", (_root, concepts) => {
      writeText(join(concepts, "B2.3.3", "steps", "write", "variants", "twice", "Strategy.java"), FILES.writeReference.replace("drone.moveEast();\ndrone.plant(Crop.WHEAT);\n//<edit>", "drone.plant(Crop.WHEAT);\n//<edit>"));
      writeText(join(concepts, "B2.3.3", "steps", "tweak", "scaffold", "Strategy.java"), "drone.plant(Crop.CORN);\n");
    });
    expect(errors.some((error) => error.includes("variant twice must equal the scaffold outside the marked edit"))).toBe(true);
    expect(errors.some((error) => error.includes("a tweak step marks its edit"))).toBe(true);
  });

  it("refuses a concept with no gate objective, a step folder concept.json does not list, a missing step body and a wrong walk", () => {
    const errors = broken("structure", (_root, concepts) => {
      writeJson(join(concepts, "B2.1.9", "concept.json"), { code: "B2.1.9", steps: ["watch", "predict", "fill", "write"] });
      writeText(join(concepts, "B2.3.4", "steps", "fix", "step.json"), "{}\n");
      writeJson(join(concepts, "B2.3.3", "concept.json"), { code: "B2.3.3", steps: ["watch", "predict", "tweak", "fill", "write"] });
      rmSync(join(concepts, "B2.3.3", "steps", "write"), { recursive: true });
    });
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining("no objective has ib.primary B2.1.9"),
        expect.stringContaining("steps/fix/: not listed in concept.json's steps"),
        expect.stringContaining("steps/write/: missing (concept.json lists the server-run step write)"),
      ]),
    );
    const walkRoot = fixture("walk");
    writeJson(join(walkRoot, "content", "islands", "home-farm", "concepts", "B2.3.3", "concept.json"), { code: "B2.3.3", steps: ["watch", "write"] });
    expect(loadContent(walkRoot).errors[0]).toContain("steps must be one of the walks");
  });

  it("refuses a concept folder under another island than its gate challenge's", () => {
    const root = fixture("island");
    cpSync(join(root, "content", "islands", "home-farm", "concepts", "B2.3.4"), join(root, "content", "islands", "market-town", "concepts", "B2.3.4"), { recursive: true });
    writeJson(join(root, "content", "islands", "market-town", "island.json"), { id: "market-town", name: "Market Town", order: 2, goal: "Stalls are chaos. Sort them.", hlOnly: false, live: false, objectives: [] });
    expect(loadContent(root).errors).toEqual([expect.stringContaining("the gate challenge pack-crops of B2.3.4 is on home-farm")]);
  });

  it("refuses an unsupported key in step.json through the loader, naming the file", () => {
    const errors = broken("unsupported", (_root, concepts) => {
      writeJson(join(concepts, "B2.3.4", "steps", "write", "step.json"), { ...WRITE_METHOD, cases: { ...WRITE_METHOD.cases, plot: { width: 1, height: 1, shelf: {} } } });
    });
    expect(errors).toEqual(["content/islands/home-farm/concepts/B2.3.4/steps/write/step.json: \"cases.plot.shelf\" is not supported yet"]);
  });
});

describe("content:gen with steps", () => {
  it("writes StepIndex.java, the catalog's steps and concepts, the registry's steps and one body file per island, byte-identical on a second run", () => {
    const root = fixture("gen");
    const first = generateContent({ root });
    expect(first.changed).toContain(STEP_INDEX_PATH);
    expect(first.changed).toContain(`${STEP_BODIES_DIR}/home-farm.generated.json`);
    const texts = [STEP_INDEX_PATH, CATALOG_PATH, REGISTRY_PATH, `${STEP_BODIES_DIR}/home-farm.generated.json`].map((rel) => read(root, rel));
    expect(generateContent({ root }).changed).toEqual([]);
    expect([STEP_INDEX_PATH, CATALOG_PATH, REGISTRY_PATH, `${STEP_BODIES_DIR}/home-farm.generated.json`].map((rel) => read(root, rel))).toEqual(texts);
    expect(() => generateContent({ root, check: true })).not.toThrow();
  });

  it("puts ids and content hashes in the catalog, and each concept's walk in the slim registry that feeds stepsOf", () => {
    const root = fixture("catalog");
    generateContent({ root });
    const catalog = JSON.parse(read(root, CATALOG_PATH));
    expect(catalog.steps.map(({ id, kind, concept, island }) => ({ id, kind, concept, island }))).toEqual([
      { id: "B2.3.3/tweak", kind: "tweak", concept: "B2.3.3", island: "home-farm" },
      { id: "B2.3.3/fix", kind: "fix", concept: "B2.3.3", island: "home-farm" },
      { id: "B2.3.3/write", kind: "write", concept: "B2.3.3", island: "home-farm" },
      { id: "B2.3.4/write", kind: "write", concept: "B2.3.4", island: "home-farm" },
    ]);
    expect(Object.keys(catalog.steps[0])).toEqual(["id", "kind", "concept", "island", "contentHash"]);
    expect(JSON.stringify(catalog)).not.toContain("drone.plant(Crop.WHEAT)");
    const registry = JSON.parse(read(root, REGISTRY_PATH));
    expect(registry.steps).toEqual({
      "B2.3.3": ["B2.3.3/watch", "B2.3.3/predict", "B2.3.3/tweak", "B2.3.3/fill", "B2.3.3/fix", "B2.3.3/write"],
      "B2.3.4": ["B2.3.4/watch", "B2.3.4/predict", "B2.3.4/fill", "B2.3.4/write"],
    });
    expect(read(root, REGISTRY_PATH)).not.toContain("moveEast");
  });

  it("changes a step's content hash and the catalog hash when its program changes, and the engine hash through StepIndex.java", () => {
    const root = fixture("hash");
    const before = generateContent({ root });
    const reference = join(root, "content", "islands", "home-farm", "concepts", "B2.3.4", "steps", "write", "reference", "Strategy.java");
    writeText(reference, read(root, "content/islands/home-farm/concepts/B2.3.4/steps/write/reference/Strategy.java").replace("crops / 6", "crops / 6 + 0"));
    const after = generateContent({ root });
    expect(after.catalogHash).not.toBe(before.catalogHash);
    expect(after.changed).toEqual(expect.arrayContaining([CATALOG_PATH, STEP_INDEX_PATH]));
  });

  it("generates a StepIndex.java whose constants are the engine payloads, valid Java string literals", () => {
    const root = fixture("index");
    generateContent({ root });
    const java = read(root, STEP_INDEX_PATH);
    expect(java).toContain("package farmbots.content;");
    expect(java).toContain('return List.of("B2.3.3/tweak", "B2.3.3/fix", "B2.3.3/write", "B2.3.4/write");');
    const constants = [...java.matchAll(/private static final String STEP_(\d+) = (".*");\n/g)].map((match) => JSON.parse(match[2]));
    expect(constants).toHaveLength(4);
    const steps = loadContent(root).steps;
    constants.forEach((json, index) => expect(JSON.parse(json)).toEqual(JSON.parse(JSON.stringify(stepEnginePayload(steps[index])))));
    const method = JSON.parse(constants[3]);
    expect(method).toMatchObject({
      id: "B2.3.4/write",
      harnessId: "b2-3-4-write",
      kind: "write",
      wrapper: "none",
      compare: { ops: "equal", position: false, ticks: false },
      maxLines: 1,
      symptom: null,
    });
    expect(method.scaffold.region).toMatchObject({ file: "Strategy.java", kind: "lines", given: "        // Return the number of full packs.\n" });
    expect(method.reference.files[0].text).toContain("return crops / 6;");
    expect(java).toContain('case "B2.3.4/write":\n                return STEP_3;');
    expect(java).toContain("default:\n                return null;");
  });

  it("writes an empty but valid StepIndex.java and no body files when no concept has steps", () => {
    const root = fixture("empty", { skip: ["loop", "method"] });
    generateContent({ root });
    const java = read(root, STEP_INDEX_PATH);
    expect(java).toContain("return List.of();");
    expect(java).not.toContain("STEP_0");
    expect(existsSync(join(root, STEP_BODIES_DIR))).toBe(false);
    const registry = JSON.parse(read(root, REGISTRY_PATH));
    expect(registry.steps).toEqual({});
  });

  it("removes a body file whose island lost its steps and reports it stale with --check", () => {
    const root = fixture("orphan");
    generateContent({ root });
    rmSync(join(root, "content", "islands", "home-farm", "concepts"), { recursive: true });
    expect(() => generateContent({ root, check: true })).toThrow("content:gen: lib/content/steps/home-farm.generated.json is stale");
    generateContent({ root });
    expect(existsSync(join(root, STEP_BODIES_DIR, "home-farm.generated.json"))).toBe(false);
  });

  it("gives the browser each step's scaffold, region, hints and reference answer, never the case recipe", () => {
    const root = fixture("bodies");
    generateContent({ root });
    const bodies = JSON.parse(read(root, `${STEP_BODIES_DIR}/home-farm.generated.json`));
    expect(bodies.island).toBe("home-farm");
    const [tweak, fix, write, method] = bodies.steps;
    expect(tweak).toMatchObject({
      id: "B2.3.3/tweak",
      hints: TWEAK.hints,
      region: { file: "Strategy.java", kind: "token", line: 4, column: 17, length: 4 },
      shown: { edit: "WHEAT" },
      symptom: null,
      bugLines: null,
    });
    expect(tweak.files).toEqual([{ name: "Strategy.java", content: "drone.moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.moveEast();\ndrone.plant(Crop.CORN);\n" }]);
    expect(fix).toMatchObject({ region: { kind: "all" }, symptom: "Bossy stops one tile early.", bugLines: [1] });
    expect(fix.shown.files[0].content).toContain("int x = 0");
    expect(write.region).toEqual({ file: "Strategy.java", kind: "lines", firstLine: 3, lastLine: 3 });
    expect(method.wrapper).toBe("none");
    expect(JSON.stringify(bodies)).not.toContain("tickLimit");
    expect(JSON.stringify(bodies)).not.toContain('"cases"');
  });

  it("refuses to generate when a step breaks its schema", () => {
    const root = fixture("refused");
    writeJson(join(root, "content", "islands", "home-farm", "concepts", "B2.3.4", "steps", "write", "step.json"), { ...WRITE_METHOD, compare: { calls: [] } });
    expect(() => generateContent({ root })).toThrow('"compare.calls" is not supported yet');
  });
});

describe.runIf(jdk17Available() || process.env.ALLOW_NO_JDK !== "1")("StepIndex.java with the pinned JDK 17", () => {
  it("compiles under the engine's javac flags (release 17, every lint an error), for steps and for none", () => {
    for (const [name, skip] of [["javac-steps", []], ["javac-none", ["loop", "method"]]]) {
      const root = fixture(name, { skip });
      generateContent({ root });
      const classes = join(scratch, `${name}-classes`);
      mkdirSync(classes, { recursive: true });
      const javac = join(resolveJava17(), "bin", "javac");
      const compiled = spawnSync(javac, javacArgs(classes, [join(root, STEP_INDEX_PATH)]), { encoding: "utf8" });
      expect(compiled.status, `${compiled.stdout}${compiled.stderr}`).toBe(0);
    }
  }, 60_000);
});

describe("content:lint's step rules", () => {
  const steps = (name) => {
    const content = loadContent(fixture(name));
    expect(content.errors).toEqual([]);
    return content;
  };
  const byId = (content, id) => content.steps.find((step) => step.id === id);

  it("finds no problem in the fixture steps", () => {
    const content = steps("lint-clean");
    for (const step of content.steps) expect(stepStyleProblems(step), step.id).toEqual([]);
  });

  it("checks the hint count and the 8-underscore blanks", () => {
    const content = steps("lint-hints");
    const tweak = byId(content, "B2.3.3/tweak");
    tweak.spec.hints = ["one", "two"];
    expect(stepStyleProblems(tweak)).toEqual(["has 2 hints; a tweak step has exactly 1"]);
    const write = byId(content, "B2.3.3/write");
    write.spec.hints = ["a", "b", "x = ____;"];
    expect(stepStyleProblems(write)[0]).toContain("hint 3 has a blank of 4 underscores");
  });

  it("caps the goal at 40 words and the scaffold at 25 lines", () => {
    const content = steps("lint-size");
    const write = byId(content, "B2.3.3/write");
    write.spec.goal = Array.from({ length: 41 }, () => "word").join(" ");
    write.scaffold.files[0].text = `${"a();\n".repeat(26)}`;
    const problems = stepStyleProblems(write);
    expect(problems).toEqual(expect.arrayContaining([expect.stringContaining("the goal is 41 words"), expect.stringContaining("the scaffold is 26 lines")]));
  });

  it("makes a tweak's token one token that differs from the reference's", () => {
    const content = steps("lint-tweak");
    const tweak = byId(content, "B2.3.3/tweak");
    tweak.scaffold.region.given = "WHEAT";
    expect(stepStyleProblems(tweak)).toEqual(["the reference's token equals the given one, so the step is already solved"]);
    tweak.reference.region.given = "WHEAT + 1";
    tweak.scaffold.region.given = "CORN CORN";
    expect(stepStyleProblems(tweak)).toEqual(
      expect.arrayContaining([expect.stringContaining('"CORN CORN" is not one Java token'), expect.stringContaining('"WHEAT + 1" is not one Java token')]),
    );
  });

  it("makes a write placeholder comment-only and its answer fit maxLines, comment and blank lines free", () => {
    const content = steps("lint-write");
    const write = byId(content, "B2.3.3/write");
    expect(codeLines(write.reference.region.given)).toHaveLength(2);
    write.reference.region.given = "a();\nb();\nc();\nd();\n";
    expect(stepStyleProblems(write)).toEqual(["the reference has 4 code lines in its edit; a write step takes 1 to 3 (comment-only and blank lines do not count)"]);
    write.reference.region.given = "// only a comment\n";
    expect(stepStyleProblems(write)[0]).toContain("0 code lines");
    write.reference.region.given = "a();\n// note\n\nb();\n";
    write.scaffold.region.given = "drone.moveEast();\n";
    expect(stepStyleProblems(write)).toEqual(["the marked placeholder must be comment lines only, so the step starts unsolved"]);
    const method = byId(content, "B2.3.4/write");
    method.reference.region.given = "int p = crops / 6;\nreturn p;\n";
    expect(stepStyleProblems(method)).toEqual(["the reference has 2 code lines in its edit; a write step takes 1 to 1 (comment-only and blank lines do not count)"]);
  });

  it("makes a fix step's bugLines equal the real line diff, on 1 to 3 lines, in one file", () => {
    const content = steps("lint-fix");
    const fix = byId(content, "B2.3.3/fix");
    fix.spec.bugLines = [2];
    expect(stepStyleProblems(fix)).toEqual(["bugLines is [2], but the scaffold differs from the reference on lines [1]"]);
    fix.spec.bugLines = [];
    expect(stepStyleProblems(fix)).toEqual(expect.arrayContaining([expect.stringContaining("bugLines lists 0 lines")]));
    fix.reference.files[0].text = fix.scaffold.files[0].text;
    fix.spec.bugLines = [1];
    expect(stepStyleProblems(fix)).toEqual(expect.arrayContaining(["the reference equals the scaffold, so the step has no bug"]));
    fix.scaffold.files.push({ name: "Other.java", text: "x\n" });
    expect(stepStyleProblems(fix)).toEqual(["a fix step has one file: bugLines are that file's line numbers"].concat(stepStyleProblems(fix).slice(1)));
  });

  it("selects steps by island or by their gate challenge", () => {
    const content = steps("lint-select");
    expect(selectSteps(content, {}).map((step) => step.id)).toHaveLength(4);
    expect(selectSteps(content, { objectives: ["pack-crops"] }).map((step) => step.id)).toEqual(["B2.3.4/write"]);
    expect(selectSteps(content, { islands: ["home-farm"] })).toHaveLength(4);
    expect(selectSteps(content, { islands: ["market-town"] })).toEqual([]);
  });
});

describe("the repo's own content", () => {
  // The pilot (B2.3.1 and B2.3.3 on Home Farm) landed on 2026-12-13; later concepts add steps, so this lists only its own.
  it("loads without errors, the pilot's server-run steps included", () => {
    const content = loadContent(REPO_ROOT);
    expect(content.errors).toEqual([]);
    expect(content.steps.map((step) => step.id)).toEqual(
      expect.arrayContaining(["B2.3.1/tweak", "B2.3.1/write", "B2.3.3/tweak", "B2.3.3/fix", "B2.3.3/write"]),
    );
  });
});
