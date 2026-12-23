// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readHandoffEnvelope } from "@/app/dev/playback/envelopes";
import { EMPTY_STAGE_KEY, runIslandOf, stageRunFor, type ScopedReplay } from "@/components/world/stage/stageRun";
import { FREE_PLOT_START, type ReplayRun } from "@/lib/sim/types";
import type { StageReplay } from "@/lib/stores/session";
import { realHarvestRun } from "./helpers/realRuns";

function envelopeOneRun(): ReplayRun {
  const run = readHandoffEnvelope("1-ok-mix").run;
  if (run === null) throw new Error("envelope 1 has a run");
  return { ...run, start: FREE_PLOT_START };
}

const reply: ScopedReplay = { run: envelopeOneRun(), key: "reply-3", autoplay: true, islandId: "home-farm" };
const EMPTY = { run: null, key: EMPTY_STAGE_KEY, autoplay: false };

describe("stageRunFor: a reply replays only on its own island", () => {
  it("replays, and autoplays, the reply on the island it belongs to", () => {
    expect(stageRunFor("home-farm", reply)).toEqual({ run: reply.run, key: "reply-3", autoplay: true });
  });

  it("shows another island's empty start instead", () => {
    expect(stageRunFor("market-town", reply)).toEqual(EMPTY);
  });

  it("shows the empty start on the map", () => {
    expect(stageRunFor(null, reply)).toEqual(EMPTY);
  });

  it("shows the empty start on the player's own farm and beside a paper: no small field of the last challenge there", () => {
    expect(runIslandOf("home-farm", null, false)).toBe("home-farm");
    expect(stageRunFor(runIslandOf("home-farm", null, true), reply)).toEqual(EMPTY);
    expect(stageRunFor(runIslandOf("home-farm", "shop", false), reply)).toEqual(EMPTY);
  });

  it("replays nothing when the reply belongs to no island", () => {
    expect(stageRunFor("home-farm", { ...reply, islandId: null })).toEqual(EMPTY);
  });

  it("keeps one empty key everywhere, so moving between empty views keeps the same models", () => {
    expect(stageRunFor("market-town", reply).key).toBe(stageRunFor(null, reply).key);
    expect(EMPTY_STAGE_KEY).not.toMatch(/^reply-/);
  });
});

describe("stageRunFor with the session's StageReplay", () => {
  it("takes the session's reply as it is, island included", () => {
    const fromSession: StageReplay = { run: realHarvestRun(), islandId: "windmill-works", key: "reply-7", autoplay: false };
    expect(stageRunFor("windmill-works", fromSession)).toEqual({ run: fromSession.run, key: "reply-7", autoplay: false });
    expect(stageRunFor("home-farm", fromSession)).toEqual(EMPTY);
  });
});
