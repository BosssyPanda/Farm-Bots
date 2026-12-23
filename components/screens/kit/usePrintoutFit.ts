"use client";

import { useLayoutEffect, useState, type RefObject } from "react";

/** DRAFT sizes from brief-kit-notpassed.md: 16 px under the strip, 12 px to the Run plank, body at least 74 px (3 printed rows), header 28 px, torn edge 8 px. */
const WINDOW_GAP_PX = 16;
const PLANK_GAP_PX = 12;
const MIN_BODY_PX = 74;
/** 5 printed rows: the reason why a run was not right shows whole, and the clipboard over it gives way. */
const READ_BODY_PX = 114;
const HEADER_PX = 28;
const TORN_EDGE_PX = 8;
/** A result slip asks for its head and this many rows (measured, so it follows the text size). */
const SLIP_ROWS = 5;
/** The HUD signs end here; the clipboard never rides up under them. */
const HUD_BOTTOM_PX = 84;
/** The clipboard keeps at least this height, however small the window is. */
const MIN_CARD_PX = 240;
/** The plank "Step by step" that comes beside Run after a run (stepper/useStepByStep.tsx). */
const STEP_BUTTON = "[data-step-button]";

export interface PrintoutFit {
  /** How far the clipboard and strip ride up so the strip clears the window bottom and the Run plank. */
  readonly shift: number;
  /** The most the strip body may be tall; null until measured. */
  readonly bodyMax: number | null;
  /** The most the clipboard over the strip may be tall, so that both fit (its paper scrolls); null until measured. */
  readonly cardMax: number | null;
}

const UNMEASURED: PrintoutFit = { shift: 0, bodyMax: null, cardMax: null };

/** The top of a plank the strip would lie under, when the two share columns; no limit otherwise. */
function topUnder(strip: DOMRect, plank: Element | null | undefined): number {
  const box = plank?.getBoundingClientRect();
  return box !== undefined && box.height > 0 && strip.left < box.right && strip.right > box.left ? box.top - PLANK_GAP_PX : Infinity;
}

/** The least a result slip's body shows: its padding, table head and up to 5 rows, read from the DOM; null when there is no table. */
function slipMinBody(body: HTMLElement): number | null {
  const head = body.querySelector("thead tr")?.getBoundingClientRect().height;
  const rows = body.querySelectorAll("tbody tr");
  const first = rows[0]?.getBoundingClientRect().height;
  if (head === undefined || first === undefined) return null;
  const pad = parseFloat(getComputedStyle(body).paddingTop) + parseFloat(getComputedStyle(body).paddingBottom);
  return Math.ceil(pad + head + Math.min(rows.length, SLIP_ROWS) * first);
}

/** The vertical offset the stack's transform applies right now (negative = up), mid-transition included. */
function appliedOffsetY(element: HTMLElement): number {
  const transform = getComputedStyle(element).transform;
  if (transform === "" || transform === "none" || typeof DOMMatrixReadOnly !== "function") return 0;
  return new DOMMatrixReadOnly(transform).m42;
}

/**
 * Fits the printout strip under the clipboard: it ends at least 16 px above the window's bottom (and clear of the Run plank and of
 * "Step by step" when they share columns), its body scrolls inside what is left (never under 74 px), and when even that does not fit the
 * clipboard rides up and, once it is under the signs, gets shorter. Measures the DOM; presentational pieces stay unaware.
 *
 * Geometry is read back to the un-shifted layout from the transform actually applied, so a measurement taken
 * while the stack is moving stays right. The stack can move without resizing (fonts loading, a longer sign
 * above it), so every kit part is watched, and the fit is measured again once the fonts are ready.
 */
export function usePrintoutFit(stackRef: RefObject<HTMLDivElement | null>, present: boolean, expanded: boolean): PrintoutFit {
  const [fit, setFit] = useState<PrintoutFit>(UNMEASURED);
  useLayoutEffect(() => {
    const stack = stackRef.current;
    if (stack === null || !present) return;
    const root = stack.closest<HTMLElement>("[data-kit-root]");
    const measure = (): void => {
      const strip = stack.querySelector<HTMLElement>('[data-kit-part="printout"]');
      if (strip === null) return;
      const applied = appliedOffsetY(stack);
      const stripRect = strip.getBoundingClientRect();
      const top = stripRect.top - applied;
      const limit = Math.min(window.innerHeight - WINDOW_GAP_PX, topUnder(stripRect, root?.querySelector('[data-kit-part="run"]')), topUnder(stripRect, document.querySelector(STEP_BUTTON)));
      const body = strip.querySelector<HTMLElement>('[data-kit="rules"]');
      const minBody = strip.hasAttribute("data-slip") && body !== null ? Math.max(MIN_BODY_PX, slipMinBody(body) ?? 0) : MIN_BODY_PX;
      const natural = expanded && body !== null ? Math.min(Math.max(minBody, READ_BODY_PX), body.scrollHeight) : 0;
      const stackTop = stack.getBoundingClientRect().top - applied;
      const wanted = Math.max(0, Math.ceil(top + HEADER_PX + natural + TORN_EDGE_PX - limit));
      const shift = Math.min(wanted, Math.max(0, Math.floor(stackTop - HUD_BOTTOM_PX)));
      const bodyMax = Math.max(minBody, Math.floor(limit - (top - shift) - HEADER_PX - TORN_EDGE_PX));
      const cardMax = Math.max(MIN_CARD_PX, Math.floor(limit - HUD_BOTTOM_PX - HEADER_PX - natural - TORN_EDGE_PX));
      setFit((now) => (now.shift === shift && now.bodyMax === bodyMax && now.cardMax === cardMax ? now : { shift, bodyMax, cardMax }));
    };
    measure();
    window.addEventListener("resize", measure);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    if (observer !== null) {
      observer.observe(stack);
      root?.querySelectorAll<HTMLElement>("[data-kit-part]").forEach((part) => observer.observe(part));
    }
    let live = true;
    void document.fonts?.ready.then(() => {
      if (live) measure();
    });
    return () => {
      live = false;
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, [stackRef, present, expanded]);
  return present ? fit : UNMEASURED;
}
