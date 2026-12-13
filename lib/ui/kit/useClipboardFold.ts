/**
 * The clipboard's fold state for the kit screen (fold.ts holds the rules). Focus follows the fold as
 * ui.js setFolded moves it: from inside the card to the tab when the card folds, and from the tab to the
 * fold button when it opens. The parts are found by the kit's markers: data-kit-part "card" and "cardTab",
 * and the fold button's aria-keyshortcuts "C".
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useSessionStore } from "@/lib/stores/session";
import { chooseFold, foldedFor, manualAfterRunStart, type ManualFold } from "./fold";

export const CARD_SELECTOR = '[data-kit-part="card"]';
export const CARD_TAB_SELECTOR = '[data-kit-part="cardTab"]';
export const FOLD_BUTTON_SELECTOR = `${CARD_SELECTOR} [aria-keyshortcuts="C"]`;

export interface ClipboardFoldOptions {
  /** True while a run or the results card is up. */
  readonly busy: boolean;
  /** An element holding both the card and its tab. */
  readonly root: RefObject<HTMLElement | null>;
}

export interface ClipboardFold {
  readonly folded: boolean;
  /** The fold button (true) or the tab (false). */
  readonly setByPlayer: (folded: boolean) => void;
  /** The C key. */
  readonly toggleByPlayer: () => void;
}

export function useClipboardFold({ busy, root }: ClipboardFoldOptions): ClipboardFold {
  const [manual, setManual] = useState<ManualFold>(null);
  const folded = foldedFor(manual, busy);

  useEffect(
    () =>
      useSessionStore.subscribe((state, previous) => {
        if (state.sessionPhase === "submitting" && previous.sessionPhase !== "submitting") setManual(manualAfterRunStart);
      }),
    [],
  );
  useFocusFollowsFold(folded, root);

  const setByPlayer = useCallback((next: boolean): void => setManual(chooseFold(next)), []);
  const toggleByPlayer = useCallback((): void => setManual((current) => chooseFold(!foldedFor(current, busy))), [busy]);
  return { folded, setByPlayer, toggleByPlayer };
}

function useFocusFollowsFold(folded: boolean, root: RefObject<HTMLElement | null>): void {
  const previous = useRef(folded);
  useLayoutEffect(() => {
    if (previous.current === folded) return;
    previous.current = folded;
    if (root.current !== null) moveFocusForFold(root.current, folded);
  }, [folded, root]);
}

/** Runs right after the commit that flipped `inert`, while the browser still reports the old focus. */
function moveFocusForFold(root: HTMLElement, folded: boolean): void {
  const active = root.ownerDocument.activeElement;
  const card = root.querySelector(CARD_SELECTOR);
  const tab = root.querySelector<HTMLElement>(CARD_TAB_SELECTOR);
  if (folded && card !== null && card.contains(active)) tab?.focus({ preventScroll: true });
  if (!folded && tab !== null && tab.contains(active)) root.querySelector<HTMLElement>(FOLD_BUTTON_SELECTOR)?.focus({ preventScroll: true });
}
