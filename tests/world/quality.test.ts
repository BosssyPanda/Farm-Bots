// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import {
  QUALITY_TIERS,
  selectDetectedTier,
  selectEffectiveTier,
  selectQualityOverride,
  setDetectedTier,
  setQualityOverride,
  useQualityStore,
  type QualityTier,
} from "@/lib/stores/quality";

const state = () => useQualityStore.getState();

beforeEach(() => {
  useQualityStore.setState(useQualityStore.getInitialState(), true);
});

describe("quality store (AGENTS.md §6.2)", () => {
  it("knows the three tiers: lite, medium and high", () => {
    expect(QUALITY_TIERS).toEqual(["lite", "medium", "high"]);
  });

  it("has no tier until the probe (M2 step 7) or a settings override sets one", () => {
    expect([selectDetectedTier(state()), selectQualityOverride(state()), selectEffectiveTier(state())]).toEqual([
      null,
      null,
      null,
    ]);
  });

  it("uses the detected tier, and the settings override wins over it", () => {
    setDetectedTier("medium");
    expect(selectEffectiveTier(state())).toBe("medium");
    setQualityOverride("lite");
    expect(selectEffectiveTier(state())).toBe("lite");
    setDetectedTier("high");
    expect(selectEffectiveTier(state())).toBe("lite");
    setQualityOverride(null);
    expect(selectEffectiveTier(state())).toBe("high");
  });

  it("exposes the setters on the store state", () => {
    state().setOverride("high");
    state().setDetected("lite");
    expect([selectQualityOverride(state()), selectDetectedTier(state())]).toEqual(["high", "lite"]);
  });

  it("rejects a tier outside lite, medium and high", () => {
    expect(() => setQualityOverride("ultra" as QualityTier)).toThrow(RangeError);
    expect(() => setDetectedTier("low" as QualityTier)).toThrow(RangeError);
  });
});
