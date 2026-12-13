// @vitest-environment node
import { describe, expect, it } from "vitest";
import okMix from "@/fixtures/engine/handoff1/1-ok-mix.json";
import runtimeError from "@/fixtures/engine/handoff1/3-runtime-error.json";
import gateError from "@/fixtures/engine/handoff1/6-gate-error.json";
import drillFail from "@/fixtures/engine/handoff2/drill-fail-first-sprout-starter.json";
import { EnvelopeError, parseRunResponse } from "@/lib/ui/run/envelope";

/**
 * lib/ui/run/envelope.ts narrows an imported handoff envelope (untyped JSON) to RunResponseV2
 * and hands back a copy, so the fixture replies never hold or change the imported objects.
 */

describe("parseRunResponse", () => {
  it.each([
    ["1-ok-mix", okMix],
    ["3-runtime-error", runtimeError],
    ["6-gate-error", gateError],
    ["drill-fail-first-sprout-starter", drillFail],
  ])("narrows %s to an equal copy that shares no object with it", (name, envelope) => {
    const parsed = parseRunResponse(envelope, name);
    expect(parsed).toEqual(envelope);
    expect(parsed).not.toBe(envelope);
    expect(parsed.diagnostics).not.toBe(envelope.diagnostics);
    expect(parsed.meta).not.toBe(envelope.meta);
  });

  it("rejects an envelope that breaks contract v2, naming the source and the path", () => {
    const parse = (value: unknown) => (): unknown => parseRunResponse(value, "broken-fixture");
    const frame = okMix.run.frames[0];
    const withFrame = (changes: Record<string, unknown>): unknown => ({
      ...okMix,
      run: { ...okMix.run, frames: [{ ...frame, ...changes }] },
    });
    expect(parse(null)).toThrow(EnvelopeError);
    expect(parse({ ...okMix, v: 3 })).toThrow(/broken-fixture: v must be 2/);
    expect(parse({ ...okMix, status: "done" })).toThrow(/status must be one of/);
    expect(parse(withFrame({ a: "jump" }))).toThrow(/run\.frames\[0\]\.a must be one of/);
    expect(parse(withFrame({ t: -1 }))).toThrow(/run\.frames\[0\]\.t must be an integer >= 0/);
    expect(parse(withFrame({ d: { "a,b": { crop: "WHEAT", plantedAt: 0, moisture: 0 } } }))).toThrow(/a tile key/);
    const passedWithMessage = {
      ...drillFail,
      verdict: { ...drillFail.verdict, checks: [{ id: "completes", passed: true, message: "no" }] },
    };
    expect(parse(passedWithMessage)).toThrow(/verdict\.checks\[0\]\.message must be null/);
  });
});
