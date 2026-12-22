// The answer keys of the Watch, Predict and Fill steps (U3 and U4, engine half): scripts/content/keys.mjs builds the
// runs, reads the content tool's browser-run records, and writes step-keys.lock.json. The last test runs the real
// engine on the pilot's browser steps (B2.3.1 and B2.3.3 on Home Farm).

import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { keyPlanStep, keyPrograms, keysFrom, lockText, measure, writeKeyLocks } from "../../scripts/content/keys.mjs";
import { loadContent } from "../../scripts/content/lib.mjs";
import { prepareTool, runTool, toolFailure, writePlan } from "../../scripts/content/tool.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const content = loadContent(REPO_ROOT);
const step = (id) => content.browserSteps.find((candidate) => candidate.id === id);

/** A browser-run record as the tool prints it: frames action frames plus the end frame, each action on its own line. */
function record(stepId, program, { status = "ok", tiles = [], x = 0, y = 0, watches = {}, returned = null, frames = 2, message = null } = {}) {
  const ran = !["compile_error", "gate_error"].includes(status);
  return {
    kind: "browser-run",
    step: stepId,
    program,
    status,
    message,
    envelope: ran ? { run: { start: {}, frames: Array.from({ length: frames + 1 }, () => ({})), stdout: "", ops: { compares: 0, swaps: 0, probes: 0 } } } : null,
    lines: ran ? [...Array.from({ length: frames }, (_, index) => ({ file: "Strategy.java", line: index + 1 })), null] : null,
    end: ran ? { x, y, tick: frames, tiles, watches, returned } : null,
  };
}

describe("the runs a browser step makes", () => {
  it("are a Watch's or a Predict's program as written, with what the engine needs to run it on its field", () => {
    expect(keyPlanStep(step("B2.3.1/watch"))).toMatchObject({
      id: "B2.3.1/watch",
      harnessId: "b2-3-1-watch",
      wrapper: "strategy-body",
      call: { run: true },
      tickLimit: 600,
      field: { width: 5, height: 1 },
      programs: [{ name: "program", files: [{ name: "Strategy.java", content: "drone.moveEast();\ndrone.plant(Crop.WHEAT);\n" }] }],
    });
    expect(Array.isArray(keyPlanStep(step("B2.3.1/watch")).features)).toBe(true);
  });

  it("are, for a Fill, the canonical program, then each other accepted form and each wrong form of each blank, the others at their first form", () => {
    const programs = keyPrograms(step("B2.3.3/fill"));
    expect(programs.map((program) => program.name)).toEqual([
      "canonical",
      "blank-1-wrong-1",
      "blank-1-wrong-2",
      "blank-2-accepted-2",
      "blank-2-accepted-3",
      "blank-2-accepted-4",
      "blank-2-accepted-5",
      "blank-2-wrong-1",
      "blank-2-wrong-2",
    ]);
    expect(programs[0].files[0].content).toBe("for (int i = 0; i < 4; i++) {\n    drone.plant(Crop.CARROT);\n    drone.moveEast();\n}\n");
    expect(programs.at(-1)).toMatchObject({ blank: 2, form: "i + 1", role: "wrong" });
    expect(programs.at(-1).files[0].content.split("\n")[0]).toBe("for (int i = 0; i < 4; i + 1) {");
  });
});

describe("a measure", () => {
  const end = { x: 3, y: 1, tick: 9, tiles: [{ x: 2, y: 0, crop: "CORN", ripe: false }], watches: { total: 6, done: true }, returned: "8" };

  it("reads the engine's end state", () => {
    expect(measure({ kind: "tile-with", crop: "CORN" }, end)).toEqual({ value: { x: 2, y: 0 } });
    expect(measure({ kind: "crop-at", x: 2, y: 0 }, end)).toEqual({ value: "CORN" });
    expect(measure({ kind: "crop-at", x: 0, y: 0 }, end)).toEqual({ value: "NONE" });
    expect(measure({ kind: "position" }, end)).toEqual({ value: { x: 3, y: 1 } });
    expect(measure({ kind: "planted-count" }, end)).toEqual({ value: 1 });
    expect(measure({ kind: "ticks" }, end)).toEqual({ value: 9 });
    expect(measure({ kind: "watch", name: "total" }, end)).toEqual({ value: 6 });
    expect(measure({ kind: "returns" }, end)).toEqual({ value: 8 });
    expect(measure({ kind: "returns" }, { ...end, returned: "\"wheat\"" })).toEqual({ value: "wheat" });
  });

  it("names what it cannot read: not exactly one tile of the crop, a name never watched, no returned value", () => {
    expect(measure({ kind: "tile-with", crop: "WHEAT" }, end).problem).toBe("the field ends with 0 WHEAT tiles; a tile-with measure needs exactly 1");
    expect(measure({ kind: "watch", name: "count" }, end).problem).toBe('its program never gives drone.watch a value for "count"');
    expect(measure({ kind: "returns" }, { ...end, returned: null }).problem).toBe("its method returns no value");
  });
});

describe("a step's key", () => {
  it("for a Watch is its run and the line behind each frame; a program that takes no action, crashes or did not run has none", () => {
    const watch = step("B2.3.1/watch");
    const made = keysFrom([watch], [record(watch.id, "program", { frames: 2 })]);
    expect(made.problems).toEqual([]);
    expect(made.keys.get(watch.id).lines).toEqual([{ file: "Strategy.java", line: 1 }, { file: "Strategy.java", line: 2 }, null]);
    expect(keysFrom([watch], [record(watch.id, "program", { frames: 0 })]).problems).toEqual([
      "B2.3.1/watch: its program takes no action; a watch step needs at least 1 action to show (a move, plant, harvest or scan)",
    ]);
    expect(keysFrom([watch], [record(watch.id, "program", { status: "runtime_error", message: "ArithmeticException: / by zero" })]).problems).toEqual([
      "B2.3.1/watch: its program stops with a runtime error (ArithmeticException: / by zero)",
    ]);
    expect(keysFrom([watch], []).problems).toEqual(["B2.3.1/watch: the engine reported no run for program"]);
    const cut = record(watch.id, "program", { frames: 2 });
    cut.envelope.run.frames.pop();
    expect(keysFrom([watch], [cut]).problems).toEqual(["B2.3.1/watch: its run is too long to replay whole; shorten the program"]);
  });

  it("for a Predict holds the index of the choice that claims the engine's answer, which must be the choice without a slip", () => {
    const predict = step("B2.3.1/predict");
    const at = (x) => [record(predict.id, "program", { frames: 3, x, tiles: [{ x, y: 0, crop: "CORN", ripe: false }] })];
    expect(keysFrom([predict], at(2)).keys.get(predict.id)).toMatchObject({ choice: 2 });
    expect(keysFrom([predict], at(4)).problems).toEqual(["B2.3.1/predict: the engine's answer is (4, 0); no choice claims it"]);
    expect(keysFrom([predict], at(1)).problems).toEqual([
      "B2.3.1/predict: the engine's answer is (1, 0), choice 2, but that choice has a slip; the right choice has none",
    ]);
  });

  it("for a grid Predict holds the engine's tile, which question.slips must not give a slip", () => {
    const predict = step("B2.3.1/predict");
    const grid = {
      ...predict,
      spec: { ...predict.spec, question: { text: "Where?", form: "grid", measure: predict.spec.question.measure, slips: [{ x: 1, y: 0, slip: "One move." }], otherSlip: "No." } },
    };
    const at = (x) => [record(grid.id, "program", { tiles: [{ x, y: 0, crop: "CORN", ripe: false }] })];
    expect(keysFrom([grid], at(2)).keys.get(grid.id)).toMatchObject({ tile: { x: 2, y: 0 } });
    expect(keysFrom([grid], at(1)).problems).toEqual([
      "B2.3.1/predict: the engine's answer is (1, 0), but question.slips gives that tile a slip; the right tile has none",
    ]);
  });

  it("for a Fill is the canonical program's run, made only when each accepted form ends the same way and each wrong form does not", () => {
    const fill = step("B2.3.3/fill");
    const right = [{ x: 0, y: 0, crop: "CARROT", ripe: false }];
    const records = (changes = {}) =>
      keyPrograms(fill).map((program) => changes[program.name] ?? record(fill.id, program.name, program.role === "wrong" ? { tiles: [], x: 3 } : { tiles: right }));
    const made = keysFrom([fill], records());
    expect(made.problems).toEqual([]);
    expect(made.keys.get(fill.id)).toEqual({ run: records()[0].envelope.run, lines: records()[0].lines });
    expect(keysFrom([fill], records({ "blank-2-accepted-3": record(fill.id, "blank-2-accepted-3", { tiles: [] }) })).problems).toEqual([
      'B2.3.3/fill: blank 2 accepts "i = i + 1", but the program with it ends differently from the program with "i++"',
    ]);
    expect(keysFrom([fill], records({ "blank-2-accepted-2": record(fill.id, "blank-2-accepted-2", { status: "compile_error", message: "not a statement" }) })).problems)
      .toEqual(['B2.3.3/fill: blank 2 accepts "i += 1", but the program with it does not compile (not a statement)']);
    expect(keysFrom([fill], records({ "blank-1-wrong-1": record(fill.id, "blank-1-wrong-1", { tiles: right }) })).problems).toEqual([
      'B2.3.3/fill: blank 1 lists "3" as wrong, but the program with it ends exactly as with "4"',
    ]);
    expect(keysFrom([fill], records({ "blank-2-wrong-1": record(fill.id, "blank-2-wrong-1", { status: "out_of_ticks", tiles: right }) })).problems).toEqual([]);
  });
});

describe("step-keys.lock.json", () => {
  it("has one line per step, sorted by id", () => {
    expect(lockText({})).toBe('{\n  "keysVersion": 1,\n  "steps": {}\n}\n');
    expect(lockText({ "B/watch": { contentHash: "h2", key: { lines: [null] } }, "A/watch": { contentHash: "h1", key: { lines: [] } } })).toBe(
      '{\n  "keysVersion": 1,\n  "steps": {\n    "A/watch": {"contentHash":"h1","key":{"lines":[]}},\n    "B/watch": {"contentHash":"h2","key":{"lines":[null]}}\n  }\n}\n',
    );
  });

  it("gets each new key; a step that ran without a key loses its entry, and a step that did not run keeps the one it had", () => {
    const root = mkdtempSync(join(tmpdir(), "farm-bots-keys-"));
    try {
      mkdirSync(join(root, "content", "islands", "home-farm"), { recursive: true });
      const steps = ["A/watch", "B/watch", "C/watch"].map((id, index) => ({ id, island: "home-farm", contentHash: `h${index + 1}` }));
      const fake = {
        islands: [{ id: "home-farm" }, { id: "market-town" }],
        browserSteps: steps,
        keyLocks: { "home-farm": { steps: { "B/watch": { contentHash: "old", key: { b: 1 } }, "C/watch": { contentHash: "h3", key: { c: 1 } } } } },
      };
      const keys = new Map([["A/watch", { a: 1 }]]);
      expect(writeKeyLocks(root, fake, steps.slice(0, 2), keys)).toEqual(["content/islands/home-farm/step-keys.lock.json"]);
      expect(JSON.parse(readFileSync(join(root, "content", "islands", "home-farm", "step-keys.lock.json"), "utf8"))).toEqual({
        keysVersion: 1,
        steps: { "A/watch": { contentHash: "h1", key: { a: 1 } }, "C/watch": { contentHash: "h3", key: { c: 1 } } },
      });
      expect(writeKeyLocks(root, fake, steps.slice(0, 2), keys)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("the real engine on the pilot's browser steps", () => {
  it("makes a key for each of them: the Predict answers, and the Watch's lines and watched values", async () => {
    const tool = prepareTool({ root: REPO_ROOT });
    const planFile = join(REPO_ROOT, "build", "content-tool", "plan-keys-test.json");
    writePlan(planFile, { browserSteps: content.browserSteps.map(keyPlanStep) });
    const result = await runTool(tool, "keys", planFile);
    expect(toolFailure(result)).toBeNull();
    expect(result.records.filter((item) => item.kind === "problem")).toEqual([]);
    const made = keysFrom(content.browserSteps, result.records);
    expect(made.problems).toEqual([]);
    expect([...made.keys.keys()].sort()).toEqual(content.browserSteps.map((item) => item.id).sort());
    expect(made.keys.get("B2.3.1/predict").choice).toBe(2);
    expect(made.keys.get("B2.3.3/predict").choice).toBe(1);
    const watch = made.keys.get("B2.3.3/watch");
    expect(watch.lines).toEqual([...[3, 4, 3, 4, 3, 4].map((line) => ({ file: "Strategy.java", line })), null]);
    expect(watch.run.frames[0].w).toEqual({ i: 0 });
  }, 240_000);
});
