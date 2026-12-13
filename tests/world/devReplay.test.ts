// @vitest-environment node
import { describe, expect, it } from "vitest";
import { loadDevEnvelopes } from "@/app/dev/playback/envelopes";
import { createDevReplay, findEnvelope, firstEnvelope } from "@/components/world/dev/devReplay";
import { START_INDEX } from "@/lib/sim/farmModel";

describe("dev replays", () => {
  const envelopes = loadDevEnvelopes();

  it("opens the first envelope and finds the others by name", () => {
    expect(firstEnvelope(envelopes).name).toBe("1-ok-mix");
    expect(findEnvelope(envelopes, "4-time-limit").name).toBe("4-time-limit");
  });

  it("refuses an empty list and an unknown name", () => {
    expect(() => firstEnvelope([])).toThrow(/at least one envelope/);
    expect(() => findEnvelope(envelopes, "7-missing")).toThrow(/no envelope is named 7-missing/);
  });

  it("gives the clock and the display separate replays of the same run, both at the start", () => {
    const replay = createDevReplay(firstEnvelope(envelopes));
    expect(replay.clock).not.toBe(replay.display);
    expect(replay.clock.frameCount).toBe(replay.display.frameCount);
    expect([replay.clock.index, replay.display.index]).toEqual([START_INDEX, START_INDEX]);
  });
});
