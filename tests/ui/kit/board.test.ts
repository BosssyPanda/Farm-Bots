import { describe, expect, it } from "vitest";
import { BOARD_PARAM, BoardStarterError, boardVariantOf, kitBoard, starterMethods } from "@/lib/ui/kit/board";
import { getObjective } from "@/lib/ui/content";
import type { RunDone, RunResponseV2, VerdictCheck, VisibleCall } from "@/lib/ui/runTypes";
import { doneWith, realDone, realResponse, submissionFor } from "../lib/kitReplies";

const split = getObjective("split-the-harvest");
const sprout = getObjective("first-sprout");

/** The call with its returned and expected values replaced (backend aebd715: expected is the one right value, or null). */
function callWith(call: VisibleCall, returned: string | null, expected: string | null): VisibleCall {
  return { ...call, returned, expected };
}

/** Backend's real reply for split-the-harvest (fullBaskets(401, 1) returned 401, expected 401), its expected replaced. */
function passing(expected: string | null): RunDone {
  const reply = realResponse("splitReference");
  if (reply.run === null || reply.run.call === null) throw new Error("the real reply has no call");
  return doneWith({ ...reply, run: { ...reply.run, call: callWith(reply.run.call, reply.run.call.returned, expected) } }, submissionFor("split-the-harvest"));
}

/** The same real reply patched into a failing run whose method returned `returned`, the right value being 401. */
function failing(returned: string | null): RunDone {
  const reply = realResponse("splitReference");
  if (reply.verdict === null || reply.run === null || reply.run.call === null) throw new Error("the real reply has no verdict or call");
  const checks = reply.verdict.checks.map((check): VerdictCheck => (check.id === "full-baskets-right" ? { id: check.id, passed: false, message: "Wrong result" } : check));
  const response: RunResponseV2 = {
    ...reply,
    verdict: { ...reply.verdict, passed: false, checks, cases: { passed: 0, total: reply.verdict.cases.total } },
    run: { ...reply.run, call: callWith(reply.run.call, returned, "401") },
  };
  return doneWith(response, submissionFor("split-the-harvest"));
}

describe("boardVariantOf (?board=)", () => {
  it("turns the board on only for exactly stage or sheet", () => {
    expect(boardVariantOf({ [BOARD_PARAM]: "stage" })).toBe("stage");
    expect(boardVariantOf({ [BOARD_PARAM]: "sheet" })).toBe("sheet");
  });

  it("is off for no query, no value, any other value and a repeated parameter", () => {
    expect(boardVariantOf(undefined)).toBeNull();
    for (const value of [undefined, "", "Stage", "on", "1", ["stage", "sheet"]]) {
      expect(boardVariantOf({ [BOARD_PARAM]: value })).toBeNull();
    }
  });
});

describe("starterMethods", () => {
  it("reads the public methods a method challenge's starter declares, in order", () => {
    const params = [
      { type: "int", name: "crops" },
      { type: "int", name: "basketSize" },
    ];
    expect(starterMethods(split.starter)).toEqual([
      { returns: "int", name: "fullBaskets", params },
      { returns: "double", name: "exactBaskets", params },
    ]);
  });

  it("finds none in a strategy body", () => {
    expect(starterMethods(sprout.starter)).toEqual([]);
  });
});

describe("kitBoard", () => {
  it("gives a drone challenge no board", () => {
    expect(kitBoard(sprout, null, false)).toBeNull();
    expect(kitBoard(sprout, realDone("firstSproutReference"), false)).toBeNull();
  });

  it("is ready before a run: the starter's first method with its parameter names, and no values", () => {
    expect(kitBoard(split, null, false)).toEqual({ state: "ready", call: "fullBaskets(crops, basketSize)", returned: null, expected: null });
  });

  it("writes a passed run's visible call as Java, exactly as run.call has it, with what it returned and what was expected", () => {
    expect(kitBoard(split, realDone("splitReference"), false)).toEqual({ state: "passed", call: "fullBaskets(401, 1)", returned: "401", expected: "401" });
  });

  it("shows a failing run's call, its wrong value and the right one as not yet", () => {
    expect(kitBoard(split, failing("0"), false)).toEqual({ state: "not-yet", call: "fullBaskets(401, 1)", returned: "0", expected: "401" });
  });

  it("keeps a run whose method did not return as not yet, with no returned value", () => {
    expect(kitBoard(split, failing(null), false)).toEqual({ state: "not-yet", call: "fullBaskets(401, 1)", returned: null, expected: "401" });
  });

  it("has no expected value when the call has no single right value", () => {
    expect(kitBoard(split, passing(null), false)).toEqual({ state: "passed", call: "fullBaskets(401, 1)", returned: "401", expected: null });
  });

  it("stays ready for another challenge's run and for a reply with no call", () => {
    const other = doneWith(realResponse("splitReference"), submissionFor("first-sprout"));
    expect(kitBoard(split, other, false)?.state).toBe("ready");
    const noCall = doneWith({ ...realResponse("splitReference"), run: null, verdict: null, status: "compile_error" }, submissionFor("split-the-harvest"));
    expect(kitBoard(split, noCall, false)?.state).toBe("ready");
  });

  it("goes back to ready while a new run waits for its reply", () => {
    expect(kitBoard(split, passing("401"), true)).toEqual({ state: "ready", call: "fullBaskets(crops, basketSize)", returned: null, expected: null });
  });

  it("refuses a method challenge whose starter declares no public method", () => {
    expect(() => kitBoard({ ...split, starter: sprout.starter }, null, false)).toThrow(BoardStarterError);
  });
});
