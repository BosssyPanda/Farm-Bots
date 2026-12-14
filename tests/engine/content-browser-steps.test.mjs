// @vitest-environment node
// Browser-checked lesson steps (backend items U3 and U4, authoring half): the Watch, Predict and Fill step.json schemas,
// the loader (folders, pending steps, the program folder), content:lint's rules, content:gen's browser bodies and the
// answer-key lock. Pure Node, no JDK. Every step is a throwaway fixture in a scratch folder (Script A of the universe
// brief, concept B2.3.1): nothing under content/ is a step yet.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import {
  BLANK,
  KEYS_LOCK_FILE,
  browserCrossProblems,
  browserStepClientBody,
  browserStepStyleProblems,
  ibStyleProblems,
  keyProblems,
  validateBrowserStep,
} from "../../scripts/content/browser-steps.mjs";
import { STEP_BODIES_DIR, STEP_INDEX_PATH, CATALOG_PATH, generateContent, loadContent, renderStepBodies } from "../../scripts/content/gen.mjs";
import { selectBrowserSteps, stepStyleProblems } from "../../scripts/content/lint.mjs";
import { validateStep } from "../../scripts/content/lib.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const scratch = mkdtempSync(join(tmpdir(), "farm-bots-browser-steps-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function writeText(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

function writeJson(file, value) {
  writeText(file, `${JSON.stringify(value, null, 2)}\n`);
}

const read = (root, path) => readFileSync(join(root, path), "utf8");
const copy = (value) => JSON.parse(JSON.stringify(value));

const CROPS = new Set(["WHEAT", "CORN", "PUMPKIN", "CARROT"]);
const STRIP = { width: 5, height: 1 };

// Script A of the universe brief (section 3.2), steps 1, 2 and 4.
const WATCH = {
  id: "B2.3.1/watch",
  kind: "watch",
  concept: "B2.3.1",
  title: "Lines run in order",
  wrapper: "strategy-body",
  goal: "Watch me. I do each line in order, top to bottom.",
  field: STRIP,
};
const WATCH_PROGRAM = "drone.moveEast();\ndrone.plant(Crop.WHEAT);\n";

const PREDICT = {
  id: "B2.3.1/predict",
  kind: "predict",
  concept: "B2.3.1",
  title: "Count the moves",
  wrapper: "strategy-body",
  goal: "Two moves, then a plant.",
  field: STRIP,
  question: {
    text: "Where does the corn land?",
    form: "choices",
    measure: { kind: "tile-with", crop: "CORN" },
    choices: [
      { text: "(0, 0)", value: { x: 0, y: 0 }, slip: "plant runs after the moves, not before." },
      { text: "(1, 0)", value: { x: 1, y: 0 }, slip: "You counted one move. Count both moveEast lines." },
      { text: "(2, 0)", value: { x: 2, y: 0 } },
      { text: "(3, 0)", value: { x: 3, y: 0 }, slip: "That is one move too many." },
    ],
  },
};
const PREDICT_PROGRAM = "drone.moveEast();\ndrone.moveEast();\ndrone.plant(Crop.CORN);\n";

const FILL = {
  id: "B2.3.1/fill",
  kind: "fill",
  concept: "B2.3.1",
  title: "Plant carrot",
  wrapper: "strategy-body",
  goal: "Plant carrot on (2, 0). Fill the blanks.",
  field: STRIP,
  blanks: [
    {
      accepted: ["moveEast"],
      wrong: [{ form: "moveSouth", reason: "South goes down a row. We want to stay in row 0." }],
      otherwise: "Bossy needs a move here. Which way is (2, 0)?",
    },
    {
      accepted: ["CARROT"],
      wrong: [{ form: "WHEAT", reason: "That is the crop we already planted." }],
      otherwise: "Name the crop the goal asks for.",
    },
  ],
};
const FILL_PROGRAM = "drone.moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.________();\ndrone.plant(Crop.________);\n";

// Server-run steps the concept's walk also needs (the format of steps.md, unchanged).
const TWEAK = {
  id: "B2.3.1/tweak",
  kind: "tweak",
  concept: "B2.3.1",
  title: "Pick the crop",
  wrapper: "strategy-body",
  goal: "Plant corn on the last tile.",
  hints: ["Look at the crop on the last plant line."],
  cases: { call: { run: true }, plot: { width: [5, 8], height: [1, 3] } },
};
const WRITE = {
  id: "B2.3.1/write",
  kind: "write",
  concept: "B2.3.1",
  title: "Plant two more",
  wrapper: "strategy-body",
  goal: "Plant wheat on the next two tiles.",
  hints: ["Move, then plant.", "Do it twice.", "drone.________();"],
  cases: { call: { run: true }, plot: { width: [5, 8], height: [1, 3] } },
};
const TWEAK_SCAFFOLD = "drone.moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.moveEast();\ndrone.plant(Crop./*<edit>*/CORN/*</edit>*/);\n";
const TWEAK_REFERENCE = "drone.moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.moveEast();\ndrone.plant(Crop./*<edit>*/WHEAT/*</edit>*/);\n";
const WRITE_SCAFFOLD = "drone.moveEast();\ndrone.plant(Crop.WHEAT);\n//<edit>\n// Move east and plant wheat once more.\n//</edit>\n";
const WRITE_REFERENCE = "drone.moveEast();\ndrone.plant(Crop.WHEAT);\n//<edit>\ndrone.moveEast();\ndrone.plant(Crop.WHEAT);\n//</edit>\n";

const CONCEPT_DIR = (root) => join(root, "content", "islands", "home-farm", "concepts", "B2.3.1");

function putBrowser(root, key, spec, program, file = "Strategy.java") {
  const dir = join(CONCEPT_DIR(root), "steps", key);
  writeJson(join(dir, "step.json"), spec);
  writeText(join(dir, "program", file), program);
}

function putServer(root, key, spec, scaffold, reference) {
  const dir = join(CONCEPT_DIR(root), "steps", key);
  writeJson(join(dir, "step.json"), spec);
  writeText(join(dir, "scaffold", "Strategy.java"), scaffold);
  writeText(join(dir, "reference", "Strategy.java"), reference);
}

/** A content tree: one island, the objective first-sprout (B2.3.1) and its concept with the 5-step walk. */
function fixture(name, { skip = [], walk = ["watch", "predict", "tweak", "fill", "write"] } = {}) {
  const root = join(scratch, name);
  cpSync(join(REPO_ROOT, "engine", "src", "farmbots", "api"), join(root, "engine", "src", "farmbots", "api"), { recursive: true });
  const spec = {
    id: "first-sprout",
    title: "First sprout",
    ib: { primary: "B2.3.1", subskills: ["a skill"] },
    wrapper: "strategy-body",
    unlocks: [],
    caseCount: 20,
    structureRules: [],
    roots: [],
    hints: ["Look.", "Do.", "x = ________;"],
    starter: { fails: "planted" },
    fakes: [],
  };
  writeText(join(root, "engine", "src", "farmbots", "islands", "homefarm", "FirstSproutChecks.java"), "// placeholder\n");
  const home = join(root, "content", "islands", "home-farm");
  writeJson(join(home, "island.json"), { id: "home-farm", name: "Home Farm", order: 1, goal: "Fields won't plant themselves.", hlOnly: false, live: false, objectives: ["first-sprout"] });
  writeJson(join(home, "objectives", "first-sprout", "spec.json"), spec);
  writeText(join(home, "objectives", "first-sprout", "lesson.md"), "# first-sprout\n");
  for (const dir of ["starter", "solution"]) writeText(join(home, "objectives", "first-sprout", dir, "Strategy.java"), "drone.moveEast();\n");
  writeJson(join(home, "concepts", "B2.3.1", "concept.json"), { code: "B2.3.1", steps: walk });
  putServer(root, "tweak", TWEAK, TWEAK_SCAFFOLD, TWEAK_REFERENCE);
  putServer(root, "write", WRITE, WRITE_SCAFFOLD, WRITE_REFERENCE);
  if (!skip.includes("watch")) putBrowser(root, "watch", WATCH, WATCH_PROGRAM);
  if (!skip.includes("predict")) putBrowser(root, "predict", PREDICT, PREDICT_PROGRAM);
  if (!skip.includes("fill")) putBrowser(root, "fill", FILL, FILL_PROGRAM);
  return root;
}

const CTX = (key) => ({ key, concept: "B2.3.1", crops: CROPS });

describe("validateBrowserStep: the schema", () => {
  it("accepts Script A's watch, predict and fill steps", () => {
    expect(validateBrowserStep(WATCH, "s", CTX("watch"))).toEqual([]);
    expect(validateBrowserStep(PREDICT, "s", CTX("predict"))).toEqual([]);
    expect(validateBrowserStep(FILL, "s", CTX("fill"))).toEqual([]);
  });

  it("accepts the grid form, a method call with literal args and a field with crops, moisture and readings", () => {
    const grid = copy(PREDICT);
    grid.question = {
      text: "Where does the corn land?",
      form: "grid",
      measure: { kind: "tile-with", crop: "CORN" },
      slips: [{ x: 1, y: 0, slip: "You counted one move." }],
      otherSlip: "Count the moveEast lines again.",
    };
    expect(validateBrowserStep(grid, "s", CTX("predict"))).toEqual([]);
    const method = copy(PREDICT);
    method.wrapper = "none";
    method.call = { method: "packs", params: ["int"], returns: "int", args: [20] };
    method.question = { text: "What does packs(20) return?", form: "choices", measure: { kind: "returns" }, choices: [1, 2, 3, 4].map((n) => ({ text: String(n), value: n })) };
    expect(validateBrowserStep(method, "s", CTX("predict"))).toEqual([]);
    const rich = copy(WATCH);
    rich.field = {
      width: 4,
      height: 2,
      crops: [{ x: 0, y: 0, crop: "WHEAT", ripe: true }, { x: 1, y: 1, crop: "CORN", ripe: false }],
      moisture: [{ x: 0, y: 0, value: 40 }],
      moistureReadings: [10, 55, 80],
    };
    expect(validateBrowserStep(rich, "s", CTX("watch"))).toEqual([]);
  });

  const mutate = (base, change) => {
    const clone = copy(base);
    change(clone);
    return clone;
  };

  it.each([
    ["watch", WATCH, "an unknown key", (s) => { s.extra = 1; }, 'unknown key "extra"'],
    ["watch", WATCH, "a missing goal", (s) => { delete s.goal; }, 'missing key "goal"'],
    ["watch", WATCH, "a missing field", (s) => { delete s.field; }, 'missing key "field"'],
    ["watch", WATCH, "a wrong id", (s) => { s.id = "B2.3.1/predict"; }, 'id must be "B2.3.1/watch"'],
    ["watch", WATCH, "a kind that is not the folder's", (s) => { s.kind = "fill"; }, 'kind must be "watch"'],
    ["watch", WATCH, "hints (server-run steps only)", (s) => { s.hints = ["x"]; }, '"hints" belongs to server-run steps'],
    ["watch", WATCH, "cases (server-run steps only)", (s) => { s.cases = {}; }, '"cases" belongs to server-run steps'],
    ["watch", WATCH, "a question on a watch", (s) => { s.question = {}; }, '"question" belongs to predict steps only'],
    ["watch", WATCH, "blanks on a watch", (s) => { s.blanks = []; }, '"blanks" belongs to fill steps only'],
    ["watch", WATCH, "side-by-side programs", (s) => { s.programs = []; }, '"programs" is not supported yet'],
    ["watch", WATCH, "a wrapper that is neither", (s) => { s.wrapper = "file"; }, 'wrapper must be "strategy-body" or "none"'],
    ["watch", WATCH, "a tick limit of 0", (s) => { s.tickLimit = 0; }, "tickLimit must be a whole number from 1 to 5000"],
    ["watch", WATCH, "a field without a width", (s) => { delete s.field.width; }, "field.width is required"],
    ["watch", WATCH, "a field range", (s) => { s.field.width = [4, 6]; }, "field.width is required"],
    ["watch", WATCH, "a field over 16 wide", (s) => { s.field.width = 17; }, "field.width is required, a whole number from 1 to 16"],
    ["watch", WATCH, "field.prices", (s) => { s.field.prices = [1]; }, '"field.prices" is not supported yet'],
    ["watch", WATCH, "field.shelf", (s) => { s.field.shelf = {}; }, '"field.shelf" is not supported yet'],
    ["watch", WATCH, "field.ledger", (s) => { s.field.ledger = {}; }, '"field.ledger" is not supported yet'],
    ["watch", WATCH, "a crop the engine lacks", (s) => { s.field.crops = [{ x: 0, y: 0, crop: "KALE", ripe: true }]; }, "crop the engine knows: WHEAT, CORN, PUMPKIN, CARROT"],
    ["watch", WATCH, "a crop with no ripe flag", (s) => { s.field.crops = [{ x: 0, y: 0, crop: "WHEAT" }]; }, "ripe is required"],
    ["watch", WATCH, "a crop off the field", (s) => { s.field.crops = [{ x: 9, y: 0, crop: "WHEAT", ripe: true }]; }, "must name a tile on the 5 x 1 field"],
    ["watch", WATCH, "a tile planted twice", (s) => { s.field.crops = [{ x: 0, y: 0, crop: "WHEAT", ripe: true }, { x: 0, y: 0, crop: "CORN", ripe: true }]; }, "repeats the tile (0, 0)"],
    ["watch", WATCH, "moisture over 100", (s) => { s.field.moisture = [{ x: 0, y: 0, value: 101 }]; }, "value must be a whole number from 0 to 100"],
    ["watch", WATCH, "readings over 100", (s) => { s.field.moistureReadings = [5, 200]; }, "moistureReadings must be 1 to 16 whole numbers"],
    ["watch", WATCH, "a method on a strategy-body step", (s) => { s.call = { method: "m", params: [], returns: "int", args: [] }; }, 'needs wrapper "none"'],
    ["watch", WATCH, "a call that is neither run nor a method", (s) => { s.call = {}; }, "call.method must be a Java method name"],
    ["watch", WATCH, "args that do not match params", (s) => { s.wrapper = "none"; s.call = { method: "m", params: ["int"], returns: "int", args: ["x"] }; }, "call.args[0] must be a int value"],
    ["watch", WATCH, "a param the vocabulary lacks", (s) => { s.wrapper = "none"; s.call = { method: "m", params: ["long"], returns: "int", args: [1] }; }, 'call.params[0] "long" is not supported yet'],
    ["predict", PREDICT, "no question", (s) => { delete s.question; }, 'missing key "question"'],
    ["predict", PREDICT, "a form that is neither", (s) => { s.question.form = "text"; }, 'question.form must be "choices"'],
    ["predict", PREDICT, "a measure the engine cannot read yet", (s) => { s.question.measure = { kind: "calls", method: "f" }; }, 'question.measure.kind "calls" is not supported yet'],
    ["predict", PREDICT, "an unknown measure", (s) => { s.question.measure = { kind: "mood" }; }, "question.measure.kind must be one of"],
    ["predict", PREDICT, "a choice without a value", (s) => { delete s.question.choices[0].value; }, "question.choices[0].value is required"],
    ["predict", PREDICT, "a tile value off the field", (s) => { s.question.choices[0].value = { x: 9, y: 0 }; }, "must be a tile {x, y} on the field"],
    ["predict", PREDICT, "a value of the wrong kind for the measure", (s) => { s.question.measure = { kind: "planted-count" }; }, "must be a whole number from 0 to 5"],
    ["predict", PREDICT, "choice values of two types", (s) => { s.question.measure = { kind: "watch", name: "x" }; s.question.choices.forEach((c, i) => { c.value = i === 0 ? "a" : i; }); }, "values must all be the same type"],
    ["predict", PREDICT, "a returns measure on a run step", (s) => { s.question.measure = { kind: "returns" }; }, 'measure "returns" needs a method call'],
    ["predict", PREDICT, "a tile-with measure of an unknown crop", (s) => { s.question.measure.crop = "KALE"; }, "question.measure.crop must be a crop the engine knows"],
    ["predict", PREDICT, "a grid with a measure that is not a tile", (s) => { s.question = { text: "How many?", form: "grid", measure: { kind: "planted-count" }, otherSlip: "No." }; }, "a grid question needs a measure whose answer is a tile"],
    ["predict", PREDICT, "a grid with no otherSlip", (s) => { s.question = { text: "Where?", form: "grid", measure: { kind: "position" } }; }, "question.otherSlip is required"],
    ["predict", PREDICT, "a grid slip off the field", (s) => { s.question = { text: "Where?", form: "grid", measure: { kind: "position" }, otherSlip: "No.", slips: [{ x: 8, y: 0, slip: "No." }] }; }, "question.slips[0] must name a tile"],
    ["predict", PREDICT, "choices on a grid", (s) => { s.question = { text: "Where?", form: "grid", measure: { kind: "position" }, otherSlip: "No.", choices: [] }; }, 'unknown key "question.choices"'],
    ["fill", FILL, "no blanks", (s) => { delete s.blanks; }, 'missing key "blanks"'],
    ["fill", FILL, "a blank without an otherwise line", (s) => { delete s.blanks[0].otherwise; }, "blanks[0].otherwise is required"],
    ["fill", FILL, "a blank with accepted forms that are not text", (s) => { s.blanks[0].accepted = [1]; }, "blanks[0].accepted must be a list"],
    ["fill", FILL, "a wrong form without a reason", (s) => { delete s.blanks[0].wrong[0].reason; }, "blanks[0].wrong[0].reason must be text"],
    ["fill", FILL, "an unknown blank key", (s) => { s.blanks[0].hint = "x"; }, 'unknown key "blanks[0].hint"'],
  ])("refuses (%s) %s", (kind, base, _name, change, expected) => {
    const errors = validateBrowserStep(mutate(base, change), "s", CTX(kind));
    expect(errors.some((error) => error.includes(expected)), `${expected} in ${JSON.stringify(errors)}`).toBe(true);
  });
});

describe("the loader", () => {
  it("loads the three browser steps with their programs, gate, features and a content hash", () => {
    const content = loadContent(fixture("load"));
    expect(content.errors).toEqual([]);
    expect(content.steps.map((step) => step.id)).toEqual(["B2.3.1/tweak", "B2.3.1/write"]);
    expect(content.browserSteps.map((step) => step.id)).toEqual(["B2.3.1/watch", "B2.3.1/predict", "B2.3.1/fill"]);
    expect(content.pendingBrowserSteps).toEqual([]);
    const watch = content.browserSteps[0];
    expect(watch).toMatchObject({ kind: "watch", concept: "B2.3.1", island: "home-farm", gate: "first-sprout", featuresUnlocked: [] });
    expect(watch.program.files).toEqual([{ name: "Strategy.java", text: WATCH_PROGRAM }]);
    expect(watch.contentHash).toMatch(/^[0-9a-f]{64}$/);
    expect(content.keyLocks).toEqual({ "home-farm": null });
  });

  it("derives a step's features from its gate objective and its own list", () => {
    const root = fixture("features");
    writeJson(join(CONCEPT_DIR(root), "steps", "watch", "step.json"), { ...WATCH, features: ["java.arraylist"] });
    const content = loadContent(root);
    expect(content.errors).toEqual([]);
    expect(content.browserSteps.find((step) => step.id === "B2.3.1/watch").featuresUnlocked).toEqual(["java.arraylist"]);
  });

  it("counts a listed step with no folder as pending, and as a problem only when steps are required", () => {
    // concept.json lists predict and fill, which have no folder yet.
    const root = fixture("pending", { skip: ["predict", "fill"] });
    const lenient = loadContent(root);
    expect(lenient.errors).toEqual([]);
    expect(lenient.pendingBrowserSteps).toEqual(["B2.3.1/predict", "B2.3.1/fill"]);
    expect(lenient.browserSteps.map((step) => step.id)).toEqual(["B2.3.1/watch"]);
    const strict = loadContent(root, { requireBrowserSteps: true });
    expect(strict.errors).toEqual([
      "content/islands/home-farm/concepts/B2.3.1/steps/predict/: missing (concept.json lists the browser step predict)",
      "content/islands/home-farm/concepts/B2.3.1/steps/fill/: missing (concept.json lists the browser step fill)",
    ]);
  });

  it("refuses a broken step.json, a missing program folder, an extra file, edit markers and a wrong program file", () => {
    const root = fixture("broken");
    writeJson(join(CONCEPT_DIR(root), "steps", "watch", "step.json"), { ...WATCH, extra: 1 });
    expect(loadContent(root).errors).toEqual([expect.stringContaining('watch/step.json: unknown key "extra"')]);

    const missing = fixture("no-program");
    rmSync(join(CONCEPT_DIR(missing), "steps", "watch", "program"), { recursive: true });
    expect(loadContent(missing).errors).toEqual([expect.stringContaining("steps/watch/program/ is missing")]);

    const extra = fixture("extra-file");
    writeText(join(CONCEPT_DIR(extra), "steps", "predict", "notes.md"), "x\n");
    expect(loadContent(extra).errors).toEqual([expect.stringContaining("steps/predict/notes.md: a predict step holds only step.json and program/")]);

    const markers = fixture("markers");
    putBrowser(markers, "watch", WATCH, "drone.plant(Crop./*<edit>*/WHEAT/*</edit>*/);\n");
    expect(loadContent(markers).errors).toEqual([expect.stringContaining("a watch step has no edit markers")]);

    const named = fixture("wrong-file");
    rmSync(join(CONCEPT_DIR(named), "steps", "watch", "program", "Strategy.java"));
    writeText(join(CONCEPT_DIR(named), "steps", "watch", "program", "Other.java"), "x\n");
    expect(loadContent(named).errors).toEqual([expect.stringContaining("must hold only Strategy.java (wrapper strategy-body)")]);
  });
});

describe("content:lint's browser step rules", () => {
  const loaded = (name) => {
    const content = loadContent(fixture(name));
    expect(content.errors).toEqual([]);
    return content;
  };
  const byId = (content, id) => content.browserSteps.find((step) => step.id === id);

  it("finds no problem in Script A's steps", () => {
    const content = loaded("lint-clean");
    for (const step of content.browserSteps) expect(browserStepStyleProblems(step), step.id).toEqual([]);
  });

  it("caps the goal at 40 words and the program at 25 lines, for every kind", () => {
    const content = loaded("lint-size");
    for (const step of content.browserSteps) {
      step.spec.goal = Array.from({ length: 41 }, () => "word").join(" ");
      step.program.files[0].text = step.kind === "fill" ? `${"a();\n".repeat(26)}${FILL_PROGRAM}` : "a();\n".repeat(26);
      const problems = browserStepStyleProblems(step);
      expect(problems, step.id).toEqual(expect.arrayContaining([expect.stringContaining("the goal is 41 words; the limit is 40")]));
      expect(problems.some((problem) => /^the program is \d+ lines; the limit is 25$/.test(problem)), step.id).toBe(true);
    }
  });

  it("keeps blanks out of a watch or predict program", () => {
    const content = loaded("lint-no-blanks");
    const watch = byId(content, "B2.3.1/watch");
    watch.program.files[0].text = "drone.________();\n";
    expect(browserStepStyleProblems(watch)).toEqual([`a watch program shows the whole program: it holds no blanks (${BLANK})`]);
    const predict = byId(content, "B2.3.1/predict");
    predict.program.files[0].text = "drone.________();\n";
    expect(browserStepStyleProblems(predict)).toEqual([`a predict program shows the whole program: it holds no blanks (${BLANK})`]);
  });

  it("refuses Java the player never sees, in a program and in a form", () => {
    expect(ibStyleProblems("var x = 1;")).toEqual(["uses var; IB-style Java never does (STYLE.md section 1)"]);
    expect(ibStyleProblems("Runnable r = () -> a();")[0]).toContain("a lambda or an arrow label");
    expect(ibStyleProblems("list.forEach(System.out::println);")[0]).toContain("a method reference");
    expect(ibStyleProblems("list.stream().count();")[0]).toContain("a stream");
    expect(ibStyleProblems("record P(int x) {}")[0]).toContain("a record");
    expect(ibStyleProblems("if (o instanceof String s) { }")[0]).toContain("instanceof pattern matching");
    expect(ibStyleProblems('String t = """\n  x""";')[0]).toContain("a text block");
    // words inside comments and strings are not code, and a plain instanceof test is fine
    expect(ibStyleProblems('// var x\nString v = "a -> b"; if (o instanceof String) { }')).toEqual([]);
    expect(ibStyleProblems("drone.plant(Crop.WHEAT);")).toEqual([]);
    const content = loaded("lint-ib");
    const watch = byId(content, "B2.3.1/watch");
    watch.program.files[0].text = "var x = 1;\n";
    expect(browserStepStyleProblems(watch)).toEqual(["the program uses var; IB-style Java never does (STYLE.md section 1)"]);
  });

  describe("predict", () => {
    it("wants exactly 4 choices with distinct text and distinct values", () => {
      const predict = byId(loaded("lint-choices"), "B2.3.1/predict");
      predict.spec.question.choices.pop();
      expect(browserStepStyleProblems(predict)).toEqual(["has 3 choices; a predict question has exactly 4"]);
      const repeat = byId(loaded("lint-choices-2"), "B2.3.1/predict");
      repeat.spec.question.choices[1].text = " (0, 0) ";
      repeat.spec.question.choices[3].value = { x: 2, y: 0 };
      expect(browserStepStyleProblems(repeat)).toEqual(["choice 2 repeats another choice's text", "choice 4 claims the same value as another choice"]);
      const long = byId(loaded("lint-choices-3"), "B2.3.1/predict");
      long.spec.question.choices[0].text = "x".repeat(61);
      expect(browserStepStyleProblems(long)).toEqual(["choice 1 is over 60 characters"]);
    });

    it("wants exactly 3 slips, each at most 25 words", () => {
      const predict = byId(loaded("lint-slips"), "B2.3.1/predict");
      delete predict.spec.question.choices[0].slip;
      expect(browserStepStyleProblems(predict)).toEqual(["2 choices carry a slip; exactly 3 must (each wrong choice names the exact slip) and the right choice has none"]);
      predict.spec.question.choices[0].slip = Array.from({ length: 26 }, () => "word").join(" ");
      predict.spec.question.choices[2].slip = "A slip on the right choice.";
      expect(browserStepStyleProblems(predict)).toEqual([
        "choice 1's slip is 26 words; the limit is 25",
        "4 choices carry a slip; exactly 3 must (each wrong choice names the exact slip) and the right choice has none",
      ]);
    });

    it("counts the goal and the question together against the 40 words", () => {
      const predict = byId(loaded("lint-bossy"), "B2.3.1/predict");
      predict.spec.goal = Array.from({ length: 30 }, () => "word").join(" ");
      predict.spec.question.text = Array.from({ length: 11 }, () => "word").join(" ");
      expect(browserStepStyleProblems(predict)).toEqual(["the goal and the question are 41 words together; the limit is 40 (a step screen holds at most 40 words of Bossy text)"]);
    });

    it("checks a grid question's slips: repeated tiles and long lines", () => {
      const predict = byId(loaded("lint-grid"), "B2.3.1/predict");
      predict.spec.question = {
        text: "Where does the corn land?",
        form: "grid",
        measure: { kind: "tile-with", crop: "CORN" },
        slips: [{ x: 1, y: 0, slip: "One." }, { x: 1, y: 0, slip: Array.from({ length: 26 }, () => "word").join(" ") }],
        otherSlip: "Count again.",
      };
      expect(browserStepStyleProblems(predict)).toEqual(["slip 2 is 26 words; the limit is 25", "slip 2 repeats the tile (1, 0)"]);
    });

    it("keeps the right answer in one position at most 40 percent of the time, from 5 choices-form predicts on", () => {
      const content = loaded("lint-position");
      const make = (right, index) => {
        const step = copy(content.browserSteps.find((entry) => entry.id === "B2.3.1/predict"));
        step.id = `B2.3.${index}/predict`;
        step.spec.question.choices.forEach((choice, at) => {
          if (at === right) delete choice.slip;
          else choice.slip = "A slip.";
        });
        return step;
      };
      expect(browserCrossProblems([0, 0, 0, 0].map(make))).toEqual([]);
      expect(browserCrossProblems([0, 0, 1, 2, 3].map(make))).toEqual([]);
      expect(browserCrossProblems([0, 0, 0, 1, 2].map(make))).toEqual(["home-farm: the right answer is choice 1 in 60 percent of its 5 predict steps; the limit is 40 percent. Reorder some choices"]);
      // a grid-form predict has no choices and is not counted: 4 choices-form steps are below the floor of 5
      const grid = make(0, 9);
      grid.spec.question = { text: "x", form: "grid", measure: { kind: "position" }, otherSlip: "No." };
      expect(browserCrossProblems([...[0, 0, 0, 1].map(make), grid])).toEqual([]);
    });
  });

  describe("fill", () => {
    const fillOf = (name) => byId(loaded(name), "B2.3.1/fill");

    it("wants 2 or 3 blanks of exactly 8 underscores, and as many entries as blanks", () => {
      const one = fillOf("lint-fill-one");
      one.program.files[0].text = "drone.moveEast();\ndrone.plant(Crop.________);\n";
      expect(browserStepStyleProblems(one)).toEqual(["the program has 1 blank; a fill step has 2 to 3", "the program has 1 blank but blanks lists 2: one entry per blank, in program order"]);
      const four = fillOf("lint-fill-four");
      four.program.files[0].text = "a(________, ________, ________, ________);\n";
      expect(browserStepStyleProblems(four)).toContain("the program has 4 blanks; a fill step has 2 to 3");
      const short = fillOf("lint-fill-short");
      short.program.files[0].text = FILL_PROGRAM.replace("drone.________()", "drone.____()");
      expect(browserStepStyleProblems(short)[0]).toContain("a blank that is not exactly 8 underscores standing alone");
      const glued = fillOf("lint-fill-glued");
      glued.program.files[0].text = FILL_PROGRAM.replace("drone.________()", "drone.go________()");
      expect(browserStepStyleProblems(glued)[0]).toContain("8 touching a letter");
    });

    it("lets a name keep a single underscore, such as MAX_VALUE", () => {
      const fill = fillOf("lint-fill-underscore");
      fill.program.files[0].text = `int m = Integer.MAX_VALUE;\n${FILL_PROGRAM}`;
      expect(browserStepStyleProblems(fill)).toEqual([]);
    });

    it("takes 1 to 6 accepted forms and at most 4 wrong ones", () => {
      const fill = fillOf("lint-fill-counts");
      fill.spec.blanks[0].accepted = [];
      fill.spec.blanks[1].accepted = ["a", "b", "c", "d", "e", "f", "g"];
      fill.spec.blanks[1].wrong = ["1", "2", "3", "4", "5"].map((form) => ({ form, reason: "No." }));
      expect(browserStepStyleProblems(fill)).toEqual([
        "blank 1 lists 0 accepted forms; a blank takes 1 to 6",
        "blank 2 lists 7 accepted forms; a blank takes 1 to 6",
        "blank 2 lists 5 wrong forms; the limit is 4",
      ]);
    });

    it("compares forms without spaces: a repeat, or a wrong form that is also accepted, is refused", () => {
      const fill = fillOf("lint-fill-forms");
      fill.spec.blanks[0].accepted = ["mid + 1", "mid+1"];
      fill.spec.blanks[0].wrong = [{ form: "1 + mid", reason: "No." }, { form: "mid +1", reason: "No." }];
      expect(browserStepStyleProblems(fill)).toEqual(['blank 1: "mid+1" is listed twice (matching ignores spaces, so "a + b" and "a+b" are one form)', 'blank 1: "mid +1" is listed twice (matching ignores spaces, so "a + b" and "a+b" are one form)']);
    });

    it("keeps a blank to one expression or name: no empty form, line break, semicolon, brace, blank or over 40 characters", () => {
      const fill = fillOf("lint-fill-shape");
      fill.spec.blanks[0].accepted = ["", "a;", "b\nc", "{ d }", "x".repeat(41), "________"];
      const problems = browserStepStyleProblems(fill);
      expect(problems).toEqual(
        expect.arrayContaining([
          "blank 1: an empty accepted form",
          'blank 1: accepted form "a;" holds a line break, a semicolon or a brace; a blank holds one expression or name',
          expect.stringContaining('accepted form "b\nc" holds a line break'),
          expect.stringContaining('accepted form "{ d }" holds'),
          expect.stringContaining("is over 40 characters"),
          'blank 1: accepted form "________" holds a blank',
        ]),
      );
    });

    it("caps reasons and otherwise lines at 25 words", () => {
      const fill = fillOf("lint-fill-words");
      const long = Array.from({ length: 26 }, () => "word").join(" ");
      fill.spec.blanks[0].wrong[0].reason = long;
      fill.spec.blanks[1].otherwise = long;
      expect(browserStepStyleProblems(fill)).toEqual(["blank 1, wrong form 1's reason is 26 words; the limit is 25", "blank 2's otherwise line is 26 words; the limit is 25"]);
    });

    it("refuses IB-unfriendly forms and a filled program that is not IB-style", () => {
      const fill = fillOf("lint-fill-ib");
      fill.spec.blanks[0].wrong.push({ form: "x -> y", reason: "No." });
      expect(browserStepStyleProblems(fill)).toEqual(['blank 1: wrong form "x -> y" uses a lambda or an arrow label; IB-style Java never does (STYLE.md section 1)']);
      const filled = fillOf("lint-fill-ib-2");
      filled.spec.blanks[0].accepted = ["var"];
      expect(browserStepStyleProblems(filled)).toEqual([
        'blank 1: accepted form "var" uses var; IB-style Java never does (STYLE.md section 1)',
        "the filled program uses var; IB-style Java never does (STYLE.md section 1)",
      ]);
    });
  });

  it("selects browser steps by island or by their gate challenge", () => {
    const content = loaded("lint-select");
    expect(selectBrowserSteps(content, {})).toHaveLength(3);
    expect(selectBrowserSteps(content, { objectives: ["first-sprout"] })).toHaveLength(3);
    expect(selectBrowserSteps(content, { islands: ["home-farm"] })).toHaveLength(3);
    expect(selectBrowserSteps(content, { islands: ["market-town"] })).toEqual([]);
  });
});

describe("content:gen's browser bodies", () => {
  const bodiesOf = (root) => JSON.parse(read(root, `${STEP_BODIES_DIR}/home-farm.generated.json`));

  it("writes every written step of an island in walk order, byte-identical across runs", () => {
    const root = fixture("gen");
    generateContent({ root });
    const first = read(root, `${STEP_BODIES_DIR}/home-farm.generated.json`);
    expect(generateContent({ root }).changed).toEqual([]);
    expect(read(root, `${STEP_BODIES_DIR}/home-farm.generated.json`)).toBe(first);
    expect(renderStepBodies(loadContent(root))[`${STEP_BODIES_DIR}/home-farm.generated.json`]).toBe(first);
    expect(bodiesOf(root).steps.map((step) => step.id)).toEqual(["B2.3.1/watch", "B2.3.1/predict", "B2.3.1/tweak", "B2.3.1/fill", "B2.3.1/write"]);
  });

  it("gives the browser what it shows and checks, and nothing the engine reads", () => {
    const root = fixture("gen-bodies");
    generateContent({ root });
    const [watch, predict, , fill] = bodiesOf(root).steps;
    expect(watch).toEqual({
      id: "B2.3.1/watch",
      kind: "watch",
      concept: "B2.3.1",
      title: "Lines run in order",
      goal: "Watch me. I do each line in order, top to bottom.",
      wrapper: "strategy-body",
      files: [{ name: "Strategy.java", content: WATCH_PROGRAM }],
      field: { width: 5, height: 1, crops: [], moisture: [], moistureReadings: [] },
      key: null,
    });
    expect(predict.question).toEqual({
      text: "Where does the corn land?",
      form: "choices",
      choices: [
        { text: "(0, 0)", slip: "plant runs after the moves, not before." },
        { text: "(1, 0)", slip: "You counted one move. Count both moveEast lines." },
        { text: "(2, 0)", slip: null },
        { text: "(3, 0)", slip: "That is one move too many." },
      ],
    });
    expect(fill.blanks[0]).toEqual({
      accepted: ["moveEast"],
      wrong: [{ form: "moveSouth", reason: "South goes down a row. We want to stay in row 0." }],
      otherwise: "Bossy needs a move here. Which way is (2, 0)?",
    });
    expect(fill.files[0].content).toBe(FILL_PROGRAM);
    for (const body of [watch, predict, fill]) {
      expect(Object.keys(body)).not.toEqual(expect.arrayContaining(["call", "tickLimit", "features", "measure"]));
      expect(JSON.stringify(body)).not.toContain('"value"');
      expect(body.key).toBeNull();
    }
  });

  it("writes a grid question with its slips, and leaves a listed step with no folder out", () => {
    const root = fixture("gen-grid", { skip: ["fill"] });
    writeJson(join(CONCEPT_DIR(root), "steps", "predict", "step.json"), {
      ...PREDICT,
      question: { text: "Where?", form: "grid", measure: { kind: "position" }, slips: [{ x: 1, y: 0, slip: "One move." }], otherSlip: "Count again." },
    });
    generateContent({ root });
    const steps = bodiesOf(root).steps;
    expect(steps.map((step) => step.id)).toEqual(["B2.3.1/watch", "B2.3.1/predict", "B2.3.1/tweak", "B2.3.1/write"]);
    expect(steps[1].question).toEqual({ text: "Where?", form: "grid", slips: [{ x: 1, y: 0, slip: "One move." }], otherSlip: "Count again." });
  });

  it("keeps browser steps out of StepIndex.java, the catalog and so the engine hash", () => {
    const withBrowser = fixture("gen-engine-a");
    const without = fixture("gen-engine-b", { skip: ["watch", "predict", "fill"] });
    const a = generateContent({ root: withBrowser });
    const b = generateContent({ root: without });
    expect(a.catalogHash).toBe(b.catalogHash);
    expect(read(withBrowser, STEP_INDEX_PATH)).toBe(read(without, STEP_INDEX_PATH));
    expect(read(withBrowser, STEP_INDEX_PATH)).not.toContain("watch");
    const catalog = JSON.parse(read(withBrowser, CATALOG_PATH));
    expect(catalog.steps.map((step) => step.id)).toEqual(["B2.3.1/tweak", "B2.3.1/write"]);
    // the concept's walk still names all five, so the registry's stepsOf sees them
    expect(catalog.concepts[0].steps).toEqual(["B2.3.1/watch", "B2.3.1/predict", "B2.3.1/tweak", "B2.3.1/fill", "B2.3.1/write"]);
  });

  it("changes the browser body, not the engine hash, when a browser step's text changes", () => {
    const root = fixture("gen-edit");
    const before = generateContent({ root }).catalogHash;
    writeJson(join(CONCEPT_DIR(root), "steps", "watch", "step.json"), { ...WATCH, goal: "Watch Bossy." });
    const result = generateContent({ root });
    expect(result.catalogHash).toBe(before);
    expect(result.changed).toEqual([`${STEP_BODIES_DIR}/home-farm.generated.json`]);
  });

  it("refuses the generation when a browser step breaks its schema, naming the file", () => {
    const root = fixture("gen-broken");
    writeJson(join(CONCEPT_DIR(root), "steps", "fill", "step.json"), { ...FILL, blanks: "x" });
    expect(() => generateContent({ root })).toThrow(/steps\/fill\/step\.json: blanks must be a list/);
  });
});

describe("the answer-key lock", () => {
  const lockPath = (root) => join(root, "content", "islands", "home-farm", KEYS_LOCK_FILE);

  it("merges a key into the body only when it was made for this very step", () => {
    const root = fixture("keys-merge");
    const content = loadContent(root);
    const watch = content.browserSteps[0];
    writeJson(lockPath(root), { keysVersion: 1, steps: { "B2.3.1/watch": { contentHash: watch.contentHash, key: { frames: [1, 2] } }, "B2.3.1/predict": { contentHash: "old", key: { answer: 2 } } } });
    generateContent({ root });
    const steps = JSON.parse(read(root, `${STEP_BODIES_DIR}/home-farm.generated.json`)).steps;
    expect(steps[0].key).toEqual({ frames: [1, 2] });
    expect(steps[1].key).toBeNull();
    expect(browserStepClientBody(watch, null).key).toBeNull();
  });

  it("reports a stale key, a key for a step that is gone and (when required) a missing key", () => {
    const root = fixture("keys-problems");
    const watch = loadContent(root).browserSteps[0];
    writeJson(lockPath(root), {
      keysVersion: 1,
      steps: { "B2.3.1/watch": { contentHash: watch.contentHash, key: {} }, "B2.3.1/predict": { contentHash: "old", key: {} }, "B2.3.9/watch": { contentHash: "x", key: {} } },
    });
    const content = loadContent(root);
    expect(content.errors).toEqual([]);
    const lenient = keyProblems(content, { requireKeys: false });
    expect(lenient).toEqual([
      `content/islands/home-farm/${KEYS_LOCK_FILE}: holds a key for B2.3.9/watch, which is not a browser step of home-farm: run content:verify`,
      "B2.3.1/predict: its answer key was made for an older version of the step: run content:verify",
    ]);
    const strict = [...lenient, "B2.3.1/fill: has no answer key in step-keys.lock.json: run content:verify"];
    expect(keyProblems(content, { requireKeys: true })).toEqual(strict);
    // Keys are required by default since every Home Farm browser step has one (2026-12-14).
    expect(keyProblems(content)).toEqual(strict);
  });

  it("has no problem while no lock exists and keys are not required", () => {
    expect(keyProblems(loadContent(fixture("keys-none")), { requireKeys: false })).toEqual([]);
  });

  it("refuses a lock file in the wrong shape", () => {
    const root = fixture("keys-shape");
    writeJson(lockPath(root), { steps: {} });
    expect(loadContent(root).errors).toEqual([expect.stringContaining('must be {"keysVersion": 1, "steps": {...}}; only content:verify writes it')]);
    writeJson(lockPath(root), { keysVersion: 1, steps: { "B2.3.1/watch": { contentHash: 3 } } });
    expect(loadContent(root).errors).toEqual([expect.stringContaining('"B2.3.1/watch" must be {contentHash, key}')]);
  });
});

describe("the coordinator's additions to the server-run rules", () => {
  const loaded = (name) => loadContent(fixture(name));
  const server = (content, id) => content.steps.find((step) => step.id === id);
  const FAKE_CTX = { key: "tweak", concept: "B2.3.1", crops: CROPS };

  it("requires a fake's fails, one of four values", () => {
    const ok = { ...TWEAK, fakes: [{ name: "wrong-crop", why: "Plants the wrong crop.", fails: "matches-goal" }] };
    expect(validateStep(ok, "s", FAKE_CTX)).toEqual([]);
    for (const fails of ["compile", "too-long", "gate"]) expect(validateStep({ ...ok, fakes: [{ ...ok.fakes[0], fails }] }, "s", FAKE_CTX)).toEqual([]);
    for (const bad of [{ name: "x", why: "y" }, { name: "x", why: "y", fails: "boom" }]) {
      expect(validateStep({ ...TWEAK, fakes: [bad] }, "s", FAKE_CTX)[0]).toContain("fakes must list {name, why, fails}");
    }
  });

  it("passes a loaded fake's why and fails on to content:verify", () => {
    const root = fixture("fakes-pass");
    writeJson(join(CONCEPT_DIR(root), "steps", "tweak", "step.json"), { ...TWEAK, fakes: [{ name: "same-crop", why: "Keeps the crop.", fails: "matches-goal" }] });
    writeText(join(CONCEPT_DIR(root), "steps", "tweak", "fakes", "same-crop", "Strategy.java"), TWEAK_SCAFFOLD);
    const content = loadContent(root);
    expect(content.errors).toEqual([]);
    expect(server(content, "B2.3.1/tweak").fakes[0]).toMatchObject({ name: "same-crop", why: "Keeps the crop.", fails: "matches-goal" });
  });

  it("caps titles at 30 characters and hints at 40 words", () => {
    const content = loaded("lint-title");
    const tweak = server(content, "B2.3.1/tweak");
    tweak.spec.title = "x".repeat(31);
    tweak.spec.hints = [Array.from({ length: 41 }, () => "word").join(" ")];
    expect(stepStyleProblems(tweak)).toEqual(["hint 1 is 41 words; the limit is 40", "the title is 31 characters; the limit is 30"]);
    const watch = content.browserSteps[0];
    watch.spec.title = "y".repeat(31);
    expect(browserStepStyleProblems(watch)).toEqual(["the title is 31 characters; the limit is 30"]);
  });

  it("refuses a number token with a leading zero or a type suffix", () => {
    const tweak = server(loaded("lint-token"), "B2.3.1/tweak");
    tweak.scaffold.region.given = "010";
    tweak.reference.region.given = "10L";
    expect(stepStyleProblems(tweak)).toEqual([
      'the highlighted token "010" has a leading zero (010 is octal 8): write the number plainly',
      'the reference\'s token "10L" has a type suffix: write the number plainly, no L',
    ]);
    tweak.scaffold.region.given = "0";
    tweak.reference.region.given = "-5";
    expect(stepStyleProblems(tweak)).toEqual([]);
  });
});

describe("the repo's own content", () => {
  // The pilot (B2.3.1 and B2.3.3 on Home Farm) landed on 2026-12-13 with whole walks; later concepts add steps.
  it("loads without errors, the pilot's browser steps included, with no listed step missing", () => {
    const content = loadContent(REPO_ROOT);
    expect(content.errors).toEqual([]);
    expect(content.browserSteps.map((step) => step.id)).toEqual(
      expect.arrayContaining(["B2.3.1/watch", "B2.3.1/predict", "B2.3.1/fill", "B2.3.3/watch", "B2.3.3/predict", "B2.3.3/fill"]),
    );
    expect(content.pendingBrowserSteps).toEqual([]);
  });
});
