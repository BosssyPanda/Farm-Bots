"use client";
/**
 * What the kit covers of the world, for [world]'s camera fit (brief-ui-w5-kitprep item 4): the clipboard,
 * open or folded to its tab, on the right side, as the sample's codeReserve (fold.ts). The signs and the
 * plank stay inside the approved framing, as in the sample, which reserves only the side. Measured with a
 * ResizeObserver on the card and the tab (layout widths, so the fold's slide does not count); below
 * 1024 px the kit is not shown, nothing measures, and the insets stay zero.
 */
import { useLayoutEffect, useState, type RefObject } from "react";
import { usePublishWorldInsets } from "@/components/screens/useWorldInsets";
import type { WorldInsets } from "@/lib/stores/cockpit";
import { codeReserve, type ClipboardWidths } from "@/lib/ui/kit/fold";
import { CARD_SELECTOR, CARD_TAB_SELECTOR } from "@/lib/ui/kit/useClipboardFold";

function sameWidths(a: ClipboardWidths | null, b: ClipboardWidths): boolean {
  return a !== null && a.card === b.card && a.tab === b.tab;
}

/** Null (zero insets) until both parts have a width. */
export function clipboardInsets(folded: boolean, widths: ClipboardWidths | null): WorldInsets | null {
  if (widths === null || widths.card <= 0 || widths.tab <= 0) return null;
  return { top: 0, right: codeReserve(folded, widths), bottom: 0, left: 0 };
}

export function useClipboardInsets(root: RefObject<HTMLElement | null>, folded: boolean): void {
  const [widths, setWidths] = useState<ClipboardWidths | null>(null);
  useLayoutEffect(() => {
    const node = root.current;
    const card = node?.querySelector<HTMLElement>(CARD_SELECTOR) ?? null;
    const tab = node?.querySelector<HTMLElement>(CARD_TAB_SELECTOR) ?? null;
    if (card === null || tab === null) throw new Error("the kit has no clipboard card or tab to measure");
    const observer = new ResizeObserver(() => {
      const next = { card: card.offsetWidth, tab: tab.offsetWidth };
      setWidths((current) => (sameWidths(current, next) ? current : next));
    });
    observer.observe(card);
    observer.observe(tab);
    return () => observer.disconnect();
  }, [root]);
  usePublishWorldInsets(clipboardInsets(folded, widths));
}
