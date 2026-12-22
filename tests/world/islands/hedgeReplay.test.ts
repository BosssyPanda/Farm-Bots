// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { tagBoxes, tagText, TAG_MAX_CHARS } from "@/components/world/blocky/islands/hedge/stage.mjs";
import { HEDGE_MAZE_SCENE } from "@/components/world/islands/hedge-maze/blockyScene";
import { callViewOf } from "@/components/world/islands/hedge-maze/hedgeReplay";
import { BLOCKY_SCENES } from "@/components/world/islands/blockyScenes";
import type { IslandReply } from "@/components/world/host/islandScene";
import type { ReplayRun } from "@/lib/sim/types";

const DIR = path.join(process.cwd(), "fixtures", "engine", "hedge-maze");

interface Captured {
  objectiveId: string;
  status: string;
  passed: boolean;
  run: ReplayRun;
}

function capturedOf(id: string): Captured {
  return JSON.parse(readFileSync(path.join(DIR, `${id}.json`), "utf8")) as Captured;
}

function replyOf(id: string): IslandReply {
  const { run } = capturedOf(id);
  return { start: run.start, call: run.call ?? null, frames: run.frames };
}

describe("the Call Rail's view of the 6 captured real engine runs (fixtures/engine/hedge-maze)", () => {
  const ids = readdirSync(DIR).filter((name) => name.endsWith(".json") && !name.endsWith(".meta.json")).map((name) => name.replace(".json", ""));

  it("has the 4 reference runs, the crash and the wrong answer", () => {
    expect(ids).toHaveLength(6);
  });

  it("shows each reference run's real arguments and real returned value, gold when it is the expected one", () => {
    expect(callViewOf(replyOf("recursive-factorial"))).toMatchObject({ args: "4", returned: "24", outcome: "right" });
    expect(callViewOf(replyOf("mastery-garden"))).toMatchObject({ args: "81", returned: "3321", outcome: "right" });
    expect(callViewOf(replyOf("recursive-power"))).toMatchObject({ args: "6,4", returned: "1296", outcome: "right" });
    expect(callViewOf(replyOf("hedge-cutter"))).toMatchObject({ args: "83426", returned: "1305060L", outcome: "right" });
  });

  it("marks a returned value that is not the expected one as wrong (the visible call only; the hidden cases decide the verdict)", () => {
    expect(callViewOf(replyOf("recursive-factorial-wrong-answer"))).toMatchObject({ args: "4", returned: "48", outcome: "wrong" });
    expect(capturedOf("recursive-factorial-wrong-answer").passed).toBe(false);
  });

  it("marks a call that never returned as crashed and keeps the arguments", () => {
    expect(callViewOf(replyOf("recursive-factorial-no-base-case"))).toEqual({ args: "4", returned: null, outcome: "crashed" });
    expect(capturedOf("recursive-factorial-no-base-case").run.runtimeError?.type).toBe("StackOverflowError");
  });

  it("every captured run is one frame: the engine sends no call or return frames to draw", () => {
    for (const id of ids) expect(capturedOf(id).run.frames).toHaveLength(1);
  });

  it("draws nothing for a reply with no call", () => {
    expect(callViewOf(null)).toBeNull();
    expect(callViewOf({ start: replyOf("recursive-power").start, call: null, frames: [] })).toBeNull();
  });
});

describe("the number tag", () => {
  it("drops a long's L suffix and keeps only characters the block font has", () => {
    expect(tagText("1305060L")).toBe("1305060");
    expect(tagText("6,4")).toBe("6,4");
    expect(tagText("-12")).toBe("-12");
    expect(tagText("{1, 2}")).toBe("1,2");
  });

  it("cuts a long literal to the tag's width", () => {
    expect(tagText("123456789012345678")).toHaveLength(TAG_MAX_CHARS);
  });

  it("is never wider than 3.95 m (3.6 m of glyphs and its plate), and has a plate behind the glyphs", () => {
    for (const text of ["4", "6,4", "1305060", "123456789012"]) {
      const boxes = tagBoxes(text, "call");
      const x0 = Math.min(...boxes.map((b) => b[0]));
      const x1 = Math.max(...boxes.map((b) => b[3]));
      expect(x1 - x0).toBeLessThanOrEqual(3.95);
      expect(boxes[0]?.[6]).toBe("ink");
      expect(boxes.length).toBeGreaterThan(1);
    }
  });
});

describe("the scene", () => {
  it("is registered under its island id", () => {
    expect(BLOCKY_SCENES["hedge-maze"]).toBe(HEDGE_MAZE_SCENE);
  });

  it("opens in moonlight and lists the four lights of the picked look", () => {
    expect(HEDGE_MAZE_SCENE.sky.opening).toBe("silver");
    expect(HEDGE_MAZE_SCENE.sky.order).toEqual(["silver", "day", "verdant", "night"]);
  });
});
