"use client";
/**
 * The cards of the island on screen (lib/ui/islandCards.ts reads them on the server, the island page hands them to the kit).
 * `useExplainCard` gives a topic's card, or null when the island has none for it (and on pages that hand over none, such as the dev pages).
 */
import { createContext, useContext, type ReactElement, type ReactNode } from "react";
import type { ExplainCard } from "./explainCards";

type Cards = Readonly<Record<string, ExplainCard>>;

const NONE: Cards = {};
const CardsContext = createContext<Cards>(NONE);

export function ExplainCardsProvider({ cards, children }: { readonly cards: Cards; readonly children: ReactNode }): ReactElement {
  return <CardsContext.Provider value={cards}>{children}</CardsContext.Provider>;
}

export function useExplainCard(concept: string): ExplainCard | null {
  return useContext(CardsContext)[concept] ?? null;
}
