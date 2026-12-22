import { beforeEach, describe, expect, it } from "vitest";
import { SAVE_KEY } from "@/lib/save/types";
import { BASICS_LABEL, STEP_COUNT } from "@/lib/ui/basics/size";
import {
  BASICS_KEY,
  FRESH_STATE,
  MAP_HREF,
  RESTART_HREF,
  SAVE_STORAGE_KEY,
  TUTORIAL_HREF,
  canGoNext,
  finished,
  hasSaveProgress,
  isLastStep,
  opened,
  parseBasicsState,
  playTarget,
  readBasicsState,
  restarted,
  skipped,
  startStep,
  tried,
  visit,
  withCarry,
  writeBasicsState,
} from "@/lib/ui/basics/progress";
import { BASICS_WORDS, STEP_COUNT as WORD_STEPS } from "@/lib/ui/basics/words";

beforeEach(() => window.localStorage.clear());

describe("the tutorial's fixed facts", () => {
  it("match words.json, and the save key is the game's own", () => {
    expect(STEP_COUNT).toBe(14);
    expect(WORD_STEPS).toBe(STEP_COUNT);
    expect(BASICS_WORDS.buttons.basics).toBe(BASICS_LABEL);
    expect(SAVE_STORAGE_KEY).toBe(SAVE_KEY);
  });
});

describe("the step state", () => {
  it("starts fresh, and opening a new tutorial makes it started; a finished or skipped one stays as it ended", () => {
    expect(FRESH_STATE).toMatchObject({ status: "new", step: 1, done: [], carry: null });
    expect(opened(FRESH_STATE).status).toBe("started");
    expect(opened({ ...FRESH_STATE, status: "done" }).status).toBe("done");
    expect(opened({ ...FRESH_STATE, status: "skipped" }).status).toBe("skipped");
  });

  it("moves between steps and refuses a step that does not exist", () => {
    expect(visit(FRESH_STATE, 9).step).toBe(9);
    expect(() => visit(FRESH_STATE, 0)).toThrow(RangeError);
    expect(() => visit(FRESH_STATE, 15)).toThrow(RangeError);
    expect(() => visit(FRESH_STATE, 2.5)).toThrow(RangeError);
  });

  it("lights Next only once the current step's try is done, and a step counts once", () => {
    const at3 = visit(FRESH_STATE, 3);
    expect(canGoNext(at3)).toBe(false);
    const done = tried(at3, 3);
    expect(canGoNext(done)).toBe(true);
    expect(tried(done, 3)).toBe(done);
    expect(canGoNext(visit(done, 4))).toBe(false);
    expect(canGoNext(visit(done, 3))).toBe(true);
    expect(tried(tried(FRESH_STATE, 5), 2).done).toEqual([2, 5]);
    expect(tried(FRESH_STATE, 99)).toBe(FRESH_STATE);
  });

  it("knows the last step", () => {
    expect(isLastStep(visit(FRESH_STATE, 14))).toBe(true);
    expect(isLastStep(visit(FRESH_STATE, 13))).toBe(false);
  });

  it("restarts from step 1 with the tries cleared, and keeps how it ended", () => {
    const left = { ...visit(tried(FRESH_STATE, 1), 7), status: "done" as const, carry: { farm: "Sunny" } };
    expect(restarted(left)).toMatchObject({ status: "done", step: 1, done: [], carry: null });
    expect(restarted(FRESH_STATE).status).toBe("started");
  });

  it("finishes, and a skip never undoes a finished tutorial", () => {
    expect(finished(visit(FRESH_STATE, 14)).status).toBe("done");
    expect(skipped(opened(FRESH_STATE)).status).toBe("skipped");
    expect(skipped({ ...FRESH_STATE, status: "done" }).status).toBe("done");
  });

  it("keeps a small carry and drops a big or odd one", () => {
    expect(withCarry(FRESH_STATE, { farm: "Sunny" }).carry).toEqual({ farm: "Sunny" });
    expect(withCarry(FRESH_STATE, { farm: "x".repeat(500) }).carry).toBeNull();
    expect(withCarry(withCarry(FRESH_STATE, { a: 1 }), null).carry).toBeNull();
  });
});

describe("the saved flag", () => {
  it("is stored under its own key and read back", () => {
    const state = tried(visit(opened(FRESH_STATE), 6), 6);
    expect(writeBasicsState(state)).toBe(true);
    expect(window.localStorage.getItem(BASICS_KEY)).not.toBeNull();
    expect(readBasicsState()).toEqual(state);
  });

  it("reads as fresh when nothing is stored", () => {
    expect(readBasicsState()).toBe(FRESH_STATE);
  });

  it("treats a text that will not read as no state, never as a finished tutorial", () => {
    for (const text of ["", "{", "null", "[]", '{"v":2,"status":"done","step":1,"done":[]}', '{"v":1,"status":"done","step":99,"done":[]}', '{"v":1,"status":"weird","step":1,"done":[]}', '{"v":1,"status":"done","step":1,"done":"no"}']) {
      expect(parseBasicsState(text)).toBeNull();
      window.localStorage.setItem(BASICS_KEY, text);
      expect(readBasicsState()).toBe(FRESH_STATE);
    }
  });

  it("cleans the done list and drops a carry that is not an object", () => {
    const state = parseBasicsState('{"v":1,"status":"started","step":4,"done":[3,1,3,99,"x",2.5],"carry":[1]}');
    expect(state).toEqual({ v: 1, status: "started", step: 4, done: [1, 3], carry: null });
  });

  it("says false when the storage refuses, and reads fresh when it throws", () => {
    const full = { setItem: () => { throw new Error("full"); } };
    expect(writeBasicsState(FRESH_STATE, full)).toBe(false);
    expect(writeBasicsState(FRESH_STATE, null)).toBe(false);
    expect(readBasicsState({ getItem: () => { throw new Error("blocked"); } })).toBe(FRESH_STATE);
  });
});

describe("the way in", () => {
  const withSave = (save: unknown): void => window.localStorage.setItem(SAVE_STORAGE_KEY, typeof save === "string" ? save : JSON.stringify(save));

  it("sends a new player with no save to the tutorial", () => {
    expect(hasSaveProgress()).toBe(false);
    expect(playTarget()).toBe(TUTORIAL_HREF);
    withSave({ progress: { objectives: {} }, steps: { records: {} } });
    expect(hasSaveProgress()).toBe(false);
    expect(playTarget()).toBe(TUTORIAL_HREF);
  });

  it("sends a player who left in the middle back to the tutorial", () => {
    writeBasicsState(visit(opened(FRESH_STATE), 8));
    expect(playTarget()).toBe(TUTORIAL_HREF);
  });

  it("sends a finished or skipped player to the map", () => {
    writeBasicsState(finished(FRESH_STATE));
    expect(playTarget()).toBe(MAP_HREF);
    window.localStorage.clear();
    writeBasicsState(skipped(opened(FRESH_STATE)));
    expect(playTarget()).toBe(MAP_HREF);
  });

  it("sends a player with game progress to the map, whatever the tutorial says", () => {
    withSave({ progress: { objectives: { "hf-1": { passed: true } } } });
    expect(hasSaveProgress()).toBe(true);
    expect(playTarget()).toBe(MAP_HREF);
    window.localStorage.clear();
    withSave({ steps: { records: { "B1.1.1/tweak": {} } } });
    expect(playTarget()).toBe(MAP_HREF);
  });

  it("treats a save that will not read as progress, not as a new player", () => {
    withSave("{ not json");
    expect(hasSaveProgress()).toBe(true);
    expect(playTarget()).toBe(MAP_HREF);
    expect(hasSaveProgress({ getItem: () => { throw new Error("blocked"); } })).toBe(false);
  });

  it("opens on the address's step when it is one, else where the player left", () => {
    const left = visit(opened(FRESH_STATE), 8);
    expect(startStep("", left)).toBe(8);
    expect(startStep("?step=1", left)).toBe(1);
    expect(startStep("?step=14", left)).toBe(14);
    for (const bad of ["?step=0", "?step=15", "?step=abc", "?step=2.5", "?step=-3", "?step="]) expect(startStep(bad, left)).toBe(8);
  });

  it("opens the tutorial again at step 1 from the Basics button", () => {
    expect(RESTART_HREF).toBe(`${TUTORIAL_HREF}?step=1`);
  });
});
