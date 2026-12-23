// Step by step on the player's own farm: the look back at a run that did not start at farm time 0.
import { describe, expect, it } from "vitest";
import farmReply from "./fixtures/farmReply.json";
import { farmSubmission } from "@/lib/game/farm";
import { parseRunReply, type RunSubmissionV2 } from "@/lib/runner/contract";
import { createEmptySave } from "@/lib/save/schema";

const save = createEmptySave("save-1", 1);
const program = { wrapper: "strategy-body" as const, files: [{ name: "Strategy.java", content: "drone.plant(Crop.WHEAT);" }] };
const request = (mode: "farm" | "debug"): RunSubmissionV2 => ({ ...farmSubmission(save, program), mode });

/** The recorded farm reply, its frames as they come on a farm whose clock stands at 500. */
function later(withFarm: boolean): string {
  const run = structuredClone(farmReply.run) as Record<string, unknown> & { frames: { t: number }[] };
  run.frames = run.frames.map((frame) => ({ ...frame, t: frame.t + 500 }));
  if (!withFarm) delete run.farm;
  return JSON.stringify({ ...farmReply, run });
}

describe("the reply of a look back at a farm run", () => {
  it("is read when the farm's clock has run on from earlier runs", () => {
    const parsed = parseRunReply(200, later(false), request("debug"));
    expect(parsed.ok ? "read" : parsed.message).toBe("read");
  });

  it("is refused when it carries the field and the harvests that a run pays from", () => {
    expect(parseRunReply(200, later(true), request("debug")).ok).toBe(false);
  });
});
