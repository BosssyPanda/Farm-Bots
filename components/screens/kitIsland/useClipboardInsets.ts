"use client";
/**
 * What the kit covers of the world, for [world]'s camera fit (brief-ui-w5-kitprep item 4): the clipboard,
 * open or folded to its tab, on the right side, as the sample's codeReserve (fold.ts), and, for the field close-up,
 * the task sign at the top and the Run plank at the bottom, so the camera frames the tiles in the area no paper
 * covers. Measured with a ResizeObserver on the card, the tab, the sign and the plank's dock (layout sizes, so the
 * fold's slide does not count) and again when the window is resized (the sign re-wraps); below 1024 px the kit is
 * not shown, nothing measures, and the insets stay zero.
 */
import { useLayoutEffect, useState, type RefObject } from "react";
import { usePublishWorldInsets } from "@/components/screens/useWorldInsets";
import type { WorldInsets } from "@/lib/stores/cockpit";
import { codeReserve, type ClipboardWidths } from "@/lib/ui/kit/fold";
import { CARD_SELECTOR, CARD_TAB_SELECTOR } from "@/lib/ui/kit/useClipboardFold";

/** What the papers cover: the clipboard's widths, and the px the task sign (top) and the Run plank (bottom) take of the window's height. */
interface Covered extends ClipboardWidths {
  readonly top: number;
  readonly bottom: number;
}

const SIGN_SELECTOR = '[data-kit-part="objective"]';
const RUN_SELECTOR = '[data-kit-part="run"]';
/** The room kept between a paper and the field close-up. */
const GAP_PX = 12;

function sameCovered(a: Covered | null, b: Covered): boolean {
  return a !== null && a.card === b.card && a.tab === b.tab && a.top === b.top && a.bottom === b.bottom;
}

/** An element's top edge in the window by layout alone: its transform (the plank slides away) does not count. */
function layoutTop(element: HTMLElement): number {
  let top = 0;
  for (let e: HTMLElement | null = element; e !== null; e = e.offsetParent instanceof HTMLElement ? e.offsetParent : null) top += e.offsetTop;
  return top;
}

/**
 * The task sign's bottom edge (it grows downward, 1 to 3 lines, and with the text size) and the Run plank's dock from the window's
 * bottom, both plus a gap. The dock is measured by layout (offsetTop), not by its box on screen: it slides away when the results show.
 */
function measureCovered(node: HTMLElement, card: HTMLElement, tab: HTMLElement): Covered {
  const sign = node.querySelector<HTMLElement>(SIGN_SELECTOR);
  const dock = node.querySelector<HTMLElement>(RUN_SELECTOR)?.parentElement ?? null;
  const top = sign === null || sign.offsetHeight === 0 ? 0 : Math.ceil(sign.getBoundingClientRect().bottom + GAP_PX);
  const bottom = dock === null || dock.offsetHeight === 0 ? 0 : Math.ceil(window.innerHeight - layoutTop(dock) + GAP_PX);
  return { card: card.offsetWidth, tab: tab.offsetWidth, top, bottom };
}

/** Null (zero insets) until both parts have a width. */
export function clipboardInsets(folded: boolean, covered: Covered | null): WorldInsets | null {
  if (covered === null || covered.card <= 0 || covered.tab <= 0) return null;
  return { top: covered.top, right: codeReserve(folded, covered), bottom: covered.bottom, left: 0 };
}

export function useClipboardInsets(root: RefObject<HTMLElement | null>, folded: boolean): void {
  const [covered, setCovered] = useState<Covered | null>(null);
  useLayoutEffect(() => {
    const node = root.current;
    const card = node?.querySelector<HTMLElement>(CARD_SELECTOR) ?? null;
    const tab = node?.querySelector<HTMLElement>(CARD_TAB_SELECTOR) ?? null;
    if (node === null || card === null || tab === null) throw new Error("the kit has no clipboard card or tab to measure");
    const measure = (): void => {
      const next = measureCovered(node, card, tab);
      setCovered((current) => (sameCovered(current, next) ? current : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    observer.observe(tab);
    for (const part of [node.querySelector(SIGN_SELECTOR), node.querySelector(RUN_SELECTOR)?.parentElement]) {
      if (part) observer.observe(part);
    }
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [root]);
  usePublishWorldInsets(clipboardInsets(folded, covered));
}
