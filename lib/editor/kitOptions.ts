/**
 * The clipboard editor's options, set so Monaco lays the code out exactly as the static code view does
 * (look-samples 6362a5d ui.css .code, .ln, .no, .tx): 12.5 px JetBrains Mono on 22 px lines, the code
 * 32 px from the left edge, no padding of its own (it sits in the code area, which pads 10 px top and
 * bottom), no lit line, no minimap, rulers, guides or visible scrollbars. Suggestions stay quiet until the
 * game's own completion provider exists.
 */
import type { editor } from "monaco-editor";
import { KIT_JAVA_LANGUAGE_ID } from "./kitJava";
import { KIT_THEME_NAME } from "./kitTheme";

export const KIT_CODE_METRICS = Object.freeze({
  fontSizePx: 12.5,
  lineHeightPx: 22,
  /** Where the code starts: the static view's 32 px number column (.no flex: 0 0 32px). */
  codeLeftPx: 32,
  /** JetBrains Mono advances 600 units per 1000 em, digits included. */
  digitAdvanceEm: 0.6,
  /** Digits the number column always makes room for. */
  numberMinChars: 3,
});

/** Spaces per indent stop, in the full editor and in the textarea standing in for it. */
export const KIT_TAB_SIZE = 4;

/** The model's indentation: 4 spaces, as the starters and the static view have it. */
export const KIT_MODEL_OPTIONS: editor.ITextModelUpdateOptions = { tabSize: KIT_TAB_SIZE, indentSize: KIT_TAB_SIZE, insertSpaces: true };

export interface KitEditorOptionInput {
  /** next/font's hashed family for JetBrains Mono (lib/ui/fonts.ts codeFontFamily). */
  readonly fontFamily: string;
  readonly ariaLabel: string;
  readonly readOnly: boolean;
  /** The motion policy is "reduce": the caret stops blinking. */
  readonly reduced: boolean;
}

/** Monaco's number column: lineNumbersMinChars digits, rounded to whole pixels as Monaco rounds them. */
export function numberColumnWidth(digitWidthPx: number): number {
  return Math.round(KIT_CODE_METRICS.numberMinChars * digitWidthPx);
}

const DIGIT_WIDTH_PX = KIT_CODE_METRICS.fontSizePx * KIT_CODE_METRICS.digitAdvanceEm;
/** The gap between the numbers and the code that puts the code at 32 px. */
const LINE_DECORATIONS_WIDTH_PX = KIT_CODE_METRICS.codeLeftPx - numberColumnWidth(DIGIT_WIDTH_PX);

const LAYOUT_OPTIONS: editor.IStandaloneEditorConstructionOptions = {
  fontSize: KIT_CODE_METRICS.fontSizePx,
  lineHeight: KIT_CODE_METRICS.lineHeightPx,
  fontWeight: "400",
  letterSpacing: 0,
  fontLigatures: false,
  padding: { top: 0, bottom: 0 },
  lineNumbers: "on",
  lineNumbersMinChars: KIT_CODE_METRICS.numberMinChars,
  lineDecorationsWidth: LINE_DECORATIONS_WIDTH_PX,
  glyphMargin: false,
  folding: false,
  // A line longer than the clipboard wraps at word breaks, as the static view does (kit.module.css .tx): no code is clipped.
  wordWrap: "on",
  wrappingIndent: "same",
  scrollBeyondLastLine: false,
  scrollBeyondLastColumn: 0,
  automaticLayout: true,
  fixedOverflowWidgets: true,
};

const QUIET_OPTIONS: editor.IStandaloneEditorConstructionOptions = {
  renderLineHighlight: "none",
  minimap: { enabled: false },
  overviewRulerLanes: 0,
  overviewRulerBorder: false,
  hideCursorInOverviewRuler: true,
  guides: { indentation: false, bracketPairs: false },
  bracketPairColorization: { enabled: false },
  stickyScroll: { enabled: false },
  scrollbar: { vertical: "hidden", horizontal: "hidden", useShadows: false, alwaysConsumeMouseWheel: false },
  quickSuggestions: false,
  suggestOnTriggerCharacters: false,
  wordBasedSuggestions: "off",
  parameterHints: { enabled: false },
  links: false,
  smoothScrolling: false,
  cursorSmoothCaretAnimation: "off",
  mouseWheelZoom: false,
};

export function kitEditorOptions(input: KitEditorOptionInput): editor.IStandaloneEditorConstructionOptions {
  return {
    ...LAYOUT_OPTIONS,
    ...QUIET_OPTIONS,
    theme: KIT_THEME_NAME,
    language: KIT_JAVA_LANGUAGE_ID,
    fontFamily: input.fontFamily,
    ariaLabel: input.ariaLabel,
    readOnly: input.readOnly,
    cursorBlinking: input.reduced ? "solid" : "blink",
  };
}
