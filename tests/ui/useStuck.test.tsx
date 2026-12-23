// @vitest-environment jsdom
import { act, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useStuck } from "@/lib/ui/useStuck";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  vi.setSystemTime(0);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function mount(initial: { wrongRuns: number; quiet: boolean }) {
  const onHelp = vi.fn();
  const hook = renderHook((props: { wrongRuns: number; quiet: boolean }) => useStuck({ taskKey: "t", ...props, onHelp }), { initialProps: initial });
  return { onHelp, ...hook };
}
const wait = (seconds: number): void => void act(() => void vi.advanceTimersByTime(seconds * 1000));

describe("useStuck (fake clock)", () => {
  it("helps once after 2 wrong runs, at once and not before", () => {
    const { onHelp, rerender } = mount({ wrongRuns: 0, quiet: true });
    rerender({ wrongRuns: 1, quiet: true });
    expect(onHelp).not.toHaveBeenCalled();
    rerender({ wrongRuns: 2, quiet: true });
    expect(onHelp).toHaveBeenCalledTimes(1);
  });

  it("helps after 120 quiet seconds, and a key press restarts them", () => {
    const { onHelp } = mount({ wrongRuns: 0, quiet: true });
    wait(100);
    fireEvent.keyDown(window, { key: "a" });
    wait(100);
    expect(onHelp).not.toHaveBeenCalled();
    wait(21);
    expect(onHelp).toHaveBeenCalledTimes(1);
  });

  it("a pointer press and a scroll restart the 120 seconds as well", () => {
    const { onHelp } = mount({ wrongRuns: 0, quiet: true });
    wait(100);
    fireEvent.pointerDown(window);
    wait(100);
    fireEvent.scroll(window);
    wait(100);
    expect(onHelp).not.toHaveBeenCalled();
  });

  it("does not help while a run is on (not quiet), not even after 10 minutes or 2 wrong runs", () => {
    const { onHelp, rerender } = mount({ wrongRuns: 0, quiet: false });
    wait(600);
    rerender({ wrongRuns: 2, quiet: false });
    expect(onHelp).not.toHaveBeenCalled();
  });

  it("does not help in a hidden tab", () => {
    const state = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    const { onHelp } = mount({ wrongRuns: 0, quiet: true });
    wait(600);
    expect(onHelp).not.toHaveBeenCalled();
    state.mockReturnValue("visible");
    wait(121);
    expect(onHelp).toHaveBeenCalledTimes(1);
  });
});
