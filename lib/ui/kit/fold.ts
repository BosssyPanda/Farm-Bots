/**
 * The clipboard's fold, ported from the sample's setFolded, syncAutoFold and codeReserve (look-samples
 * 6362a5d, shared/ui.js lines 311-347; setStatus line 755): it folds while a run or the results card is up
 * and unfolds afterwards, unless the player folded or opened it themself, whose choice wins. A fresh run
 * forgets a choice to keep it open; a choice to fold stays.
 */

/** The player's own choice: 'folded', 'open', or null for none. */
export type ManualFold = "folded" | "open" | null;

/** ui.js CARD_GAP: the gap between the clipboard and the window's right edge. */
export const CARD_GAP_PX = 16;
/** ui.js codeReserve: the open card reserves 8 px more than the folded tab. */
export const OPEN_CARD_EXTRA_PX = 8;

/** The measured widths of the open card and the folded tab (kit.css: 416 and 48). */
export interface ClipboardWidths {
  readonly card: number;
  readonly tab: number;
}

export function foldedFor(manual: ManualFold, busy: boolean): boolean {
  return manual === null ? busy : manual === "folded";
}

export function chooseFold(folded: boolean): Exclude<ManualFold, null> {
  return folded ? "folded" : "open";
}

export function manualAfterRunStart(manual: ManualFold): ManualFold {
  return manual === "open" ? null : manual;
}

/** Pixels of the window's right side the clipboard (or its folded tab) covers, gap included. */
export function codeReserve(folded: boolean, widths: ClipboardWidths): number {
  if (folded) return measured(widths.tab, "tab") + CARD_GAP_PX;
  return measured(widths.card, "card") + CARD_GAP_PX + OPEN_CARD_EXTRA_PX;
}

function measured(width: number, part: "card" | "tab"): number {
  if (!Number.isFinite(width) || width <= 0) {
    throw new RangeError(`the clipboard ${part} has no measured width (${width}); measure it after layout`);
  }
  return width;
}
