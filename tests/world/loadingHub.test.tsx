import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useIslandIntroOpen, resetIslandIntros } from "@/components/screens/kitIsland/IslandIntro";
import { beginLoading, endLoading, markStep, poseHold, readLoading } from "@/components/world/stage/loadingHub";

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  resetIslandIntros();
});
afterEach(() => {
  endLoading();
  vi.useRealTimers();
});

describe("the greeting waits until the island is there", () => {
  it("is not up while the loading page shows, and comes with the flight", () => {
    const { result } = renderHook(() => useIslandIntroOpen("home-farm", false));
    expect(result.current).toBe(true);
    act(() => {
      beginLoading(false, 20);
      vi.advanceTimersByTime(500);
    });
    expect(readLoading().visible).toBe(true);
    expect(result.current).toBe(false);
    act(() => {
      markStep("drawn");
      vi.advanceTimersByTime(900);
    });
    expect(readLoading().islandThere).toBe(true);
    expect(result.current).toBe(true);
  });

  it("is up at once when the island is drawn inside 0.4 s: no loading page, no camera hold", () => {
    const { result } = renderHook(() => useIslandIntroOpen("home-farm", false));
    act(() => {
      beginLoading(false, 20);
      vi.advanceTimersByTime(200);
      markStep("drawn");
    });
    expect(readLoading().visible).toBe(false);
    expect(poseHold()).toBeNull();
    expect(result.current).toBe(true);
  });
});
