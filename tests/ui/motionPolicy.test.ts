import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetSettings, setMotionOverride, type MotionOverride } from "@/lib/stores/settings";
import {
  REDUCED_MOTION_QUERY,
  resolveMotionPolicy,
  useMotionPolicy,
  useSystemPrefersReducedMotion,
  type MotionPolicy,
} from "@/lib/ui/motionPolicy";

/** A controllable prefers-reduced-motion media query. */
function installMatchMedia(initial: boolean): { setReduced: (reduced: boolean) => void; listeners: () => number } {
  let reduced = initial;
  const handlers = new Set<() => void>();
  const matchMedia = vi.fn((query: string) => ({
    get matches() {
      return query === REDUCED_MOTION_QUERY && reduced;
    },
    media: query,
    addEventListener: (_type: "change", handler: () => void) => handlers.add(handler),
    removeEventListener: (_type: "change", handler: () => void) => handlers.delete(handler),
  }));
  vi.stubGlobal("matchMedia", matchMedia);
  return {
    setReduced(next: boolean) {
      reduced = next;
      for (const handler of handlers) handler();
    },
    listeners: () => handlers.size,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  resetSettings();
});

describe("resolveMotionPolicy", () => {
  const cases: readonly [MotionOverride, boolean, MotionPolicy][] = [
    ["system", false, "full"],
    ["system", true, "reduce"],
    ["reduce", false, "reduce"],
    ["reduce", true, "reduce"],
    ["full", false, "full"],
    ["full", true, "full"],
  ];

  it.each(cases)("override %s with OS reduce=%s gives %s", (override, systemReduced, expected) => {
    expect(resolveMotionPolicy(override, systemReduced)).toBe(expected);
  });
});

describe("useMotionPolicy", () => {
  let media: ReturnType<typeof installMatchMedia>;

  beforeEach(() => {
    media = installMatchMedia(false);
  });

  it("follows the OS setting while the override is System, live", () => {
    const { result } = renderHook(() => useMotionPolicy());
    expect(result.current).toBe("full");
    act(() => media.setReduced(true));
    expect(result.current).toBe("reduce");
    act(() => media.setReduced(false));
    expect(result.current).toBe("full");
  });

  it("lets the in-game override win over the OS setting", () => {
    const { result } = renderHook(() => useMotionPolicy());
    act(() => setMotionOverride("reduce"));
    expect(result.current).toBe("reduce");
    act(() => {
      media.setReduced(true);
      setMotionOverride("full");
    });
    expect(result.current).toBe("full");
  });

  it("stops listening to the media query on unmount", () => {
    const { unmount } = renderHook(() => useSystemPrefersReducedMotion());
    expect(media.listeners()).toBe(1);
    unmount();
    expect(media.listeners()).toBe(0);
  });
});

describe("useSystemPrefersReducedMotion without matchMedia", () => {
  it("reports no preference when the browser has no media queries", () => {
    vi.stubGlobal("matchMedia", undefined);
    const { result } = renderHook(() => useSystemPrefersReducedMotion());
    expect(result.current).toBe(false);
  });
});
