/**
 * The one way screen tests give a screen its run kit (brief-ui-w5-kitprep Update 5): the dev pages' own
 * FixtureRunKitProvider, so a test reads the kit kitMock hands out (setTestKit, else a fresh FIXTURE kit).
 *
 *   import { renderWithKit as render } from "./lib/fixtureKitProvider";   // every render, rerender included
 *   renderHook(hook, { wrapper: FixtureKitWrapper });
 *
 * A player route's own test renders with renderWithLiveKit instead: the app's LiveRunKitProvider, over jsdom's
 * localStorage, the kit /island/home-farm expects.
 */
import { render, type RenderOptions, type RenderResult } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { FixtureRunKitProvider } from "@/lib/ui/run/FixtureRunKitProvider";
import { LiveRunKitProvider } from "@/lib/ui/run/LiveRunKitProvider";

export function FixtureKitWrapper({ children }: { readonly children: ReactNode }): ReactElement {
  return <FixtureRunKitProvider>{children}</FixtureRunKitProvider>;
}

/** RTL's render inside the FIXTURE kit's provider. */
export function renderWithKit(ui: ReactElement, options: Omit<RenderOptions, "wrapper"> = {}): RenderResult {
  return render(ui, { ...options, wrapper: FixtureKitWrapper });
}

/** RTL's render inside the app's live kit provider, for a player route's test. */
export function renderWithLiveKit(ui: ReactElement, options: Omit<RenderOptions, "wrapper"> = {}): RenderResult {
  return render(ui, { ...options, wrapper: LiveRunKitProvider });
}
