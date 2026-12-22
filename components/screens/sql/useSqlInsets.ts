"use client";
/**
 * What the database screen covers of the world, for the camera: the clipboard on the right (as useClipboardInsets) and the
 * Tables sheet on the left, so the island is framed between them.
 */
import { useLayoutEffect, useState, type RefObject } from "react";
import { usePublishWorldInsets } from "@/components/screens/useWorldInsets";
import type { WorldInsets } from "@/lib/stores/cockpit";
import { codeReserve, type ClipboardWidths } from "@/lib/ui/kit/fold";
import { CARD_SELECTOR, CARD_TAB_SELECTOR } from "@/lib/ui/kit/useClipboardFold";

const SHEET_SELECTOR = '[data-kit-part="sqlSheet"]';
/** The sheet's left edge. */
const SHEET_EDGE_PX = 16;

interface Widths extends ClipboardWidths {
  readonly sheet: number;
}

export function useSqlInsets(root: RefObject<HTMLElement | null>, folded: boolean): void {
  const [widths, setWidths] = useState<Widths | null>(null);
  useLayoutEffect(() => {
    const node = root.current;
    const card = node?.querySelector<HTMLElement>(CARD_SELECTOR) ?? null;
    const tab = node?.querySelector<HTMLElement>(CARD_TAB_SELECTOR) ?? null;
    if (card === null || tab === null) throw new Error("the kit has no clipboard card or tab to measure");
    const sheet = node?.querySelector<HTMLElement>(SHEET_SELECTOR) ?? null;
    const read = (): void => {
      const next = { card: card.offsetWidth, tab: tab.offsetWidth, sheet: sheet?.offsetWidth ?? 0 };
      setWidths((now) => (now !== null && now.card === next.card && now.tab === next.tab && now.sheet === next.sheet ? now : next));
    };
    const observer = new ResizeObserver(read);
    observer.observe(card);
    observer.observe(tab);
    if (sheet !== null) observer.observe(sheet);
    read();
    return () => observer.disconnect();
  }, [root]);
  const insets: WorldInsets | null = widths === null || widths.card <= 0 || widths.tab <= 0 ? null : { top: 0, right: codeReserve(folded, widths), bottom: 0, left: widths.sheet > 0 ? widths.sheet + SHEET_EDGE_PX : 0 };
  usePublishWorldInsets(insets);
}
