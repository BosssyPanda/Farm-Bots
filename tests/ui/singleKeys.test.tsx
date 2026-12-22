import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMapSteering } from "@/components/screens/map/useMapSteering";
import { handleSceneKey } from "@/components/world/scene/sceneKeys";
import type { SceneBridge } from "@/components/world/scene/sceneBridge";
import { useMapView } from "@/lib/stores/mapView";
import { resetSettings, selectSingleKeys, setSingleKeys, useSettingsStore } from "@/lib/stores/settings";
import { useScreenKeys, type ScreenKeyHandlers } from "@/lib/ui/kit/useScreenKeys";
import { SettingsForm } from "@/components/screens/settings/SettingsForm";

const ISLANDS = ["home-farm", "harbor-warehouse", "market-town", "windmill-works", "archive-tower", "observatory", "clockwork-workshop", "hedge-maze", "signal-lighthouse"] as const;
const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");
const DIGITS = "0123456789".split("");

function handlers(): { [K in keyof ScreenKeyHandlers]: ReturnType<typeof vi.fn> } {
  return { onRun: vi.fn(), onClosePopover: vi.fn(), onCloseResults: vi.fn(), onMute: vi.fn(), onToggleHint: vi.fn(), onFoldClipboard: vi.fn(), onResetView: vi.fn() };
}

/** What a screen does: the kit's keys with the letters switch read from the settings store. */
function KitKeys({ on }: { on: ScreenKeyHandlers }): ReactElement {
  const singleKeys = useSettingsStore(selectSingleKeys);
  useScreenKeys({ letters: singleKeys, blocked: false, hasHint: true, popoverOpen: true, resultsOpen: false, canRun: true }, on);
  return <main />;
}

beforeEach(() => {
  resetSettings();
});
afterEach(() => {
  resetSettings();
});

describe("the Single-key shortcuts switch", () => {
  it("is on by default", () => {
    expect(useSettingsStore.getState().singleKeys).toBe(true);
  });

  it("on: M, H, C and R still work on the kit screens", () => {
    const on = handlers();
    render(<KitKeys on={on as unknown as ScreenKeyHandlers} />);
    for (const key of ["m", "h", "c", "r"]) fireEvent.keyDown(window, { key });
    expect(on.onMute).toHaveBeenCalledTimes(1);
    expect(on.onToggleHint).toHaveBeenCalledTimes(1);
    expect(on.onFoldClipboard).toHaveBeenCalledTimes(1);
    expect(on.onResetView).toHaveBeenCalledTimes(1);
  });

  it("off: no letter and no digit does anything on a kit screen; Escape and Mod+Enter stay", () => {
    const on = handlers();
    render(<KitKeys on={on as unknown as ScreenKeyHandlers} />);
    act(() => setSingleKeys(false));
    for (const key of [...LETTERS, ...LETTERS.map((k) => k.toUpperCase()), ...DIGITS]) fireEvent.keyDown(window, { key });
    for (const handler of [on.onMute, on.onToggleHint, on.onFoldClipboard, on.onResetView, on.onRun, on.onClosePopover, on.onCloseResults]) expect(handler).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(on.onClosePopover).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: "Enter", ctrlKey: true });
    expect(on.onRun).toHaveBeenCalledTimes(1);
  });

  it("the map: on, 1 to 9 fly to that island; off, they do nothing, while Enter and the arrows still work", () => {
    useMapView.getState().open(ISLANDS, "home-farm");
    useMapView.setState({ phase: "here" });
    const play = vi.fn();
    renderHook(() => useMapSteering(play));
    fireEvent.keyDown(window, { key: "3" });
    expect(useMapView.getState().to).toBe("market-town");
    useMapView.setState({ at: "home-farm", to: null, wish: null, phase: "here" });
    setSingleKeys(false);
    for (const key of "123456789".split("")) fireEvent.keyDown(window, { key });
    expect(useMapView.getState().to).toBeNull();
    fireEvent.keyDown(window, { key: "Enter" });
    expect(play).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(useMapView.getState().to).toBe("harbor-warehouse");
  });

  it("the island scene: F focuses Bossy only while the switch is on; Home and Enter stay", () => {
    const focusBossy = vi.fn();
    const home = vi.fn();
    const bridge = { camera: () => ({ focusBossy, home }) } as unknown as SceneBridge;
    const context = { placement: {} as never, bridge, pin: vi.fn() };
    expect(handleSceneKey("f", context)).toBe(true);
    expect(focusBossy).toHaveBeenCalledTimes(1);
    setSingleKeys(false);
    expect(handleSceneKey("f", context)).toBe(false);
    expect(handleSceneKey("F", context)).toBe(false);
    expect(focusBossy).toHaveBeenCalledTimes(1);
    expect(handleSceneKey("Home", context)).toBe(true);
    expect(home).toHaveBeenCalledTimes(1);
  });

  it("Settings: the last row is the switch, labelled exactly Single-key shortcuts, on, and it turns the setting off and on", () => {
    render(<SettingsForm />);
    const switches = screen.getAllByRole("switch");
    const row = switches[switches.length - 1]!;
    expect(row.getAttribute("aria-label")).toBe("Single-key shortcuts");
    expect(row.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(row);
    expect(useSettingsStore.getState().singleKeys).toBe(false);
    expect(row.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(row);
    expect(useSettingsStore.getState().singleKeys).toBe(true);
  });
});
