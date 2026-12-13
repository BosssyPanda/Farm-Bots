import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useKitReduced } from "@/components/screens/kit/useKitReduced";
import { resetSettings, setMotionOverride } from "@/lib/stores/settings";
import { REDUCED_MOTION_QUERY } from "@/lib/ui/motionPolicy";

/** The OS setting as matchMedia reports it. */
function stubSystemReduce(reduce: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === REDUCED_MOTION_QUERY && reduce,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  resetSettings();
});

describe("useKitReduced follows the motion policy (System, Reduce, Full)", () => {
  it("follows the OS under System", () => {
    stubSystemReduce(true);
    expect(renderHook(() => useKitReduced(false)).result.current).toBe(true);
  });

  it("animates under Full even when the OS asks for less", () => {
    stubSystemReduce(true);
    const { result } = renderHook(() => useKitReduced(false));
    act(() => setMotionOverride("full"));
    expect(result.current).toBe(false);
  });

  it("reduces under Reduce, and whenever the screen asks for it", () => {
    stubSystemReduce(false);
    const { result } = renderHook(() => useKitReduced(false));
    expect(result.current).toBe(false);
    act(() => setMotionOverride("reduce"));
    expect(result.current).toBe(true);
    act(() => setMotionOverride("full"));
    expect(renderHook(() => useKitReduced(true)).result.current).toBe(true);
  });
});
