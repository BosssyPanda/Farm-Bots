// @vitest-environment node
import { describe, expect, it } from "vitest";
import { CARD_GAP_PX, OPEN_CARD_EXTRA_PX, chooseFold, codeReserve, foldedFor, manualAfterRunStart } from "@/lib/ui/kit/fold";

describe("the clipboard's fold (the sample's setFolded and syncAutoFold, ui.js lines 311-347)", () => {
  it("folds while a run or the results card is up, and unfolds afterwards, until the player chooses", () => {
    expect(foldedFor(null, true)).toBe(true);
    expect(foldedFor(null, false)).toBe(false);
  });

  it("lets the player's own choice win over the automatic fold", () => {
    expect(foldedFor("open", true)).toBe(false);
    expect(foldedFor("folded", false)).toBe(true);
  });

  it("records a fold by the button, the tab or C as the player's choice", () => {
    expect(chooseFold(true)).toBe("folded");
    expect(chooseFold(false)).toBe("open");
  });

  it("forgets a choice to keep it open when a fresh run starts, and keeps a choice to fold (ui.js setStatus)", () => {
    expect(manualAfterRunStart("open")).toBeNull();
    expect(manualAfterRunStart("folded")).toBe("folded");
    expect(manualAfterRunStart(null)).toBeNull();
  });
});

describe("codeReserve: the right-side pixels the clipboard covers (ui.js codeReserve)", () => {
  it("is the tab's width plus the 16 px gap when folded", () => {
    expect(codeReserve(true, { card: 416, tab: 48 })).toBe(48 + CARD_GAP_PX);
  });

  it("is the card's width plus the gap plus 8 px when open", () => {
    expect(codeReserve(false, { card: 416, tab: 48 })).toBe(416 + CARD_GAP_PX + OPEN_CARD_EXTRA_PX);
  });

  it("gives the sample's own numbers for its card and tab", () => {
    expect(codeReserve(true, { card: 388, tab: 44 })).toBe(60);
    expect(codeReserve(false, { card: 388, tab: 44 })).toBe(412);
  });

  it("throws on a width that was not measured, never guessing one", () => {
    expect(() => codeReserve(false, { card: 0, tab: 48 })).toThrow(/card/);
    expect(() => codeReserve(true, { card: 416, tab: Number.NaN })).toThrow(/tab/);
  });
});
