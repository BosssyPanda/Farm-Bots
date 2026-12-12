/**
 * Set-up shared by the tests that render the AppShell: jsdom has no ResizeObserver, and the
 * shell connects the settings store to localStorage once per page, so each test starts clean.
 */
import { vi } from "vitest";
import { resetCockpit } from "@/lib/stores/cockpit";
import { resetSettings } from "@/lib/stores/settings";
import { disconnectPrefs } from "@/lib/ui/prefsSync";
import { FakeResizeObserver } from "./fakeResizeObserver";

export function stubShellGlobals(): void {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
}

/** Disconnects saving first, so resetting the store writes nothing. */
export function resetShellState(): void {
  disconnectPrefs();
  resetSettings();
  resetCockpit();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  FakeResizeObserver.reset();
}
