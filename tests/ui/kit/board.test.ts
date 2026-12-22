import { describe, expect, it } from "vitest";
import challengesJson from "@/lib/content/challenges.generated.json";
import { islandChallenges, parseChallengeCatalog } from "@/lib/ui/challenges";
import { kitBoard, type BoardInputs, type BoardValue } from "@/lib/ui/kit/board";
import { challengeIn } from "@/lib/ui/kit/challenge";
import { kitChallenges } from "@/lib/ui/kitChallenges";
import type { RunDone, RunResponseV2, VisibleCall } from "@/lib/ui/runTypes";
import { doneWith, realDone, realResponse, submissionFor } from "../lib/kitReplies";

/** The live route's challenges, from the generated challenge file through its reader (visibleCall included). */
const HOME = kitChallenges("home-farm");
const split = challengeIn(HOME, "split-the-harvest");
const sprout = challengeIn(HOME, "first-sprout");
/** Split the Harvest's visibleCall, { method: "fullBaskets", params: ["crops", "basketSize"] }, as Java: the method line. */
const METHOD = "fullBaskets(crops, basketSize)";
/** The visible call of backend's real split-the-harvest replies. */
const CALL = "fullBaskets(401, 1)";

const lit = (text: string): BoardValue => ({ kind: "literal", text });
const NOTHING: BoardValue = { kind: "nothing" };
const PENDING: BoardValue = { kind: "pending" };

const callOf = (done: RunDone | null): VisibleCall | null => done?.response.run?.call ?? null;
/** The session after `lastRun`: the challenge's last call is the reply's own, unless a reply with none followed `lastCall`. */
const after = (lastRun: RunDone | null, lastCall: VisibleCall | null = callOf(lastRun)): BoardInputs => ({ lastRun, lastCall, running: false });
const runOut = (inputs: BoardInputs): BoardInputs => ({ ...inputs, running: true });

/** One of backend's real split-the-harvest replies with its visible call's returned and expected values replaced. */
function patched(name: "splitReference" | "splitStarter", returned: string | null, expected: string | null, status?: RunResponseV2["status"]): RunDone {
  const reply = realResponse(name);
  if (reply.run === null || reply.run.call === null) throw new Error(`${name} has no visible call`);
  const run = { ...reply.run, call: { ...reply.run.call, returned, expected } };
  return doneWith({ ...reply, status: status ?? reply.status, run }, submissionFor("split-the-harvest"));
}

/** The real not-yet reply turned into one with no run and no call: a compile error, a refusal or a server failure. */
function noCall(status: RunResponseV2["status"]): RunDone {
  return doneWith({ ...realResponse("splitStarter"), status, run: null, verdict: null, diagnostics: [] }, submissionFor("split-the-harvest"));
}

const realCall = (): VisibleCall => {
  const call = callOf(realDone("splitStarter"));
  if (call === null) throw new Error("the real not-yet reply has no visible call");
  return call;
};

describe("kitBoard, one case per row of the board's table", () => {
  it("gives a challenge where Bossy acts (no visibleCall) no board: its island acts the run out", () => {
    expect(sprout.visibleCall).toBeNull();
    expect(kitBoard(sprout, after(null))).toBeNull();
    expect(kitBoard(sprout, after(realDone("firstSproutReference")))).toBeNull();
  });

  it("ready, before any result: the method line only (the challenge's visibleCall), no rows and no stamp", () => {
    expect(split.visibleCall).toEqual({ method: "fullBaskets", params: ["crops", "basketSize"] });
    expect(kitBoard(split, after(null))).toEqual({ state: "ready", call: METHOD, rows: null });
  });

  it("writes the visible call's method, not the starter's first one: Crate Bag's starter opens with add, its visible test calls useBag", () => {
    // Harbor Warehouse is not in the kit yet (its read-only files), so Crate Bag comes from the checked challenge file
    const crateBag = islandChallenges(parseChallengeCatalog(challengesJson), "harbor-warehouse").find((challenge) => challenge.id === "crate-bag");
    if (crateBag === undefined) throw new Error("the challenge file holds no crate-bag on Harbor Warehouse");
    const code = crateBag.starter.map((file) => file.content).join("\n");
    expect(code.indexOf("public void add(")).toBeGreaterThanOrEqual(0);
    expect(code.indexOf("public void add(")).toBeLessThan(code.indexOf("useBag("));
    expect(kitBoard(crateBag, after(null))).toEqual({ state: "ready", call: "useBag(ops, labels)", rows: null });
  });

  it("writes the visible call's method on a compile error before any call too (TEST DATA: Split the Harvest's call swapped to its second method)", () => {
    const exact = { ...split, visibleCall: { method: "exactBaskets", params: ["crops", "basketSize"] } };
    expect(kitBoard(exact, after(null))?.call).toBe("exactBaskets(crops, basketSize)");
    expect(kitBoard(exact, after(noCall("compile_error"), null))).toEqual({ state: "not-yet", call: "exactBaskets(crops, basketSize)", rows: null });
  });

  it("running before any result: it stays the method line", () => {
    expect(kitBoard(split, runOut(after(null)))).toEqual({ state: "ready", call: METHOD, rows: null });
  });

  it("passed: the reply's call as Java, what it returned and what was expected", () => {
    expect(kitBoard(split, after(realDone("splitReference")))).toEqual({
      state: "passed",
      call: CALL,
      rows: { returned: lit("401"), expected: lit("401"), wrong: false },
    });
  });

  it("not yet, a failed verdict: the reply's call and both values, the returned one marked wrong", () => {
    expect(kitBoard(split, after(realDone("splitStarter")))).toEqual({
      state: "not-yet",
      call: CALL,
      rows: { returned: lit("0"), expected: lit("401"), wrong: true },
    });
  });

  it("not yet with the visible case right (other hidden tests failed): no value is marked wrong, and the stamp speaks for the shown test: PASSED", () => {
    const board = kitBoard(split, after(patched("splitStarter", "401", "401")));
    expect(board?.rows?.wrong).toBe(false);
    expect(board?.state).toBe("passed");
  });

  it("a returned value that differs from the expected one is NOT YET even when the verdict says passed", () => {
    expect(kitBoard(split, after(patched("splitReference", "0", "401")))?.state).toBe("not-yet");
  });

  it("compile error: the last call this challenge's replies carried, no rows, not yet", () => {
    expect(kitBoard(split, after(noCall("compile_error"), realCall()))).toEqual({ state: "not-yet", call: CALL, rows: null });
  });

  it("compile error before any call: the method line, no rows, not yet", () => {
    expect(kitBoard(split, after(noCall("compile_error"), null))).toEqual({ state: "not-yet", call: METHOD, rows: null });
  });

  it.each(["runtime_error", "time_limit"] as const)("%s (returned null): the reply's call, nothing returned, the expected value, not yet", (status) => {
    expect(kitBoard(split, after(patched("splitStarter", null, "401", status)))).toEqual({
      state: "not-yet",
      call: CALL,
      rows: { returned: NOTHING, expected: lit("401"), wrong: false },
    });
  });

  it("expected null: the Expected row is left off, and the stamp follows the verdict", () => {
    expect(kitBoard(split, after(patched("splitReference", "401", null)))).toEqual({
      state: "passed",
      call: CALL,
      rows: { returned: lit("401"), expected: null, wrong: false },
    });
    expect(kitBoard(split, after(patched("splitStarter", "0", null)))).toEqual({
      state: "not-yet",
      call: CALL,
      rows: { returned: lit("0"), expected: null, wrong: false },
    });
  });

  it("running after a result: the call unchanged, every value the dash, no stamp", () => {
    expect(kitBoard(split, runOut(after(realDone("splitStarter"))))).toEqual({
      state: "running",
      call: CALL,
      rows: { returned: PENDING, expected: PENDING, wrong: false },
    });
  });

  it("running after a result with no single right value: the Expected row stays left off", () => {
    expect(kitBoard(split, runOut(after(patched("splitReference", "401", null))))?.rows).toEqual({ returned: PENDING, expected: null, wrong: false });
  });

  it("running after a compile error: the call line as it was, still no rows, no stamp", () => {
    expect(kitBoard(split, runOut(after(noCall("compile_error"), realCall())))).toEqual({ state: "running", call: CALL, rows: null });
  });

  it.each(["gate_error", "runner_busy", "infra_error"] as const)("stamps every finished run that did not pass not yet, %s included", (status) => {
    expect(kitBoard(split, after(noCall(status), realCall()))).toEqual({ state: "not-yet", call: CALL, rows: null });
  });

  it("leaves the board before any result for another challenge's reply", () => {
    const other = doneWith(realResponse("splitReference"), submissionFor("first-sprout"));
    expect(kitBoard(split, after(other, null))).toEqual({ state: "ready", call: METHOD, rows: null });
  });

});
