// @vitest-environment node
import { describe, expect, it } from "vitest";
import { HANDOFF_ENVELOPE_NAMES, readHandoffEnvelope, readHandoffJson } from "@/app/dev/playback/envelopes";
import { parseReplayEnvelope, ReplayParseError } from "@/lib/sim/parse";
import { CONTRACT_PROVENANCE, CROP_NAMES, EMPTY_TILE, FREE_PLOT, HANDOFF_ENGINE_HASH } from "@/lib/sim/types";

/** A deep, mutable copy of a raw handoff envelope, for building malformed variants. */
function rawEnvelope(name: (typeof HANDOFF_ENVELOPE_NAMES)[number]): Record<string, unknown> {
  const copy: unknown = structuredClone(readHandoffJson(name));
  if (typeof copy !== "object" || copy === null || Array.isArray(copy)) throw new Error("not an object");
  return { ...copy };
}

function rawRun(envelope: Record<string, unknown>): Record<string, unknown> {
  const run = envelope.run;
  if (typeof run !== "object" || run === null || Array.isArray(run)) throw new Error("no run");
  return run as Record<string, unknown>;
}

function rawFrames(envelope: Record<string, unknown>): Array<Record<string, unknown>> {
  const frames = rawRun(envelope).frames;
  if (!Array.isArray(frames)) throw new Error("no frames");
  return frames as Array<Record<string, unknown>>;
}

function parseErrorPath(value: unknown): string {
  try {
    parseReplayEnvelope(value);
  } catch (error: unknown) {
    if (error instanceof ReplayParseError) return error.path;
    throw error;
  }
  throw new Error("expected a ReplayParseError");
}

describe("lib/sim/types", () => {
  it("records the contract handoff provenance line verbatim", () => {
    expect(CONTRACT_PROVENANCE).toBe(
      "engine 7d4b440 · engineHash 6b123dcf32b97d19 · Corretto 17.0.21.1 · contract handoff 1 · 2026-12-07",
    );
    expect(HANDOFF_ENGINE_HASH).toBe("6b123dcf32b97d19");
  });

  it("mirrors the contract's crops, the empty tile and the free plot (rule 1)", () => {
    expect(CROP_NAMES).toEqual(["NONE", "WHEAT", "CORN", "PUMPKIN", "CARROT", "SUNFLOWER", "BERRY", "PETAL", "MELON", "CLOVER", "GOURD"]);
    expect(EMPTY_TILE).toEqual({ crop: "NONE", plantedAt: -1, moisture: 0 });
    expect(FREE_PLOT).toEqual({ width: 12, height: 8 });
  });
});

describe("parseReplayEnvelope on the six handoff envelopes", () => {
  const expected = {
    "1-ok-mix": { status: "ok", frames: 16, frameCount: 16, truncated: false, ticks: 22 },
    "2-watch-heavy": { status: "ok", frames: 5, frameCount: 5, truncated: false, ticks: 4 },
    "3-runtime-error": { status: "runtime_error", frames: 5, frameCount: 5, truncated: false, ticks: 6 },
    "4-time-limit": { status: "time_limit", frames: 5, frameCount: 5, truncated: false, ticks: 6 },
    "5-frames-truncated": { status: "ok", frames: 5000, frameCount: 5754, truncated: true, ticks: 2885 },
  } as const;

  it.each(Object.entries(expected))("keeps the facts of %s", (name, facts) => {
    const envelope = readHandoffEnvelope(name as keyof typeof expected);
    expect(envelope.engineHash).toBe(HANDOFF_ENGINE_HASH);
    expect(envelope.status).toBe(facts.status);
    expect(envelope.run?.frames.length).toBe(facts.frames);
    expect(envelope.run?.frameCount).toBe(facts.frameCount);
    expect(envelope.run?.framesTruncated).toBe(facts.truncated);
    expect(envelope.run?.ticks).toBe(facts.ticks);
    expect(envelope.run?.frames.at(-1)?.a).toBe("end");
  });

  it("parses envelope 6 (gate_error) to a null run", () => {
    const envelope = readHandoffEnvelope("6-gate-error");
    expect(envelope.status).toBe("gate_error");
    expect(envelope.run).toBeNull();
  });

  it("keeps the engine's watch encodings: NaN as a string, a null String as null", () => {
    const end = readHandoffEnvelope("2-watch-heavy").run?.frames.at(-1);
    expect(end?.w.average).toBe("NaN");
    expect(end?.w.note).toBeNull();
    expect(end?.w.ratio).toBe(0.75);
    expect(Object.keys(end?.w ?? {})).toHaveLength(32);
  });

  it("keeps the runtime error of envelope 3", () => {
    expect(readHandoffEnvelope("3-runtime-error").run?.runtimeError).toEqual({
      type: "IllegalStateException",
      message: "Bossy can't move WEST from (0, 0): that is off the field.",
      file: "Strategy.java",
      line: 7,
    });
  });
});

describe("parseReplayEnvelope rejects malformed input with the failing path", () => {
  it("rejects a non-object and a wrong contract version", () => {
    expect(parseErrorPath(null)).toBe("envelope");
    const wrongVersion = { ...rawEnvelope("1-ok-mix"), v: 1 };
    expect(parseErrorPath(wrongVersion)).toBe("envelope.v");
  });

  it("rejects a crop outside the contract", () => {
    const envelope = rawEnvelope("1-ok-mix");
    rawFrames(envelope)[0].d = { "0,0": { crop: "TOMATO", plantedAt: 2, moisture: 0 } };
    expect(parseErrorPath(envelope)).toBe('run.frames[0].d["0,0"].crop');
  });

  it("rejects a watch value that is not int, double, boolean, String or null", () => {
    const envelope = rawEnvelope("1-ok-mix");
    rawFrames(envelope)[0].w = { nested: { a: 1 } };
    expect(parseErrorPath(envelope)).toBe('run.frames[0].w["nested"]');
  });

  it("rejects a non-integer coordinate", () => {
    const envelope = rawEnvelope("1-ok-mix");
    rawFrames(envelope)[1].x = 1.5;
    expect(parseErrorPath(envelope)).toBe("run.frames[1].x");
  });

  it("rejects frames whose last frame is not the end frame", () => {
    const envelope = rawEnvelope("1-ok-mix");
    rawFrames(envelope).pop();
    rawRun(envelope).frameCount = 15;
    expect(parseErrorPath(envelope)).toBe("run.frames");
  });

  it("rejects an end frame before the last frame", () => {
    const envelope = rawEnvelope("1-ok-mix");
    rawFrames(envelope)[3].a = "end";
    expect(parseErrorPath(envelope)).toBe("run.frames[3].a");
  });

  it("rejects a frameCount below the stored frames and an inconsistent framesTruncated", () => {
    const short = rawEnvelope("1-ok-mix");
    rawRun(short).frameCount = 3;
    expect(parseErrorPath(short)).toBe("run.frameCount");
    const flag = rawEnvelope("1-ok-mix");
    rawRun(flag).framesTruncated = true;
    expect(parseErrorPath(flag)).toBe("run.framesTruncated");
  });

  it("accepts an action outside the contract's list as a plain frame (M1 step 9 adds water)", () => {
    const envelope = rawEnvelope("1-ok-mix");
    rawFrames(envelope)[1].a = "water";
    const parsed = parseReplayEnvelope(envelope);
    expect(parsed.run?.frames[1].a).toBe("water");
  });
});
