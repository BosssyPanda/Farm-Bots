"use client";
/**
 * Holds the page's first picture (IslandBoot) while it is needed and takes it away for good: when the loading page has taken over or none is
 * coming (endBoot), and at once when the world is drawn, as it is for everyone who comes from the map, a plain page or the title. React
 * takes it away itself: nothing pulls it out of the page by hand.
 */
import { useSyncExternalStore, type ReactElement, type ReactNode } from "react";
import { usePlainStage } from "@/lib/stores/plainStage";
import { useTitleHold } from "@/lib/stores/titleHold";
import { bootIsOver, subscribeLoading } from "./loadingHub";

const notOver = (): boolean => false;

export function BootGate({ children }: { readonly children: ReactNode }): ReactElement | null {
  const over = useSyncExternalStore(subscribeLoading, bootIsOver, notOver);
  const drawn = usePlainStage((state) => state.ready);
  const titleHolds = useTitleHold((state) => state.image !== null);
  return over || drawn || titleHolds ? null : <>{children}</>;
}
