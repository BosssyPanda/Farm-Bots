// @vitest-environment node
import { describe, expect, it } from "vitest";
import { fieldAtFrame, standAtFrame } from "@/lib/client/farmFrames";
import { fieldViewOf } from "@/lib/client/farmSteps";
import type { Frame, RunResponseV2 } from "@/lib/runner/contract";
import fixture from "@/tests/fixtures/farmFrames/reply.json";

// A real farm run of the engine (4 by 2 field, a crop saved from before at (3, 0)): plants, rests, harvests, a last plant.
const reply = fixture.reply as unknown as RunResponseV2;
const run = reply.run!;
const frames = run.frames as ReadonlyArray<Frame>;
const startTick = fixture.save.farm.tick;
const at = (a: string, x: number, y: number): number => frames.findIndex((frame) => frame.a === a && frame.x === x && frame.y === y);

describe("the field at one frame of a farm run (Step by step on the farm)", () => {
  it("before the first frame it is the field the run started on", () => {
    const field = fieldAtFrame(run.start, frames, -1, startTick);
    expect(field.tiles[3]).toMatchObject({ crop: "WHEAT" });
    expect(field.tiles.filter((tile) => tile.crop !== null)).toHaveLength(1);
  });

  it("at the last frame its crops and their stages are exactly those of the field the run ended on (what the save keeps)", () => {
    const field = fieldAtFrame(run.start, frames, frames.length - 1, startTick);
    const saved = fieldViewOf(run.farm!.field);
    expect(field.tiles.map((tile) => [tile.crop, tile.stage])).toEqual(saved.tiles.map((tile) => [tile.crop, tile.stage]));
    // Soil moisture drifts on every tile with the clock; the frames name only the tiles an action touched, so the damp is not compared:
    // closing puts the real field back, damp and all.
  });

  it("a plant puts the crop on its tile at its frame, small; it grows with the clock and a harvest clears it", () => {
    const planted = at("plant", 0, 0);
    expect(fieldAtFrame(run.start, frames, planted - 1, startTick).tiles[0]?.crop).toBeNull();
    expect(fieldAtFrame(run.start, frames, planted, startTick).tiles[0]).toMatchObject({ crop: "WHEAT", stage: 0 });
    const resting = frames.findLastIndex((frame) => frame.a === "rest");
    expect(fieldAtFrame(run.start, frames, resting, startTick).tiles[0]).toMatchObject({ crop: "WHEAT", stage: 3 });
    expect(fieldAtFrame(run.start, frames, at("harvest", 0, 0), startTick).tiles[0]?.crop).toBeNull();
  });

  it("going back gives the same field as going forward (a pure function of the frame)", () => {
    const forward = frames.map((_, index) => fieldAtFrame(run.start, frames, index, startTick));
    for (let index = frames.length - 1; index >= 0; index -= 1) expect(fieldAtFrame(run.start, frames, index, startTick)).toEqual(forward[index]);
  });

  it("Bossy stands where his last own frame left him, and at the start before the first", () => {
    expect(standAtFrame(run.start, frames, -1)).toEqual({ x: run.start.x, y: run.start.y });
    expect(standAtFrame(run.start, frames, at("move", 1, 0))).toEqual({ x: 1, y: 0 });
    expect(standAtFrame(run.start, frames, frames.length - 1)).toEqual({ x: 0, y: 1 });
  });
});
