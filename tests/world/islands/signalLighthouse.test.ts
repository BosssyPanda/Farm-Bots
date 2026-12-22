// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildIslandPayload } from "@/components/world/host/islandPayload";
import { collectTransferables } from "@/components/world/host/islandWorkerProtocol";
import type { IslandReply } from "@/components/world/host/islandScene";
import { buildSignalLighthouse } from "@/components/world/islands/signal-lighthouse/blockyBuild";
import { SIGNAL_LIGHTHOUSE_SCENE } from "@/components/world/islands/signal-lighthouse/blockyScene";
import { BLANK, parseBoolean, parseIntArray, parseIntMatrix, parseInteger, parseText, planDeck, type DeckPlan } from "@/components/world/islands/signal-lighthouse/deckPlan";
import { AMBIENT, lampBoxes, readoutBoxes } from "@/components/world/blocky/islands/lighthouse/deckReadout.mjs";
import type { ReplayRun } from "@/lib/sim/types";

const DIR = path.join(process.cwd(), "fixtures", "engine", "signal-lighthouse");

/** The captured real engine runs of Signal Lighthouse (fixtures/engine/signal-lighthouse): the reference solutions and two starters. */
function replayOf(id: string): IslandReply {
  const run = (JSON.parse(readFileSync(path.join(DIR, `${id}.json`), "utf8")) as { run: ReplayRun }).run;
  return { start: run.start, call: run.call ?? null, frames: run.frames };
}

function deckOf(plan: DeckPlan): Extract<DeckPlan, { kind: "deck" }> {
  if (plan.kind !== "deck") throw new Error(`expected a deck plan, got "${plan.why}"`);
  return plan;
}

const lit = (state: { readonly lamps: ReadonlyArray<string> }): string => state.lamps.map((tone) => (tone === "off" ? "0" : "1")).join("");

describe("Signal Lighthouse's scene data (look-samples commit 012bd1c, option A)", () => {
  it("opens in the teal dusk and walks teal dusk, night, day, golden hour", () => {
    expect(SIGNAL_LIGHTHOUSE_SCENE.sky).toEqual({ opening: "lh_teal", order: ["lh_teal", "night", "day", "golden"] });
    expect(SIGNAL_LIGHTHOUSE_SCENE.camera?.tour).toEqual(["hero", "landmark", "field", "harbour", "under", "wide", "hero"]);
    expect(SIGNAL_LIGHTHOUSE_SCENE.screen?.times.map((time) => time.label)).toEqual(["Dusk", "Day", "Night", "Golden hour"]);
  });
});

describe("the island worker's payload for Signal Lighthouse (real build)", () => {
  const request = { kind: "build", protocol: 1, id: 1, islandId: "signal-lighthouse", seed: SIGNAL_LIGHTHOUSE_SCENE.seed } as const;
  const payload = buildIslandPayload(request, { "signal-lighthouse": buildSignalLighthouse });
  const site = payload.site as ReturnType<typeof buildSignalLighthouse>["site"];

  it("carries the island, its two islets and the parts the world moves", () => {
    expect(payload.islets.map((islet) => islet.at)).toEqual([
      [-30, 3, -4],
      [28, -3, -14],
    ]);
    expect(site.isletNames).toEqual(["bell", "beacon"]);
    expect(site.moving.flags).toHaveLength(6);
    expect(site.moving.skiff?.boxes.length).toBeGreaterThan(0);
    expect(site.isletBells.filter((bell) => bell !== null)).toHaveLength(1);
    expect(site.tower).toEqual({ at: { x: 24, z: -20 }, dy: 6 });
  });

  it("names the deck's lamps, numerals and counter anchors the readout draws on", () => {
    for (let i = 0; i < 8; i += 1) expect(payload.island.anchors[`deck_lamp${i}`]).toBeDefined();
    for (const name of ["deck_counter", "deck_signalLamp", "lampCentre", "railNorth", "foghornBell", "mastStrobe0", "mastStrobe1"]) expect(payload.island.anchors[name], name).toBeDefined();
  });

  it("survives a structured clone with every typed array transferred, and holds no functions", () => {
    const transfer = collectTransferables(payload);
    expect(transfer.length).toBeGreaterThanOrEqual(8);
    const copy = structuredClone(payload, { transfer });
    expect(copy.counts).toEqual(payload.counts);
    expect((copy.site as typeof site).moving.flags).toHaveLength(6);
  });
});

describe("the deck's readout boxes (D24)", () => {
  it("draws the arrival's picture, 181 on the lamps, and a blank deck with far fewer boxes", () => {
    const deck = { at: { x: 0, z: 0 }, truth: { x: 20, z: 0 } };
    expect(readoutBoxes(AMBIENT, deck).length).toBeGreaterThan(readoutBoxes(BLANK, deck).length);
    expect(lit(AMBIENT)).toBe("10110101");
    expect(lampBoxes(deck.at, 0, "on")).toHaveLength(2);
    expect(lampBoxes(deck.at, 0, "off")).toHaveLength(1);
  });
});

describe("the Java literals the stage reads", () => {
  it("reads whole numbers, booleans, text, lists and grids, and nothing else", () => {
    expect(parseInteger("131")).toBe(131);
    expect(parseInteger("1.5")).toBeNull();
    expect(parseBoolean("true")).toBe(true);
    expect(parseBoolean("null")).toBeNull();
    expect(parseText('"01100111 0111"')).toBe("01100111 0111");
    expect(parseText("abc")).toBeNull();
    expect(parseIntArray("{0, 0, 1}")).toEqual([0, 0, 1]);
    expect(parseIntArray("{}")).toEqual([]);
    expect(parseIntMatrix("{{0, 0, 1}, {2, 2, 0}}")).toEqual([[0, 0, 1], [2, 2, 0]]);
    expect(parseIntMatrix("{{0, 0, 1} x}")).toBeNull();
  });
});

describe("what a real run puts on the deck", () => {
  it("toBinary: the start is the number on the counter, the end is the returned bits on the lamps", () => {
    const plan = deckOf(planDeck(replayOf("ones-and-zeros")));
    expect(plan.start.counter).toBe("131");
    expect(lit(plan.start)).toBe("00000000");
    expect(plan.end).not.toBeNull();
    expect(lit(plan.end ?? BLANK)).toBe("10000011");
    expect(plan.mismatch).toBe(false);
  });

  it("a method that returned something else than expected: the end is drawn in red", () => {
    const plan = deckOf(planDeck(replayOf("ones-and-zeros-starter")));
    expect(plan.mismatch).toBe(true);
    expect(plan.end?.counterTone).toBe("red");
    expect(lit(plan.end ?? AMBIENT)).toBe("00000000");
  });

  it("encode: the returned codes light the lamps one after another and the last stays", () => {
    const plan = deckOf(planDeck(replayOf("signal-codes")));
    expect(plan.start).toBe(BLANK);
    expect(plan.steps.map(lit)).toEqual(["01100111", "01110000", "01001001", "01000011", "01010110"]);
    expect(plan.end).toBe(plan.steps[4]);
  });

  it("nand(true, true): the levers show the arguments, the Signal Lamp the returned false", () => {
    const plan = deckOf(planDeck(replayOf("signal-lamp")));
    expect(plan.start.levers).toEqual([1, 1, null]);
    expect(plan.end?.signal).toBe("off");
  });

  it("table: the 8 returned values fill the truth board's output column", () => {
    const plan = deckOf(planDeck(replayOf("truth-board")));
    expect(plan.end?.truth.out).toEqual([0, 0, 1, 0, 1, 0, 1, 0]);
    expect(plan.end?.truth.ambient).toBe(false);
  });

  it("circuit: the returned rows set the gate sockets; a list that does not fit leaves the start", () => {
    const plan = deckOf(planDeck(replayOf("wire-it-up")));
    expect(plan.start.counter).toBe("0");
    expect(plan.end?.sockets).toEqual(["AND", "NOT", null]);
    expect(deckOf(planDeck(replayOf("wire-it-up-starter"))).end).toBeNull();
  });

  it("a call the deck has no shape for says why instead of drawing something", () => {
    const reply: IslandReply = { ...replayOf("ones-and-zeros"), call: { method: "shuffle", args: [], returned: null, expected: null } };
    const plan = planDeck(reply);
    expect(plan.kind).toBe("none");
    expect(planDeck({ ...reply, call: null }).kind).toBe("none");
  });
});
