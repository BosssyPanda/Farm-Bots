import { describe, expect, it } from "vitest";
import { sentenceAt, wordCount, MAX_SENTENCE_WORDS } from "@/lib/debug/sentence";
import { frameAt, parseTrace, readsAt, tagsFor, varsAt, type DebugStep } from "@/lib/debug/trace";
import { SUM_THE_ROW_CODE, SUM_THE_ROW_TRACE } from "@/tests/fixtures/stepByStepSumTheRow";

const lines = SUM_THE_ROW_CODE.split("\n");
const lineOf = (step: DebugStep): string => lines[step.l - 1] ?? "";
const steps = SUM_THE_ROW_TRACE.steps;

describe("sentences, one test for every kind of step", () => {
  it("a new variable: starts at", () => {
    expect(sentenceAt(steps, 0, lineOf(steps[0] as DebugStep))).toBe("Line 1: width starts at 8.");
  });
  it("a changed variable with a reading: the sentence of the picture", () => {
    const at = steps.findIndex((s) => s.k === "set" && s.v?.[0]?.n === "total" && s.v[0].was === "5");
    expect(at).toBeGreaterThan(0);
    expect(sentenceAt(steps, at, lineOf(steps[at] as DebugStep))).toBe("Line 4: total was 5. Bossy read 9, so total is 14.");
  });
  it("a changed variable without a reading", () => {
    const step: DebugStep = { f: 0, l: 2, d: 0, m: "Strategy.run", k: "set", v: [{ n: "x", to: "2", was: "1" }], i: 3 };
    expect(sentenceAt([step], 0, "x++")).toBe("Line 2: x was 1, now it is 2.");
  });
  it("a new variable with a reading", () => {
    const step: DebugStep = { f: 0, l: 1, d: 0, m: "Strategy.run", k: "set", v: [{ n: "total", to: "7" }], r: [{ q: "drone.scan().moisture()", a: "7" }], i: 0 };
    expect(sentenceAt([step], 0, "")).toBe("Line 1: Bossy read 7, so total starts at 7.");
  });
  it("2 and 3 changes, and a set that changes nothing", () => {
    const two: DebugStep = { f: 0, l: 5, d: 0, m: "Strategy.run", k: "set", v: [{ n: "a", to: "1", was: "0" }, { n: "b", to: "2", was: "1" }], i: 1 };
    expect(sentenceAt([two], 0)).toBe("Line 5: a is now 1 and b is now 2.");
    const three: DebugStep = { ...two, v: [...(two.v ?? []), { n: "c", to: "3" }] };
    expect(sentenceAt([three], 0)).toBe("Line 5: 3 variables get new values.");
    expect(sentenceAt([{ ...two, v: [] }], 0)).toBe("Line 5: nothing changes.");
  });
  it("a loop test: yes goes on, no ends", () => {
    const yes = steps.find((s) => s.k === "test" && s.l === 3 && s.t?.a === true) as DebugStep;
    const no = steps.find((s) => s.k === "test" && s.l === 3 && s.t?.a === false) as DebugStep;
    expect(sentenceAt([yes], 0, "for (int x = 0; x < 5; x++) {")).toBe(`Line 3: is ${yes.t?.as}? Yes, so the loop goes on.`);
    expect(sentenceAt([no], 0, "for (int x = 0; x < 5; x++) {")).toBe(`Line 3: is ${no.t?.as}? No, so the loop ends.`);
  });
  it("an if test", () => {
    const test: DebugStep = { f: 0, l: 7, d: 0, m: "Strategy.run", k: "test", t: { q: "total >= 30", as: "15 >= 30", a: false }, i: 9 };
    expect(sentenceAt([test], 0, "if (total >= 30) {")).toBe("Line 7: is 15 >= 30? No, so Bossy skips it.");
    expect(sentenceAt([{ ...test, t: { q: "total >= 30", as: "35 >= 30", a: true } }], 0, "if (total >= 30) {")).toBe("Line 7: is 35 >= 30? Yes, so Bossy goes inside.");
  });
  it("calls: a move, a plant, a harvest, a read, another method", () => {
    const base = { f: 0, l: 4, d: 0, m: "Strategy.run", k: "call", i: 2 } as const;
    expect(sentenceAt([base], 0, "    drone.moveEast();")).toBe("Line 4: Bossy moves 1 tile east.");
    expect(sentenceAt([{ ...base, r: [{ q: "drone.moveEast()", a: "" }] }], 0)).toBe("Line 4: Bossy moves 1 tile east.");
    expect(sentenceAt([{ ...base, r: [{ q: "drone.plant(Crop.WHEAT)", a: "" }] }], 0)).toBe("Line 4: Bossy plants wheat.");
    expect(sentenceAt([{ ...base, r: [{ q: "drone.harvest()", a: "" }] }], 0)).toBe("Line 4: Bossy tries to harvest here.");
    expect(sentenceAt([{ ...base, r: [{ q: "drone.scan().moisture()", a: "8" }] }], 0)).toBe("Line 4: Bossy read 8.");
    expect(sentenceAt([base, { ...base, l: 9, d: 1, m: "Strategy.packs", k: "set" }], 0)).toBe("Line 4: jumps into packs.");
    expect(sentenceAt([base], 0)).toBe("Line 4: calls a method.");
  });
  it("a return, with and without a value", () => {
    const back: DebugStep = { f: 0, l: 6, d: 1, m: "Strategy.packs", k: "return", g: "3", i: 4 };
    expect(sentenceAt([back], 0)).toBe("Line 6: packs gives back 3.");
    expect(sentenceAt([{ ...back, g: undefined }], 0)).toBe("Line 6: packs is done.");
  });
  it("the end and a stop", () => {
    expect(sentenceAt(steps, steps.length - 1)).toBe("The program is finished.");
    const stop: DebugStep = { f: 0, l: 3, d: 0, m: "Strategy.run", k: "stop", e: "Bossy tried to read a tile outside the field.", i: 5 };
    expect(sentenceAt([stop], 0)).toBe("Line 3: Bossy tried to read a tile outside the field.");
  });
  it("never more than 14 words: a long test or a long error is shortened", () => {
    const long: DebugStep = { f: 0, l: 2, d: 0, m: "Strategy.run", k: "test", t: { q: "a", as: "1 < 5 && total > 100 && x != 3 && y == 7", a: true }, i: 0 };
    expect(wordCount(sentenceAt([long], 0, "while (a) {"))).toBeLessThanOrEqual(MAX_SENTENCE_WORDS);
    const stop: DebugStep = { f: 0, l: 3, d: 0, m: "Strategy.run", k: "stop", e: "This is a very long plain error line that goes on and on and on and on and on.", i: 5 };
    const text = sentenceAt([stop], 0);
    expect(wordCount(text)).toBeLessThanOrEqual(MAX_SENTENCE_WORDS);
    expect(text.endsWith("…")).toBe(true);
  });
  it("every step of the fixture fits in 14 words", () => {
    steps.forEach((step, n) => expect(wordCount(sentenceAt(steps, n, lineOf(step)))).toBeLessThanOrEqual(MAX_SENTENCE_WORDS));
  });
});

describe("variables, tags and the field's frame", () => {
  it("the state at a step is the sum of the changes so far, and the changed one says was", () => {
    const at = steps.findIndex((s) => s.k === "set" && s.v?.[0]?.n === "total" && s.v[0].was === "5");
    const vars = varsAt(steps, at);
    expect(vars.map((v) => [v.n, v.to, v.changed])).toEqual([["width", "8", false], ["total", "14", true], ["x", "1", false]]);
    expect(vars[1]?.was).toBe("5");
  });
  it("a call that returned starts clean the next time (recursion, a method used twice)", () => {
    const run: DebugStep[] = [
      { f: 0, l: 1, d: 0, m: "Strategy.run", k: "call", i: -1 },
      { f: 0, l: 5, d: 1, m: "Strategy.twice", k: "set", v: [{ n: "k", to: "1" }], i: -1 },
      { f: 0, l: 6, d: 1, m: "Strategy.twice", k: "return", g: "2", i: -1 },
      { f: 0, l: 2, d: 0, m: "Strategy.run", k: "call", i: -1 },
      { f: 0, l: 5, d: 1, m: "Strategy.twice", k: "set", v: [{ n: "k", to: "9" }], i: -1 },
    ];
    expect(varsAt(run, 4).map((v) => [v.n, v.to, v.was])).toEqual([["k", "9", null]]);
  });
  it("more than 3 variables: the 3 on the line are tagged, the others go to the quiet row", () => {
    const vars = ["a", "b", "c", "d", "e"].map((n) => ({ n, to: "1", changed: n === "a", was: null }));
    const { tags, rest } = tagsFor(vars, "a = b + c + d;");
    expect(tags.map((t) => t.n)).toEqual(["a", "b", "c"]);
    expect(rest.map((t) => t.n)).toEqual(["d", "e"]);
  });
  it("the field's frame is the step's i, kept inside the run", () => {
    expect(frameAt(steps, 0, 40)).toBe(-1);
    expect(frameAt([{ f: 0, l: 1, d: 0, m: "m", k: "set", i: 99 }], 0, 10)).toBe(9);
    expect(frameAt([{ f: 0, l: 1, d: 0, m: "m", k: "set", i: 3 }], 5, 10)).toBe(3);
  });
  it("what Bossy read stands above him; a move reads nothing", () => {
    expect(readsAt({ f: 0, l: 3, d: 0, m: "m", k: "set", r: [{ q: "drone.scan().moisture()", a: "8" }], i: 1 })).toBe("8");
    expect(readsAt({ f: 0, l: 4, d: 0, m: "m", k: "call", r: [{ q: "drone.moveEast()", a: "true" }], i: 2 })).toBeNull();
    expect(readsAt({ f: 0, l: 4, d: 0, m: "m", k: "call", i: 2 })).toBeNull();
  });
});

describe("the trace the engine sends", () => {
  it("accepts the agreed shape and refuses anything else", () => {
    expect(steps).toHaveLength(38);
    expect(parseTrace(JSON.parse(JSON.stringify(SUM_THE_ROW_TRACE)))?.steps).toHaveLength(steps.length);
    expect(parseTrace(null)).toBeNull();
    expect(parseTrace({ steps: [], more: false })).toBeNull();
    expect(parseTrace({ steps: [{ f: 0, l: 0, d: 0, m: "m", k: "set", i: 0 }], more: false })).toBeNull();
    expect(parseTrace({ steps: [{ f: 0, l: 1, d: 0, m: "m", k: "jump", i: 0 }], more: false })).toBeNull();
    expect(parseTrace({ steps: [{ f: 0, l: 1, d: 0, m: "m", k: "set", i: 0 }], more: "no" })).toBeNull();
  });
});

describe("what the reviewers found (23 Dec): plain stop lines, true words, variables that go", () => {
  const base: DebugStep = { f: 0, l: 3, d: 0, m: "run", k: "stop", i: 0 };
  it("a crash is said with the plain reasons of the run note, never raw Java", () => {
    expect(sentenceAt([{ ...base, e: "ArithmeticException: / by zero" }], 0)).toBe("Line 3: crashed: division by zero.");
    expect(sentenceAt([{ ...base, e: "ArrayIndexOutOfBoundsException: Index 5 out of bounds for length 3" }], 0)).toBe("Line 3: crashed: it asks for index 5, but the last index is 2.");
    expect(sentenceAt([{ ...base, e: "IllegalStateException: Bossy can't move WEST from (0, 0): that is off the field." }], 0)).toBe("Line 3: Bossy can't move WEST from (0, 0): that is off the field.");
  });
  it("no word ticks anywhere a player reads", () => {
    const text = sentenceAt([{ ...base, e: "The program used up all the steps it may take." }], 0);
    expect(text).not.toMatch(/tick/i);
  });
  it("a harvest line with no answer claims nothing; with an answer it says what came back", () => {
    const call: DebugStep = { f: 0, l: 2, d: 0, m: "run", k: "call", i: 1 };
    expect(sentenceAt([call], 0, "drone.harvest();")).toBe("Line 2: Bossy tries to harvest here.");
    expect(sentenceAt([{ ...call, r: [{ q: "drone.harvest()", a: "NONE" }] }], 0, "Crop c = drone.harvest();")).toBe("Line 2: There was nothing to harvest.");
  });
  it("rest and water on the farm have their own words", () => {
    const call: DebugStep = { f: 0, l: 7, d: 0, m: "run", k: "call", i: 2 };
    expect(sentenceAt([call], 0, "drone.rest();")).toBe("Line 7: Bossy waits a moment.");
    expect(sentenceAt([call], 0, "drone.water();")).toBe("Line 7: Bossy waters the tile.");
  });
  it("a false if with an else after it says so", () => {
    const source = ["int x = 1;", "if (x > 5) {", "    x = 0;", "} else {", "    x = 2;", "}"];
    const test: DebugStep = { f: 0, l: 2, d: 0, m: "run", k: "test", t: { q: "x > 5", as: "1 > 5", a: false }, i: 0 };
    expect(sentenceAt([test], 0, source[1], source)).toBe("Line 2: is 1 > 5? No, so Bossy goes to the else part.");
    expect(sentenceAt([test], 0, source[1], ["int x = 1;", "if (x > 5) {", "    x = 0;", "}"])).toBe("Line 2: is 1 > 5? No, so Bossy skips it.");
  });
  it("a variable that a block took with it leaves the list", () => {
    const steps: DebugStep[] = [
      { f: 0, l: 2, d: 0, m: "run", k: "set", v: [{ n: "t", to: "5" }], i: 0 },
      { f: 0, l: 1, d: 0, m: "run", k: "test", x: ["t"], i: 0 },
    ];
    expect(varsAt(steps, 0).map((v) => v.n)).toEqual(["t"]);
    expect(varsAt(steps, 1).map((v) => v.n)).toEqual([]);
  });
});
