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
import homeFarmCards from "@/lib/ui/cards/home-farm.json";
import { cardsFromRaw, type RawCard } from "@/lib/ui/explainCards";
import { ExplainCardsProvider } from "@/lib/ui/explainCardsContext";
import { FixtureRunKitProvider } from "@/lib/ui/run/FixtureRunKitProvider";
import { LiveRunKitProvider } from "@/lib/ui/run/LiveRunKitProvider";

/** What the island page hands the kit for Home Farm (lib/ui/islandCards.ts), so a screen test sees the topics' cards. */
const HOME_FARM_CARDS = Object.fromEntries(cardsFromRaw(homeFarmCards as unknown as readonly RawCard[]).map((card) => [card.topic, card]));

export function FixtureKitWrapper({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <ExplainCardsProvider cards={HOME_FARM_CARDS}>
      <FixtureRunKitProvider>{children}</FixtureRunKitProvider>
    </ExplainCardsProvider>
  );
}

/** RTL's render inside the FIXTURE kit's provider. */
export function renderWithKit(ui: ReactElement, options: Omit<RenderOptions, "wrapper"> = {}): RenderResult {
  return render(ui, { ...options, wrapper: FixtureKitWrapper });
}

/** RTL's render inside the app's live kit provider, for a player route's test. */
export function renderWithLiveKit(ui: ReactElement, options: Omit<RenderOptions, "wrapper"> = {}): RenderResult {
  return render(ui, { ...options, wrapper: LiveRunKitProvider });
}
