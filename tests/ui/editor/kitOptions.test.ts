// @vitest-environment node
import { describe, expect, it } from "vitest";
import { KIT_CODE_METRICS, KIT_MODEL_OPTIONS, kitEditorOptions, numberColumnWidth, type KitEditorOptionInput } from "@/lib/editor/kitOptions";
import { KIT_JAVA_LANGUAGE_ID } from "@/lib/editor/kitJava";
import { KIT_THEME_NAME } from "@/lib/editor/kitTheme";

const INPUT: KitEditorOptionInput = {
  fontFamily: "'__JetBrains_Mono_a1b2c3', '__JetBrains_Mono_Fallback_a1b2c3'",
  ariaLabel: "Strategy.java code",
  readOnly: false,
  reduced: false,
};

describe("the clipboard editor's options", () => {
  it("sets the static code view's type: JetBrains Mono by its next/font family, 15 px on 26 px lines under 1280 px (design.md change 4, kit.module.css --code-px and --code-line)", () => {
    const options = kitEditorOptions(INPUT);
    expect(options.fontFamily).toBe(INPUT.fontFamily);
    expect(options.fontSize).toBe(15);
    expect(options.lineHeight).toBe(26);
    expect(options.fontWeight).toBe("400");
    expect(options.letterSpacing).toBe(0);
  });

  it("takes the type the page resolves, so the Settings text size reaches the editor: 150% of the 1280 px and wider size is 25.5 px on 45 px lines", () => {
    const options = kitEditorOptions({ ...INPUT, metrics: { fontSizePx: 25.5, lineHeightPx: 45, codeLeftPx: 90 } });
    expect(options.fontSize).toBe(25.5);
    expect(options.lineHeight).toBe(45);
  });

  it("starts the code where the static view does: after the 4-digit number column and the rest of the gutter (kit.module.css --code-left: 56 px at 15 px, 60 px at 17 px, 90 px at 17 px and 150%)", () => {
    const options = kitEditorOptions(INPUT);
    expect(options.glyphMargin).toBe(false);
    expect(options.folding).toBe(false);
    expect(options.lineNumbers).toBe("on");
    expect(options.lineNumbersMinChars).toBe(4);
    const digit = KIT_CODE_METRICS.fontSizePx * KIT_CODE_METRICS.digitAdvanceEm;
    expect(numberColumnWidth(digit) + Number(options.lineDecorationsWidth)).toBe(56);
    for (const [fontSizePx, lineHeightPx, codeLeftPx] of [[17, 30, 60], [25.5, 45, 90], [22.5, 39, 84]] as const) {
      const sized = kitEditorOptions({ ...INPUT, metrics: { fontSizePx, lineHeightPx, codeLeftPx } });
      expect(numberColumnWidth(fontSizePx * KIT_CODE_METRICS.digitAdvanceEm) + Number(sized.lineDecorationsWidth)).toBe(codeLeftPx);
    }
  });

  it("rounds the number column as Monaco does: four 7.5 px digits make 30 px", () => {
    expect(numberColumnWidth(7.5)).toBe(30);
  });

  it("adds no padding: it sits in the clipboard's code area, which pads 10 px top and bottom", () => {
    expect(kitEditorOptions(INPUT).padding).toEqual({ top: 0, bottom: 0 });
    expect(kitEditorOptions(INPUT).scrollBeyondLastLine).toBe(false);
  });

  it("wraps a line longer than the clipboard at word breaks, as the static view does, so no code is clipped", () => {
    const options = kitEditorOptions(INPUT);
    expect(options.wordWrap).toBe("on");
    expect(options.wrappingIndent).toBe("same");
  });

  it("uses the kit theme and the kit's Java colouring", () => {
    const options = kitEditorOptions(INPUT);
    expect(options.theme).toBe(KIT_THEME_NAME);
    expect(options.language).toBe(KIT_JAVA_LANGUAGE_ID);
  });

  it("lights no line and draws no minimap, rulers, guides or sticky lines", () => {
    const options = kitEditorOptions(INPUT);
    expect(options.renderLineHighlight).toBe("none");
    expect(options.occurrencesHighlight).toBe("off");
    expect(options.selectionHighlight).toBe(false);
    expect(options.minimap).toEqual({ enabled: false });
    expect(options.overviewRulerLanes).toBe(0);
    expect(options.guides).toEqual({ indentation: false, bracketPairs: false });
    expect(options.stickyScroll).toEqual({ enabled: false });
    expect(options.bracketPairColorization).toEqual({ enabled: false });
  });

  it("hides the scrollbars as the kit does (scrollbar-width: none) and casts no scroll shadow", () => {
    expect(kitEditorOptions(INPUT).scrollbar).toMatchObject({ vertical: "hidden", horizontal: "hidden", useShadows: false });
  });

  it("blinks the caret only with full motion and never animates scrolling or the caret", () => {
    expect(kitEditorOptions(INPUT).cursorBlinking).toBe("blink");
    expect(kitEditorOptions({ ...INPUT, reduced: true }).cursorBlinking).toBe("solid");
    for (const reduced of [false, true]) {
      const options = kitEditorOptions({ ...INPUT, reduced });
      expect(options.smoothScrolling).toBe(false);
      expect(options.cursorSmoothCaretAnimation).toBe("off");
    }
  });

  it("shows ligatures as typed: <= stays two characters", () => {
    expect(kitEditorOptions(INPUT).fontLigatures).toBe(false);
  });

  it("is read-only when the file is, and names itself for screen readers", () => {
    expect(kitEditorOptions({ ...INPUT, readOnly: true }).readOnly).toBe(true);
    expect(kitEditorOptions(INPUT).ariaLabel).toBe("Strategy.java code");
  });

  it("keeps suggestions quiet until the game's own completion provider exists (AGENTS)", () => {
    const options = kitEditorOptions(INPUT);
    expect(options.quickSuggestions).toBe(false);
    expect(options.suggestOnTriggerCharacters).toBe(false);
    expect(options.wordBasedSuggestions).toBe("off");
    expect(options.parameterHints).toEqual({ enabled: false });
  });

  it("indents with 4 spaces, as the starters and the static code view do", () => {
    expect(KIT_MODEL_OPTIONS).toEqual({ tabSize: 4, indentSize: 4, insertSpaces: true });
  });

  it("keeps its pop-ups above the clipboard's clipped edges", () => {
    expect(kitEditorOptions(INPUT).fixedOverflowWidgets).toBe(true);
  });
});
