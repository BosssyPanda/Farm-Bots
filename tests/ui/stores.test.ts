import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  COLUMN_LIMITS,
  nudgeColumn,
  resetCockpit,
  selectColumnWidth,
  selectDrawerOpen,
  selectFocusMode,
  setColumnWidth,
  setDrawerOpen,
  toggleDrawer,
  toggleFocusMode,
  useCockpitStore,
} from "@/lib/stores/cockpit";
import {
  SessionTransitionError,
  canTransition,
  resetSession,
  selectIsBusy,
  selectSessionError,
  selectSessionPhase,
  transitionSession,
  useSessionStore,
  type SessionPhase,
} from "@/lib/stores/session";
import {
  DEFAULT_SETTINGS,
  TEXT_SCALES,
  getSettings,
  resetSettings,
  selectBusVolume,
  selectMotionOverride,
  selectMuted,
  selectTextScale,
  setBusVolume,
  setMotionOverride,
  setMuted,
  setTextScale,
  subscribeSettings,
  toggleMuted,
  useSettingsStore,
  type MotionOverride,
} from "@/lib/stores/settings";
import tokens from "@/lib/design/tokens.json";

afterEach(() => {
  resetSettings();
  resetSession();
  resetCockpit();
});

describe("settings store", () => {
  it("starts from the defaults: motion follows the system, nothing muted", () => {
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS.motion).toBe("system");
    expect(DEFAULT_SETTINGS.muted).toBe(false);
  });

  it("switches the motion override between System, Reduce and Full", () => {
    for (const motion of ["reduce", "full", "system"] as const) {
      setMotionOverride(motion);
      expect(selectMotionOverride(getSettings())).toBe(motion);
    }
    expect(() => setMotionOverride("fast" as MotionOverride)).toThrow(/motion override/);
  });

  it("clamps bus volumes to 0..1, rejects non-numbers, and never mutates the old state", () => {
    const before = getSettings();
    setBusVolume("sfx", 1.4);
    expect(selectBusVolume("sfx")(getSettings())).toBe(1);
    setBusVolume("music", -0.2);
    expect(selectBusVolume("music")(getSettings())).toBe(0);
    setBusVolume("voice", 0.35);
    expect(selectBusVolume("voice")(getSettings())).toBe(0.35);
    expect(before.volumes).toEqual(DEFAULT_SETTINGS.volumes);
    expect(() => setBusVolume("ambient", Number.NaN)).toThrow(RangeError);
    expect(() => setBusVolume("ambient", Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it("sets the text size from 100 to 150 percent in 10 percent steps and rejects anything else", () => {
    expect(DEFAULT_SETTINGS.textScale).toBe(100);
    expect(TEXT_SCALES).toEqual([100, 110, 120, 130, 140, 150]);
    for (const scale of TEXT_SCALES) {
      setTextScale(scale);
      expect(selectTextScale(getSettings())).toBe(scale);
    }
    for (const bad of [90, 105, 160, 1.2, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => setTextScale(bad)).toThrow(RangeError);
    }
    expect(selectTextScale(getSettings())).toBe(150);
    resetSettings();
    expect(selectTextScale(getSettings())).toBe(100);
  });

  it("mutes, toggles, and notifies subscribers", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSettings(listener);
    setMuted(true);
    expect(selectMuted(getSettings())).toBe(true);
    toggleMuted();
    expect(selectMuted(getSettings())).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    toggleMuted();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("re-renders a component that selects a setting", () => {
    const { result } = renderHook(() => useSettingsStore(selectMotionOverride));
    expect(result.current).toBe("system");
    act(() => setMotionOverride("reduce"));
    expect(result.current).toBe("reduce");
  });
});

describe("session store", () => {
  it("starts in editing with no error", () => {
    expect(selectSessionPhase(useSessionStore.getState())).toBe("editing");
    expect(selectSessionError(useSessionStore.getState())).toBeNull();
    expect(selectIsBusy(useSessionStore.getState())).toBe(false);
  });

  it("follows a run: editing, submitting, playing, result, back to editing", () => {
    const path: SessionPhase[] = ["submitting", "playing", "result", "editing"];
    for (const phase of path) {
      transitionSession(phase);
      expect(selectSessionPhase(useSessionStore.getState())).toBe(phase);
    }
  });

  it("lets Stop cancel a submission or a replay", () => {
    transitionSession("submitting");
    transitionSession("editing");
    transitionSession("submitting");
    transitionSession("playing");
    transitionSession("editing");
    expect(selectSessionPhase(useSessionStore.getState())).toBe("editing");
  });

  it("is busy only while submitting or playing", () => {
    transitionSession("submitting");
    expect(selectIsBusy(useSessionStore.getState())).toBe(true);
    transitionSession("playing");
    expect(selectIsBusy(useSessionStore.getState())).toBe(true);
    transitionSession("result");
    expect(selectIsBusy(useSessionStore.getState())).toBe(false);
  });

  it("records an error message and clears it on the next phase", () => {
    transitionSession("submitting");
    transitionSession("error", "The runner timed out.");
    expect(selectSessionError(useSessionStore.getState())).toBe("The runner timed out.");
    transitionSession("editing");
    expect(selectSessionError(useSessionStore.getState())).toBeNull();
  });

  it("throws on an impossible transition instead of ignoring it", () => {
    expect(canTransition("editing", "playing")).toBe(false);
    expect(() => transitionSession("playing")).toThrow(SessionTransitionError);
    expect(() => transitionSession("result")).toThrow(/editing -> result/);
    expect(selectSessionPhase(useSessionStore.getState())).toBe("editing");
  });

  it("requires a message for the error phase and refuses one elsewhere", () => {
    transitionSession("submitting");
    expect(() => transitionSession("error")).toThrow(/needs a message/);
    expect(() => transitionSession("error", "   ")).toThrow(/needs a message/);
    expect(() => transitionSession("playing", "not an error")).toThrow(/only the error phase/);
  });
});

describe("cockpit store", () => {
  const [leftMin, leftMax] = tokens.layout.cockpitColumnsPx.left;
  const [rightMin, rightMax] = tokens.layout.cockpitColumnsPx.right;

  it("takes its column limits from tokens.json", () => {
    expect(COLUMN_LIMITS).toEqual({ left: { min: leftMin, max: leftMax }, right: { min: rightMin, max: rightMax } });
  });

  it("starts every column inside its limits, focus mode off, drawer closed", () => {
    const state = useCockpitStore.getState();
    for (const column of ["left", "right"] as const) {
      const width = selectColumnWidth(column)(state);
      expect(width).toBeGreaterThanOrEqual(COLUMN_LIMITS[column].min);
      expect(width).toBeLessThanOrEqual(COLUMN_LIMITS[column].max);
    }
    expect(selectFocusMode(state)).toBe(false);
    expect(selectDrawerOpen(state)).toBe(false);
  });

  it("clamps splitter sizes and keyboard nudges to the limits", () => {
    setColumnWidth("left", 10_000);
    expect(selectColumnWidth("left")(useCockpitStore.getState())).toBe(leftMax);
    setColumnWidth("right", 12);
    expect(selectColumnWidth("right")(useCockpitStore.getState())).toBe(rightMin);
    nudgeColumn("right", 24);
    expect(selectColumnWidth("right")(useCockpitStore.getState())).toBe(rightMin + 24);
    nudgeColumn("left", -1_000);
    expect(selectColumnWidth("left")(useCockpitStore.getState())).toBe(leftMin);
    expect(() => setColumnWidth("left", Number.NaN)).toThrow(RangeError);
  });

  it("rounds splitter sizes to whole pixels", () => {
    setColumnWidth("left", leftMin + 10.6);
    expect(selectColumnWidth("left")(useCockpitStore.getState())).toBe(leftMin + 11);
  });

  it("toggles focus mode and the drawer", () => {
    toggleFocusMode();
    expect(selectFocusMode(useCockpitStore.getState())).toBe(true);
    toggleDrawer();
    expect(selectDrawerOpen(useCockpitStore.getState())).toBe(true);
    setDrawerOpen(false);
    expect(selectDrawerOpen(useCockpitStore.getState())).toBe(false);
  });
});
