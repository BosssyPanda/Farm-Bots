import { beforeAll, describe, expect, it } from "vitest";
import { judgedTheCode, runNote } from "@/lib/client/runNote";
import { loadSlipRules } from "@/lib/client/slipRules";
import { INFRA_NETWORK, INFRA_RUNNER, RUNNER_BUSY_MESSAGE, type Diagnostic, type RunResponseV2 } from "@/lib/runner/contract";
import { envelope, routeInfraError, submission } from "./fixtures/runReplies";

const sub = submission();
const asResponse = (value: Record<string, unknown>): RunResponseV2 => value as unknown as RunResponseV2;

function diagnostic(over: Partial<Diagnostic> = {}): Diagnostic {
  return { code: "x", file: "Strategy.java", line: 4, col: 1, endLine: 4, endCol: 5, message: "msg", ...over };
}

/** A reply that never reached an engine: no run, no verdict. */
function bare(status: string, diagnostics: Diagnostic[] = []): RunResponseV2 {
  return asResponse({
    v: 2, runId: null, objectiveId: "first-sprout", status, diagnostics, run: null, verdict: null,
    meta: { engineHash: "", elapsedMs: 1, frameBytes: 0 },
  });
}

const notYet = (reason: string, line: string, file: string | null = null, codeLine: number | null = null) => ({
  kind: "not-yet", reason, line, file, codeLine,
});

function withVerdict(verdict: Record<string, unknown>, runPart: Record<string, unknown> = {}): RunResponseV2 {
  const base = envelope(sub, { passed: false, runPart });
  return asResponse({ ...base, verdict: { ...(base.verdict as Record<string, unknown>), ...verdict } });
}

// The page loads these rules by itself (LiveRunKitProvider).
beforeAll(loadSlipRules);

describe("runNote", () => {
  it("passed", () => {
    expect(runNote(asResponse(envelope(sub, { passed: true })))).toEqual({ kind: "passed" });
  });

  it("ran: ok with no verdict (free plot)", () => {
    expect(runNote(asResponse(envelope(sub, { overrides: { verdict: null } })))).toEqual({ kind: "ran" });
  });

  it("checks-failed: counts the hidden tests, in the pass sheet's word (founder ruling 2026-12-13)", () => {
    expect(runNote(asResponse(envelope(sub, { passed: false })))).toEqual(notYet("checks-failed", "16 of 20 hidden tests passed"));
  });

  it("a step run: the matches-goal message is the line, whole (the counterexample, or a Fix step's symptom)", () => {
    const counterexample = "Wrong result. For the 5 by 2 field your code left corn at (1, 0); the goal has wheat there.";
    const response = withVerdict({
      cases: { passed: 0, total: 3 },
      checks: [
        { id: "completes", passed: true, message: null },
        { id: "matches-goal", passed: false, message: counterexample },
      ],
    });
    expect(runNote(response)).toEqual(notYet("checks-failed", counterexample));
    const symptom = withVerdict({
      cases: { passed: 1, total: 3 },
      checks: [
        { id: "completes", passed: true, message: null },
        { id: "matches-goal", passed: false, message: "Bossy leaves the last tile bare." },
      ],
    });
    expect(runNote(symptom)).toEqual(notYet("checks-failed", "Bossy leaves the last tile bare."));
  });

  it("a step run whose case did not finish shows why it did not finish, not the unjudged goal check", () => {
    const response = withVerdict({
      cases: { passed: 0, total: 3 },
      checks: [
        { id: "completes", passed: false, message: "Too slow. For the 5 by 2 field your code ran longer than 0.25 seconds." },
        { id: "matches-goal", passed: false, message: "Not checked. For the 5 by 2 field your code did not finish, so this check could not judge it." },
      ],
    });
    expect(runNote(response)).toEqual(notYet("checks-failed", "Too slow. For the 5 by 2 field your code ran longer than 0.25 seconds."));
  });

  it("a step run that ran out of ticks is still out-of-moves", () => {
    const response = withVerdict({
      checks: [
        { id: "completes", passed: false, message: "Out of ticks. For the 5 by 2 field your code used all 600 ticks before doubleIt returned." },
        { id: "matches-goal", passed: false, message: "Not checked. x" },
      ],
    });
    expect(runNote(response)).toEqual(notYet("out-of-moves", "Bossy ran out of moves before finishing"));
  });

  it("structure-check: all cases passed, the first failing check's own message", () => {
    const response = withVerdict({
      cases: { passed: 20, total: 20 },
      checks: [
        { id: "completes", passed: true, message: null },
        { id: "a", passed: true, message: null },
        { id: "uses-loop", passed: false, message: "Use a loop to do this." },
        { id: "b", passed: false, message: "Second failure." },
      ],
    });
    expect(runNote(response)).toEqual(notYet("structure-check", "Use a loop to do this."));
  });

  it("out-of-moves: the completes check says Out of ticks", () => {
    const response = withVerdict({
      checks: [{ id: "completes", passed: false, message: "Out of ticks. For case 2 your code used all 500 ticks." }],
    });
    expect(runNote(response)).toEqual(notYet("out-of-moves", "Bossy ran out of moves before finishing"));
  });

  it("out-of-moves: also when only a hidden test ran out, which the engine words as another hidden test", () => {
    const response = withVerdict({
      checks: [
        {
          id: "completes",
          passed: false,
          message: "Out of ticks on another hidden test. For the 9 by 1 field your code used all 500 ticks before count returned.",
        },
      ],
    });
    expect(runNote(response)).toEqual(notYet("out-of-moves", "Bossy ran out of moves before finishing"));
  });

  it("a visible run that used all its ticks is not out-of-moves when completes failed for another cause", () => {
    const response = withVerdict({}, { ticks: 5000, tickLimit: 5000 });
    expect(runNote(response)).toEqual(notYet("checks-failed", "16 of 20 hidden tests passed"));
  });

  it("compile-error with a line", () => {
    expect(runNote(bare("compile_error", [diagnostic({ line: 7 })]))).toEqual(
      notYet("compile-error", "Java refuses line 7. The mistake is there or just before it", "Strategy.java", 7),
    );
  });

  it("compile-error without a line", () => {
    expect(runNote(bare("compile_error", [diagnostic({ file: null, line: 0 })]))).toEqual(
      notYet("compile-error", "The code does not compile"),
    );
    expect(runNote(bare("compile_error"))).toEqual(notYet("compile-error", "The code does not compile"));
  });

  describe("compile-error in plain words", () => {
    // Each message is javac's own, captured on 2026-12-13 from JDK 17 javac with the engine's options (-g -proc:none):
    // PlayerCompiler passes getMessage(Locale.ENGLISH) through unchanged. tests/engine/local-runner.test.mjs runs
    // the same mistakes through the real engine.
    const at4 = (code: string, message: string) => bare("compile_error", [diagnostic({ code, message })]);

    it.each([
      ["compiler.err.expected", "';' expected", "Line 4 is missing a ; at the end"],
      ["compiler.err.expected", "')' expected", "Line 4 is missing a )"],
      ["compiler.err.cant.resolve.location.args", "cannot find symbol\n  symbol:   method moveEst()\n  location: variable drone of type Drone",
        "Line 4 calls moveEst, which Java does not know. Check the spelling"],
      ["compiler.err.cant.resolve.location.args", "cannot find symbol\n  symbol:   method plantt(int)\n  location: variable drone of type Drone",
        "Line 4 calls plantt, which Java does not know. Check the spelling"],
      ["compiler.err.cant.resolve.location", "cannot find symbol\n  symbol:   variable z\n  location: class Strategy",
        "Line 4 uses z, which Java does not know. Check the spelling"],
      ["compiler.err.cant.resolve.location", "cannot find symbol\n  symbol:   class Crops\n  location: class Strategy",
        "Line 4 uses Crops, which Java does not know. Check the spelling"],
      ["compiler.err.prob.found.req", "incompatible types: java.lang.String cannot be converted to int", "Line 4 uses a String where an int is needed"],
      ["compiler.err.prob.found.req", "incompatible types: int cannot be converted to boolean", "Line 4 uses an int where a boolean is needed"],
      ["compiler.err.prob.found.req", "incompatible types: java.util.ArrayList<java.lang.Integer> cannot be converted to int",
        "Line 4 uses an ArrayList<Integer> where an int is needed"],
      ["compiler.err.prob.found.req", "incompatible types: possible lossy conversion from double to int",
        "Line 4 turns a double into an int and could lose part of it"],
      ["compiler.err.missing.ret.stmt", "missing return statement", "The method that ends on line 4 must return a value"],
      ["compiler.err.unclosed.str.lit", "unclosed string literal", "Line 4 opens a \" but never closes it"],
      ["compiler.err.premature.eof", "reached end of file while parsing", "The code ends too soon: a } is missing"],
      ["compiler.err.var.might.not.have.been.initialized", "variable x might not have been initialized", "Line 4 uses x before it has a value"],
    ])("%s: %s", (code, message, line) => {
      expect(runNote(at4(code, message))).toEqual(notYet("compile-error", line, "Strategy.java", 4));
    });

    it.each([
      ["compiler.err.expected", "<identifier> expected"],
      ["compiler.err.expected4", "class, interface, enum, or record expected"],
      ["compiler.err.not.stmt", "not a statement"],
      ["compiler.err.prob.found.req", "incompatible types: unexpected return value"],
      ["compiler.err.cant.resolve.location", "cannot find symbol"],
    ])("a message the table does not know keeps the plain fallback: %s: %s", (code, message) => {
      expect(runNote(at4(code, message))).toEqual(notYet("compile-error", "Java refuses line 4. The mistake is there or just before it", "Strategy.java", 4));
    });

    it("a line-bound message without a place falls back to the code as a whole", () => {
      const unplaced = diagnostic({ code: "compiler.err.expected", message: "';' expected", file: null, line: 0, col: 0, endLine: 0, endCol: 0 });
      expect(runNote(bare("compile_error", [unplaced]))).toEqual(notYet("compile-error", "The code does not compile"));
    });

    it("the first placed error decides, as javac's later errors often follow from it", () => {
      const first = diagnostic({ code: "compiler.err.expected", message: "<identifier> expected", line: 3 });
      const second = diagnostic({ code: "compiler.err.prob.found.req", message: "incompatible types: int cannot be converted to boolean", line: 5 });
      expect(runNote(bare("compile_error", [first, second]))).toEqual(notYet("compile-error", "Java refuses line 3. The mistake is there or just before it", "Strategy.java", 3));
    });

    describe("typo lines: a plain reason only when the player's own line proves it", () => {
      // The messages are javac's own from the real engine (mistakes.mjs to mistakes4.mjs, 2026-12-23).
      const line = (code: string, message: string, content: string, n = 1): string => {
        const result = runNote(bare("compile_error", [diagnostic({ code, message, line: n })]), { files: [{ name: "Strategy.java", content }] });
        if (result.kind !== "not-yet") throw new Error("not a not-yet note");
        return result.line;
      };
      const general = (n: number) => `Java refuses line ${n}. The mistake is there or just before it`;

      it("a } with no { before it: only when the line starts with }", () => {
        const code = "compiler.err.expected4";
        expect(line(code, "class, interface, enum, or record expected", "drone.harvest();\n}", 2)).toBe("Line 2 has a } with no { before it");
        expect(line(code, "class, interface, enum, or record expected", "int a = 1;\ndrone.harvest();", 2)).toBe(general(2));
      });
      it("a capital letter too many: only when the small form is a known name", () => {
        const code = "compiler.err.non-static.cant.be.ref";
        const message = "non-static method harvest() cannot be referenced from a static context";
        expect(line(code, message, "Drone.harvest();")).toBe("Line 1 has a capital letter too many. A name such as drone starts small");
        expect(line(code, message, "Robot.harvest();")).toBe(general(1));
        expect(line(code, message, "int count = 1;\nCount.harvest();", 2)).toBe("Line 2 has a capital letter too many. A name such as drone starts small");
      });
      it("not a statement: not when a number is stuck to a letter", () => {
        const code = "compiler.err.not.stmt";
        expect(line(code, "not a statement", "drone.harvest;")).toBe("Line 1 uses harvest without (). A call ends with (), so type harvest()");
        expect(line(code, "not a statement", "int 2a = 3;")).toBe("Line 1 makes a name that starts with a digit. A name starts with a letter");
      });
      it("== where = is meant: only when the line starts with a name and ==", () => {
        const code = "compiler.err.not.stmt";
        const line2 = "Line 2 compares with ==. To store a value, type = instead";
        expect(line(code, "not a statement", "int a = 1;\na == 2;", 2)).toBe(line2);
        expect(line(code, "not a statement", "int[] a = {1, 2};\na[0] == 3;", 2)).toBe(line2);
        expect(line(code, "not a statement", "int a = 1;\na + 1;", 2)).toBe("Line 2 does nothing yet. A call ends with (), and a sum needs a name and = in front");
      });
      it("a call without (): only for a method of the game, of a text or of a list that takes no values", () => {
        const code = "compiler.err.cant.resolve.location";
        const missing = (name: string, location: string) => `cannot find symbol\n  symbol:   variable ${name}\n  location: ${location}`;
        expect(line(code, missing("ripe", "interface farmbots.api.Tile"), "if (drone.scan().ripe) {")).toBe("Line 1 uses ripe without (). A call ends with (), so type ripe()");
        expect(line(code, missing("x", "variable drone of type farmbots.api.Drone"), "int a = drone.x;")).toBe("Line 1 uses x without (). A call ends with (), so type x()");
        expect(line(code, missing("length", "variable s of type java.lang.String"), "int n = s.length;")).toBe("Line 1 uses length without (). A call ends with (), so type length()");
        expect(line("compiler.err.report.access", "size has private access in java.util.ArrayList", "int n = list.size;")).toBe("Line 1 uses size without (). A call ends with (), so type size()");
        // A name no type has, and a name that stands without a dot, stay a spelling question.
        expect(line(code, missing("rpe", "interface farmbots.api.Tile"), "if (drone.scan().rpe) {")).toBe("Line 1 uses rpe, which Java does not know. Check the spelling");
        expect(line(code, missing("x", "class Strategy"), "int a = x;")).toBe("Line 1 uses x, but the code has no x. Check the spelling, or use a name from the code");
      });
      it("a word Java does not know: says what is wrong with it when the code shows it (2026-12-24, the natural mistakes of the first variable lesson)", () => {
        const code = "compiler.err.cant.resolve.location";
        const missing = (kind: string, name: string, location = "class Strategy") => `cannot find symbol\n  symbol:   ${kind} ${name}\n  location: ${location}`;
        // The task says "holds PUMPKIN", so many write only that.
        expect(line(code, missing("variable", "PUMPKIN"), "Crop seed = PUMPKIN;")).toBe("Line 1 uses PUMPKIN alone. A crop needs Crop. in front: Crop.PUMPKIN");
        expect(line(code, missing("variable", "pumpkin"), "drone.plant(pumpkin);")).toBe("Line 1 uses pumpkin alone. A crop needs Crop. in front: Crop.PUMPKIN");
        // Right but for its capital letters: a type, a crop after Crop., the drone, a name the player made, a method.
        expect(line(code, missing("class", "crop"), "crop seed = pumpkin")).toBe("Line 1 uses crop. Java is exact about capital letters: type Crop");
        expect(line(code, missing("class", "string"), "string name = \"Bossy\";")).toBe("Line 1 uses string. Java is exact about capital letters: type String");
        expect(line(code, missing("variable", "pumpkin", "class farmbots.api.Crop"), "drone.plant(Crop.pumpkin);")).toBe("Line 1 uses pumpkin. Java is exact about capital letters: type PUMPKIN");
        expect(line(code, missing("variable", "Drone"), "Drone.moveEast();")).toBe("Line 1 uses Drone. Java is exact about capital letters: type drone");
        expect(line(code, missing("variable", "Seed"), "Crop seed = Crop.CORN;\ndrone.plant(Seed);", 2)).toBe("Line 2 uses Seed. Java is exact about capital letters: type seed");
        expect(line("compiler.err.cant.resolve.location.args", missing("method", "moveeast()", "variable drone of type farmbots.api.Drone"), "drone.moveeast();")).toBe("Line 1 uses moveeast. Java is exact about capital letters: type moveEast");
        // A variable without its type, also in a for.
        expect(line(code, missing("variable", "seed"), "seed = Crop.CORN;")).toBe("Line 1 gives seed a value, but seed is new. A new variable starts with its type, such as int or Crop");
        expect(line(code, missing("variable", "i"), "for (i = 0; i < 5; i++) {")).toBe("Line 1 gives i a value, but i is new. A new variable starts with its type, such as int or Crop");
        // Nothing the code proves: the general line.
        expect(line(code, missing("variable", "seeds"), "drone.plant(seeds);")).toBe("Line 1 uses seeds, which Java does not know. Check the spelling");
        expect(line(code, missing("variable", "seed"), "if (seed == Crop.CORN) {")).toBe("Line 1 uses seed, which Java does not know. Check the spelling");
        expect(line(code, missing("variable", "GRAPE", "class farmbots.api.Crop"), "drone.plant(Crop.GRAPE);")).toBe("Line 1 uses GRAPE, which Java does not know. Check the spelling");
      });
      it("length() on an array: only when Java names an array", () => {
        const code = "compiler.err.cant.resolve.location.args";
        const missing = (location: string) => `cannot find symbol\n  symbol:   method length()\n  location: ${location}`;
        expect(line(code, missing("variable a of type int[]"), "int b = a.length();")).toBe("Line 1 calls length() on an array. Leave out the ()");
        expect(line(code, missing("class int[]"), "int b = g[0].length();")).toBe("Line 1 calls length() on an array. Leave out the ()");
        expect(line(code, missing("variable list of type java.util.ArrayList<java.lang.Integer>"), "int b = list.length();")).toBe("Line 1: list is an ArrayList, and that has no length. Type list.size()");
      });
      it("the same name made twice: a variable, never a method; a for with commas is the comma line", () => {
        const code = "compiler.err.already.defined";
        expect(line(code, "variable count is already defined in method run(Drone,Farm)", "int count = 1;\nint count = 2;", 2))
          .toBe("Line 2 makes count again. To change count, leave out the type. For a second value, use a new name");
        expect(line(code, "method run(Drone,Farm) is already defined in class Strategy", "public void run() {}", 1)).toBe(general(1));
        expect(line(code, "variable i is already defined in method run(Drone,Farm)", "for (int i = 0, i < 3, i++) {"))
          .toBe("Line 1 needs a ; between the 3 parts of the for, not a comma");
      });
      it("a ; missing: in a for, in the middle, or at the end", () => {
        const code = "compiler.err.expected";
        expect(line(code, "';' expected", "for (int i = 0; i < 3 i++) {")).toBe("Line 1 is missing a ; between the parts of the for");
        expect(line(code, "';' expected", "int my count = 3;")).toBe("Line 1 needs a ; or a sign in the middle, or a name has a space. A name is 1 word, such as myCount");
        expect(line(code, "';' expected", "int a = 1")).toBe("Line 1 is missing a ; at the end");
      });
      it("else without if and a line after return: always", () => {
        expect(line("compiler.err.else.without.if", "'else' without 'if'", "} else {", 3)).toBe("The else on line 3 has no if. Check for a ; right after the if, and check the { }");
        expect(line("compiler.err.unreachable.stmt", "unreachable statement", "count = count + 1;", 2))
          .toBe("Line 2 can never run. The code before it always returns, stops the loop or never ends");
      });
      it("text in single quotes: only with 2 or more letters between", () => {
        const code = "compiler.err.unclosed.char.lit";
        expect(line(code, "unclosed character literal", "String a = 'wheat';")).toBe("Line 1 puts text in ' '. Text needs \" \"");
        expect(line(code, "unclosed character literal", "char a = 'a;")).toBe(general(1));
      });
      it("a sign Java does not know: names it, and curly quotes say what to type", () => {
        const code = "compiler.err.illegal.char";
        expect(line(code, "illegal character: '\\u201c'", "String a = \u201cwheat\u201d;")).toBe("Line 1 has the sign \u201c, which Java does not know. Type \" instead");
        expect(line(code, "illegal character: '#'", "# plant")).toBe("Line 1 has the sign #, which Java does not know");
      });
      it("wrong values in a call: what it needs, 'no values' for no arguments", () => {
        const one = "method plant in interface farmbots.api.Drone cannot be applied to given types;\n  required: farmbots.api.Crop\n  found:    no arguments\n  reason: actual and formal argument lists differ in length";
        expect(line("compiler.err.cant.apply.symbol", one, "drone.plant();")).toBe("Line 1 calls plant with the wrong values in the ( ). plant needs: Crop");
        const none = "method harvest in interface Drone cannot be applied to given types;\n  required: no arguments\n  found:    int\n  reason: actual and formal argument lists differ in length";
        expect(line("compiler.err.cant.apply.symbol", none, "drone.harvest(3);")).toBe("Line 1 puts something between the ( ) of harvest. They stay empty: type harvest()");
        expect(line("compiler.err.cant.apply.symbols", "no suitable method found for watch(int)\n    method Drone.watch(String,int) is not applicable", "drone.watch(3);"))
          .toBe("Line 1 calls watch with the wrong values in the ( )");
      });
      it("a sign between 2 things that do not fit: the 2 types", () => {
        const message = "bad operand types for binary operator '>'\n  first type:  java.lang.String\n  second type: int";
        expect(line("compiler.err.operator.cant.be.applied.1", message, "if (\"a\" > 1) {")).toBe("Line 1 uses > on a String and an int. They do not fit together");
      });
      it("a private value in another class: the name and the class", () => {
        expect(line("compiler.err.report.access", "power has private access in Machine", "return power * hours;", 7)).toBe("Line 7 uses power, but power is private in Machine");
      });
      it("a method started inside a method: only when the line starts with public, private or static", () => {
        const code = "compiler.err.illegal.start.of.expr";
        expect(line(code, "illegal start of expression", "a\nb\npublic boolean ripe() {", 3)).toBe("Line 3 starts in the wrong place. Check the lines above it for a missing } or )");
        expect(line(code, "illegal start of expression", "a\nb\nint a = ;", 3)).toBe(general(3));
        expect(line(code, "illegal start of expression", "public void go() {", 1)).toBe(general(1));
      });
      it("no files: the general line", () => {
        expect(runNote(bare("compile_error", [diagnostic({ code: "compiler.err.not.stmt", message: "not a statement", line: 3 })])))
          .toEqual(notYet("compile-error", general(3), "Strategy.java", 3));
      });
      it("a mistake on a page the player only reads says where to make the change", () => {
        const files = [{ name: "Press.java", content: "int a = 1\n", readOnly: true }, { name: "Machine.java", content: "class Machine {}\n" }];
        const locked = runNote(bare("compile_error", [diagnostic({ file: "Press.java", line: 7, code: "compiler.err.cant.resolve", message: "cannot find symbol" })]), { files });
        expect(locked).toEqual(notYet("compile-error", `${general(7)}. Press.java is locked: make your change in Machine.java`, "Press.java", 7));
        const open = runNote(bare("compile_error", [diagnostic({ file: "Machine.java", line: 1, code: "compiler.err.cant.resolve", message: "cannot find symbol" })]), { files });
        expect(open).toEqual(notYet("compile-error", general(1), "Machine.java", 1));
      });
    });

    it("entry-point: names the method the engine looked for, with no place (it is found by reflection, not at a line)", () => {
      const nowhere = { file: null, line: 0, col: 0, endLine: 0, endCol: 0 };
      const run = diagnostic({ code: "entry-point", ...nowhere, message: "Strategy.java needs public class Strategy with a public no-argument "
        + "constructor and the method public void run(Drone drone, Farm farm)." });
      expect(runNote(bare("compile_error", [run]))).toEqual(
        notYet("compile-error", "The code needs public class Strategy with the method public void run(Drone drone, Farm farm)"),
      );
      const harness = { ...run, message: "Strategy.java needs public class Strategy with a public no-argument constructor and the method int packs(int)." };
      expect(runNote(bare("compile_error", [harness]))).toEqual(
        notYet("compile-error", "The code needs public class Strategy with the method int packs(int)"),
      );
      const other = { ...run, message: "Strategy.java needs public class Strategy." };
      expect(runNote(bare("compile_error", [other]))).toEqual(notYet("compile-error", "Strategy.java needs public class Strategy."));
    });

    it("compiler.crash: the engine's own plain sentence, with no place", () => {
      const message = "The compiler could not handle this code; simplify deeply nested code.";
      const crash = diagnostic({ code: "compiler.crash", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message });
      expect(runNote(bare("compile_error", [crash]))).toEqual(notYet("compile-error", message));
    });
  });

  it("not-allowed: the Gate's first message with its position", () => {
    const response = bare("gate_error", [diagnostic({ code: "feature-locked", line: 3, message: "ArrayList is not unlocked yet." })]);
    expect(runNote(response)).toEqual(notYet("not-allowed", "ArrayList is not unlocked yet.", "Strategy.java", 3));
  });

  it("not-allowed without a place: a whole-program refusal has a null file and a null codeLine, together", () => {
    // The engine gives a refusal about the whole program (a missing loop inside a loop, a missing method) no file and line 0.
    const message = "This objective needs a loop inside another loop in the same method, in code that runs.";
    const whole = diagnostic({ code: "requires-nested-loop", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message });
    expect(runNote(bare("gate_error", [whole]))).toEqual(notYet("not-allowed", message, null, null));
    // A file without a line is not a place either: both fields stay null.
    expect(runNote(bare("gate_error", [{ ...whole, file: "Strategy.java" }]))).toEqual(notYet("not-allowed", message, null, null));
  });

  describe("crash", () => {
    const crash = (type: string, file: string | null = "Strategy.java", line: number | null = 5) =>
      runNote(asResponse(envelope(sub, { status: "runtime_error", runPart: { runtimeError: { type, message: "", file, line } } })));

    it.each([
      ["ArrayIndexOutOfBoundsException", "an index is outside the list"],
      ["IndexOutOfBoundsException", "an index is outside the list"],
      ["StringIndexOutOfBoundsException", "an index is outside the list"],
      ["NullPointerException", "something is null"],
      ["ArithmeticException", "division by zero"],
      ["StackOverflowError", "too many calls inside calls"],
      ["NumberFormatException", "the text is not a number"],
      ["ClassCastException", "a value has the wrong type"],
      ["ConcurrentModificationException", "a list changed while it was being looped over"],
      ["IllegalStateException", "IllegalStateException"],
    ])("%s", (type, plain) => {
      expect(crash(type)).toEqual(notYet("crash", `Line 5 crashed: ${plain}`, "Strategy.java", 5));
    });

    // Java's own message names the number, the text or the variable (each captured from the engine's JDK 17 on 2026-12-24).
    it.each([
      ["ArrayIndexOutOfBoundsException", "Index 3 out of bounds for length 3", "crashed: it asks for index 3, but the last index is 2"],
      ["IndexOutOfBoundsException", "Index -1 out of bounds for length 3", "crashed: it asks for index -1, but the first index is 0"],
      ["IndexOutOfBoundsException", "Index 0 out of bounds for length 0", "crashed: it asks for index 0, but the list is empty"],
      ["StringIndexOutOfBoundsException", "String index out of range: 6", "crashed: it asks for letter 6, but the text ends before that. The first letter is 0"],
      ["StringIndexOutOfBoundsException", "String index out of range: -1", "crashed: it asks for letter -1, but the first letter is 0"],
      ["StringIndexOutOfBoundsException", "begin 5, end 7, length 6", "crashed: it takes a part up to 7, but the text has 6 letters"],
      ["StringIndexOutOfBoundsException", "begin 5, end 3, length 6", "crashed: an index is outside the list"],
      ["NullPointerException", 'Cannot invoke "String.length()" because "found" is null', "crashed: found is null, so it holds nothing yet"],
      ["NullPointerException", 'Cannot read field "next" because "this.head" is null', "crashed: head is null, so it holds nothing yet"],
      ["NullPointerException", 'Cannot read field "next" because "<local4>" is null', "crashed: something is null"],
      ["NumberFormatException", 'For input string: "CARROT"', 'crashed: the text "CARROT" is not a number'],
      ["ArithmeticException", "/ by zero", "crashed: division by zero"],
      // The farm's own errors are sentences: they stand on the paper as they are, never as the name of a Java type.
      ["IllegalStateException", "Tile (1, 0) already has CORN: harvest it first.", "crashed. Tile (1, 0) already has CORN: harvest it first."],
      ["IllegalStateException", "Bossy can't move WEST from (0, 0): that is off the field.", "crashed. Bossy can't move WEST from (0, 0): that is off the field."],
      ["IllegalArgumentException", "plant needs a crop, such as Crop.WHEAT.", "crashed. plant needs a crop, such as Crop.WHEAT."],
      ["IllegalArgumentException", "too big", "crashed: too big"],
      ["TankFullException", "The tank is full.", "crashed: TankFullException: The tank is full."],
    ])("%s with its message: %s", (type, message, words) => {
      const response = asResponse(envelope(sub, { status: "runtime_error", runPart: { runtimeError: { type, message, file: "Strategy.java", line: 5 } } }));
      expect(runNote(response)).toEqual(notYet("crash", `Line 5 ${words}`, "Strategy.java", 5));
    });

    it("on a page the player only reads: that page is right, the other one gave it the wrong thing", () => {
      const files = [{ name: "Strategy.java", content: "", readOnly: true }, { name: "Ring.java", content: "" }];
      const at = (type: string, message: string) =>
        runNote(asResponse(envelope(sub, { status: "runtime_error", runPart: { runtimeError: { type, message, file: "Strategy.java", line: 23 } } })), { files });
      const locked = "Strategy.java is locked, and it is right: check what Ring.java gives it";
      expect(at("NegativeArraySizeException", "-2")).toEqual(notYet("crash", `Line 23 crashed: an array cannot have fewer than 0 places. ${locked}`, "Strategy.java", 23));
      expect(at("IllegalStateException", "The tile is empty.")).toEqual(notYet("crash", `Line 23 crashed. The tile is empty. ${locked}`, "Strategy.java", 23));
    });

    it("in a hidden test: the count, and for a locked page where to look", () => {
      const message = "Runtime error on another hidden test. For the operations [1, 2] your code threw NegativeArraySizeException (-2) at line 23 of Strategy.java.";
      const response = withVerdict({ cases: { passed: 16, total: 24 }, checks: [{ id: "completes", passed: false, message }] });
      expect(runNote(response)).toEqual(notYet("checks-failed", "16 of 24 hidden tests passed"));
      const files = [{ name: "Strategy.java", content: "", readOnly: true }, { name: "Ring.java", content: "" }];
      expect(runNote(response, { files })).toEqual(notYet("checks-failed", "16 of 24 hidden tests passed. Strategy.java is locked, and it is right: check what Ring.java gives it"));
      const step = withVerdict({ cases: { passed: 1, total: 3 }, checks: [{ id: "completes", passed: false, message }, { id: "matches-goal", passed: false, message: null }] });
      expect(runNote(step)).toEqual(notYet("checks-failed", "Runtime error on another hidden test. For the operations [1, 2] line 23 of Strategy.java crashed: an array cannot have fewer than 0 places."));
    });

    it("without a line", () => {
      expect(crash("NullPointerException", null, null)).toEqual(notYet("crash", "The code crashed: something is null"));
    });

    it("a name from Object's own keys is not a mapping", () => {
      expect(crash("toString")).toEqual(notYet("crash", "Line 5 crashed: toString", "Strategy.java", 5));
    });
  });

  it("time-limit: the player's program ran (run present): the loop words", () => {
    const ran = { ...bare("time_limit"), run: { frames: [] } } as unknown as RunResponseV2;
    expect(runNote(ran)).toEqual(notYet("time-limit", "The code took too long. A loop may never end, or run far too often"));
    expect(judgedTheCode(ran)).toBe(true);
  });

  it("time-limit with run null: the limit struck before the player's program began: infra_error's words, nothing judged", () => {
    expect(runNote(bare("time_limit"))).toEqual(notYet("server-error", "Something went wrong on our side. Run again"));
    expect(judgedTheCode(bare("time_limit"))).toBe(false);
  });

  it("memory-limit", () => {
    expect(runNote(bare("memory_limit"))).toEqual(notYet("memory-limit", "The code used too much memory"));
  });

  it("locked", () => {
    expect(runNote(bare("objective_locked"))).toEqual(notYet("locked", "This challenge is not open yet"));
  });

  it("too-many-runs", () => {
    expect(runNote(bare("runner_busy"))).toEqual(notYet("too-many-runs", RUNNER_BUSY_MESSAGE));
  });

  it("runs-used-up", () => {
    expect(runNote(bare("quota_exhausted"))).toEqual(notYet("runs-used-up", "The game's runs are used up for now. Try again later"));
  });

  it("offline: infra-network", () => {
    const response = bare("infra_error", [diagnostic({ code: INFRA_NETWORK, file: null, line: 0 })]);
    expect(runNote(response)).toEqual(notYet("offline", "The game could not reach the server. Check your connection"));
  });

  it("server-error: any other infra_error", () => {
    expect(runNote(asResponse(routeInfraError(INFRA_RUNNER)))).toEqual(notYet("server-error", "Something went wrong on our side. Run again"));
  });
});

describe("the Show me line after a run that was not right (founder, 23 Dec 2026)", () => {
  const closed = { hintsClosed: true, answerReady: true, notRightRuns: 1, unlocked: false };
  const oneMore = { hintsClosed: false, answerReady: true, notRightRuns: 1, unlocked: false };
  const open = { hintsClosed: false, answerReady: true, notRightRuns: 2, unlocked: true };
  const wrong = asResponse(envelope(sub, { passed: false }));
  const typo = bare("compile_error", [diagnostic({ code: "compiler.err.expected", message: "';' expected" })]);

  it("says the 3 approved lines, the one that is true now", () => {
    expect(runNote(wrong, { showMe: closed })).toEqual(notYet("checks-failed", "16 of 20 hidden tests passed. Next: change a line and press Run. Stuck? Open a hint."));
    expect(runNote(wrong, { showMe: oneMore })).toMatchObject({ line: "16 of 20 hidden tests passed. Next: change a line and press Run. After 1 more wrong run, the Show me button opens." });
    expect(runNote(wrong, { showMe: open })).toMatchObject({ line: "16 of 20 hidden tests passed. Next: change a line and press Run, or press Show me: it writes the answer into your code." });
  });

  it("a hint still closed wins, also after a typo or 2 wrong runs (Show me waits for the last hint)", () => {
    expect(runNote(typo, { showMe: { ...closed, notRightRuns: 3, unlocked: true } })).toMatchObject({ reason: "compile-error", line: expect.stringMatching(/Stuck\? Open a hint\.$/) });
  });

  it("a typo gets the line too, after its own sentence", () => {
    expect(runNote(typo, { showMe: oneMore })).toMatchObject({ reason: "compile-error", line: expect.stringMatching(/\. Next: change a line and press Run\. After 1 more wrong run, the Show me button opens\.$/) });
  });

  it("says nothing untrue: no worked answer, or no count that fits", () => {
    expect(runNote(wrong, { showMe: { ...open, answerReady: false } })).toEqual(notYet("checks-failed", "16 of 20 hidden tests passed"));
    expect(runNote(wrong, { showMe: { ...oneMore, notRightRuns: 0 } })).toEqual(notYet("checks-failed", "16 of 20 hidden tests passed"));
  });

  it("adds nothing without the option (lesson steps) and nothing to a pass or to our own faults", () => {
    expect(runNote(wrong)).toEqual(notYet("checks-failed", "16 of 20 hidden tests passed"));
    expect(runNote(asResponse(envelope(sub, { passed: true })), { showMe: open })).toEqual({ kind: "passed" });
    for (const status of ["infra_error", "runner_busy", "quota_exhausted", "objective_locked"]) {
      expect(runNote(bare(status), { showMe: open })).not.toMatchObject({ line: expect.stringContaining("Next:") });
    }
  });
});
