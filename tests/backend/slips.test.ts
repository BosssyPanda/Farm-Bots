// @vitest-environment node
// The natural slips of a beginner and what the paper says to them (lib/client/slips/). Every case holds javac's own diagnostics, taken from the
// real engine (JDK 17) on 2026-12-24, when 9 testers typed the natural wrong answers into every task of the game: before, most of these
// got "Check the spelling" for a word that is spelled right, or "Java refuses line 4".
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import cases from "./fixtures/slipCases.json";
import { runNote, type NoteFile } from "@/lib/client/runNote";
import { loadSlipRules, slipRules } from "@/lib/client/slipRules";
import type { RunResponseV2 } from "@/lib/runner/contract";
import { bareCode, madeIn, methodsIn, typedLines } from "@/lib/client/slips/code";
import { legalSlip } from "@/lib/client/slips/legal";
import { SLIP_LINES } from "@/lib/client/slips/sentences";

const filesOf = (record: object): NoteFile[] => Object.entries(record as Readonly<Record<string, string | undefined>>).flatMap(([name, content]) => (content === undefined ? [] : [{ name, content }]));
const GENERAL = /Check the spelling|Java refuses line/;

describe("the rules load apart from the page", () => {
  it("until they are there the older, general words stand; then the precise ones", async () => {
    const files = [{ name: "Strategy.java", content: "plant(seed);\n" }];
    const diagnostics = [{ file: "Strategy.java", line: 1, col: 1, endLine: 1, endCol: 6, code: "compiler.err.cant.resolve.location.args", message: "cannot find symbol\n  symbol:   method plant(farmbots.api.Crop)\n  location: class Strategy" }];
    const response = { status: "compile_error", diagnostics, run: null, verdict: null } as unknown as RunResponseV2;
    expect(slipRules()).toBeNull();
    expect(runNote(response, { files })).toMatchObject({ line: "Line 1 calls plant, which Java does not know. Check the spelling" });
    await loadSlipRules();
    expect(runNote(response, { files })).toMatchObject({ line: "Line 1 uses plant alone. It needs drone. in front: type drone.plant(seed)" });
  });
});

describe("what the paper says to a natural slip", () => {
  beforeAll(loadSlipRules);
  it.each(cases.map((each) => [each.name, each] as const))("%s", (_name, each) => {
    const files = filesOf(each.files);
    const start = "start" in each && each.start !== undefined && each.start !== null ? filesOf(each.start) : files.map((file) => ({ name: file.name, content: "" }));
    const response = { status: each.crash === null ? "compile_error" : "runtime_error", diagnostics: each.diagnostics, run: each.crash === null ? null : { runtimeError: each.crash }, verdict: null } as unknown as RunResponseV2;
    const note = runNote(response, { files, start });
    expect(note.kind === "not-yet" ? note.line : note.kind).toBe(each.says);
  });

  it("only a word that nothing in the code explains is a question of spelling", () => {
    expect(cases.filter((each) => GENERAL.test(each.says)).map((each) => each.name)).toEqual([
      "drone.plantseed", "near miss that must stay general", "helper never written", "none", "a method head with one double and a wrong name", "a store on purpose inside a test", "a crop name in capitals",
      "broken on purpose: notHere by dropLetter", "broken on purpose: notHere by dropQuotes", "broken on purpose: notHere by swapLetters",
    ]);
    expect(cases.length).toBeGreaterThan(200);
  });
});

describe("a line that is legal Java and still surely wrong", () => {
  const found = (now: string, start = "") => legalSlip([{ name: "Strategy.java", content: now }], [{ name: "Strategy.java", content: start }])?.slip.text ?? null;
  it("the ; right after if, for and while; not the end of a do loop, not a for with 3 parts", () => {
    expect(found("if (a > 2);\n    b = 1;\n")).toBe("Line 1 has a ; right after the ( ). The if ends there. Take the ; away");
    expect(found("while (a > (b + 1)) ;\n")).toBe("Line 1 has a ; right after the ( ). The while ends there. Take the ; away");
    expect(found("do {\n    a++;\n} while (a < 3);\n")).toBeNull();
    expect(found("for (int i = 0; i < 3; i++) {\n    a++;\n}\n")).toBeNull();
    expect(found("// if (a > 2);\nString s = \"if (a);\";\n")).toBeNull();
  });

  it("a line of the task itself is never named: in a Fix step it is the bug to find", () => {
    const task = "for (int i = 0; i < 3; i++);\n    drone.moveEast();\n";
    expect(found(task, task)).toBeNull();
    expect(found(`${task}drone.moveEast();\n`, task)).toBeNull();
  });

  it("a text compared with ==, a variable that hides the object's own", () => {
    expect(found('String job = "a";\nif (job == "hosted") {\n}\n')).toBe('Line 2 compares a text with ==. Type job.equals("hosted")');
    expect(found('if (job != "hosted") {\n}\n')).toBe('Line 1 compares a text with !=. Type !job.equals("hosted")');
    const cart = "public class Cart {\n    int position = 0;\n    Cart(int start) {\n        int position = start;\n    }\n}\n";
    expect(found(cart)).toBe("Line 4 makes a new position. To set the object's own position, leave out the type");
  });

  it("comes before the result of a wrong run, and a right run says nothing", () => {
    const files = [{ name: "Strategy.java", content: "if (a > 2);\n" }];
    const start = [{ name: "Strategy.java", content: "" }];
    const check = { id: "matches-goal", passed: false, message: "Wrong result." };
    const wrong = { status: "ok", diagnostics: [], run: null, verdict: { passed: false, checks: [check], cases: [] } } as unknown as RunResponseV2;
    expect(runNote(wrong, { files, start })).toMatchObject({ line: "Line 1 has a ; right after the ( ). The if ends there. Take the ; away. Wrong result.", codeLine: 1 });
    const right = { status: "ok", diagnostics: [], run: null, verdict: { passed: true, checks: [], cases: [] } } as unknown as RunResponseV2;
    expect(runNote(right, { files, start })).toEqual({ kind: "passed" });
  });
});

describe("never a word against a right program", () => {
  const read = (dir: string): NoteFile[] => readdirSync(dir).filter((name) => name.endsWith(".java")).map((name) => ({ name, content: readFileSync(join(dir, name), "utf8") }));
  it("no finished program and no variant of a challenge or a step holds a line these rules would name", () => {
    let programs = 0;
    const named: string[] = [];
    const look = (dir: string, start: NoteFile[]): void => {
      if (!existsSync(dir)) return;
      const files = read(dir);
      // A Fill's program has blanks: no program yet.
      if (files.length === 0 || files.some((file) => file.content.includes("________"))) return;
      programs += 1;
      const found = legalSlip(files, start);
      if (found !== null) named.push(`${dir}: ${found.slip.text}`);
    };
    for (const island of readdirSync("content/islands")) {
      const challenges = join("content/islands", island, "objectives");
      for (const id of existsSync(challenges) ? readdirSync(challenges) : []) {
        const start = read(join(challenges, id, "starter"));
        look(join(challenges, id, "solution"), start);
        const variants = join(challenges, id, "variants");
        for (const variant of existsSync(variants) ? readdirSync(variants) : []) look(join(variants, variant), start);
      }
      const concepts = join("content/islands", island, "concepts");
      for (const concept of existsSync(concepts) ? readdirSync(concepts) : []) {
        const steps = join(concepts, concept, "steps");
        for (const step of existsSync(steps) ? readdirSync(steps) : []) {
          look(join(steps, step, "program"), []);
          const variants = join(steps, step, "variants");
          for (const variant of existsSync(variants) ? readdirSync(variants) : []) look(join(variants, variant), []);
        }
      }
    }
    expect(named).toEqual([]);
    expect(programs).toBeGreaterThan(500);
  });
});

describe("reading the player's code", () => {
  it("blanks out notes and texts letter for letter", () => {
    const code = 'int a = 1; // b = 2;\nString s = "x; y \\" z"; /* c\n d */ char q = \';\';\n';
    const bare = bareCode(code);
    expect(bare).toHaveLength(code.length);
    expect(bare.split("\n")).toHaveLength(code.split("\n").length);
    expect(bare.replace(/ +/g, " ")).toBe('int a = 1; \nString s = " "; \n char q = \' \';\n');
  });

  it("knows where a name is made and where it ends", () => {
    const bare = bareCode("public class A {\n    int size = 0;\n    int half(int n) {\n        for (int i = 0; i < n; i++) {\n            int sum = i;\n        }\n        return n;\n    }\n}\n");
    expect(madeIn(bare).map(({ name, line, until, field }) => [name, line, until, field])).toEqual([["size", 2, 9, true], ["n", 3, 8, false], ["i", 4, 6, false], ["sum", 5, 6, false]]);
    expect(methodsIn(bare).map(({ name, type, line, last }) => [name, type, line, last])).toEqual([["half", "int", 3, 8]]);
  });

  it("knows the player's lines from the task's", () => {
    expect([...typedLines("a;\nb;\n  a;\n", "a;\n")]).toEqual([2, 3]);
  });
});

describe("the sentences", () => {
  it("are short, plain and in the game's own form", () => {
    for (const [name, text] of Object.entries(SLIP_LINES)) {
      expect(text, name).toMatch(/^(?:Line|The method that ends on line) \{n\}/);
      expect(text.split(/\s+/).length, name).toBeLessThanOrEqual(26);
      expect(text, name).toMatch(/^[\x20-\x7e]+$/);
      expect(text, name).not.toMatch(/\.$/);
    }
  });
});
