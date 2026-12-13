import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useReducedMotion } from "@/components/world/scene/useReducedMotion";
import { resetSettings, setMotionOverride } from "@/lib/stores/settings";

afterEach(() => resetSettings());

describe("useReducedMotion (every world scene's motion switch)", () => {
  it("follows the in-game override from the settings store", () => {
    const { result } = renderHook(() => useReducedMotion());
    act(() => setMotionOverride("reduce"));
    expect(result.current).toBe(true);
    act(() => setMotionOverride("full"));
    expect(result.current).toBe(false);
  });

  it("follows the OS setting under System (jsdom has none, so full motion)", () => {
    const { result } = renderHook(() => useReducedMotion());
    act(() => setMotionOverride("system"));
    expect(result.current).toBe(false);
  });
});
