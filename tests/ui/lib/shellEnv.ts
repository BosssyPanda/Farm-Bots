/**
 * Set-up shared by the tests that render the AppShell: jsdom has no ResizeObserver, the shell
 * connects the settings store to localStorage once per page, and the save-reading screens copy the
 * suggested island into the session store, so each test starts clean (and, where the kit module is
 * mocked with kitMock, with a fresh kit).
 */
import { vi } from "vitest";
import { resetCockpit } from "@/lib/stores/cockpit";
import { resetSession } from "@/lib/stores/session";
import { resetSettings } from "@/lib/stores/settings";
import { resetHintLadders } from "@/lib/ui/kit/hintLadder";
import { resetStepDrafts } from "@/lib/ui/kit/stepDrafts";
import { disconnectPrefs } from "@/lib/ui/prefsSync";
import { FakeResizeObserver } from "./fakeResizeObserver";
import { resetTestKit } from "./kitMock";

export function stubShellGlobals(): void {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
}

/** Disconnects saving first, so resetting the store writes nothing. */
export function resetShellState(): void {
  disconnectPrefs();
  resetSettings();
  resetCockpit();
  resetSession();
  resetTestKit();
  resetHintLadders();
  resetStepDrafts();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  FakeResizeObserver.reset();
}
