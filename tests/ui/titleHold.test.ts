import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOLD_LIMIT_MS, useTitleHold } from "@/lib/stores/titleHold";

describe("the title's held picture", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    useTitleHold.getState().release();
    vi.useRealTimers();
  });

  it("is held until the world's first frame releases it", () => {
    const picture = document.createElement("canvas");
    useTitleHold.getState().hold(picture);
    expect(useTitleHold.getState().image).toBe(picture);
    useTitleHold.getState().release();
    expect(useTitleHold.getState().image).toBeNull();
  });

  it("lets go by itself after 5 seconds", () => {
    useTitleHold.getState().hold(document.createElement("canvas"));
    vi.advanceTimersByTime(HOLD_LIMIT_MS - 1);
    expect(useTitleHold.getState().image).not.toBeNull();
    vi.advanceTimersByTime(2);
    expect(useTitleHold.getState().image).toBeNull();
  });

  it("holds nothing when no picture could be taken, and releasing twice is harmless", () => {
    useTitleHold.getState().hold(null);
    expect(useTitleHold.getState().image).toBeNull();
    useTitleHold.getState().release();
    useTitleHold.getState().release();
    expect(useTitleHold.getState().image).toBeNull();
  });
});
