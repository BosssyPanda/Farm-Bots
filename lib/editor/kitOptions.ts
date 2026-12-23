/**
 * The clipboard editor's options, set so Monaco lays the code out exactly as the static code view does
 * (look-samples 6362a5d ui.css .code, .ln, .no, .tx, resized by design.md change 4): JetBrains Mono at the kit's
 * code size on its lines (kit.module.css --code-size and --lh, read from the page by readCodeMetrics, so the founder's
 * one set of numbers, the window width and the Settings text size reach the editor), the line numbers in a 4-digit
 * column and the code starting at --code-left (the rest of the gutter is the gap), no padding of its own (it sits in the code area, which pads 10 px top and
 * bottom), no lit line, no minimap, rulers, guides or visible scrollbars. Suggestions stay quiet unless the screen
 * gives the editor a source (suggest: lib/editor/kitSuggest.ts).
 */
import type { editor } from "monaco-editor";
import { KIT_JAVA_LANGUAGE_ID } from "./kitJava";
import { suggestOptions } from "./suggestOptions";
import { KIT_THEME_NAME } from "./kitTheme";

export const KIT_CODE_METRICS = Object.freeze({
  /** What the page says when no kit is around to ask (dev pages, tests): the kit's code under 1280 px at text size 100%: 15 px on 26 px lines. */
  fontSizePx: 15,
  lineHeightPx: 26,
  /** Where the code starts (kit.module.css --code-left: a 44 px gutter plus 12 px at 15 px). */
  codeLeftPx: 56,
  /** JetBrains Mono advances 600 units per 1000 em, digits included. */
  digitAdvanceEm: 0.6,
  /** Digits the number column always makes room for (kit.module.css --code-num is 2.4 em: 4 digits of 0.6 em). */
  numberMinChars: 4,
});

/** Spaces per indent stop, in the full editor and in the textarea standing in for it. */
export const KIT_TAB_SIZE = 4;

/** The model's indentation: 4 spaces, as the starters and the static view have it. */
export const KIT_MODEL_OPTIONS: editor.ITextModelUpdateOptions = { tabSize: KIT_TAB_SIZE, indentSize: KIT_TAB_SIZE, insertSpaces: true };

/** The code's type as the page sets it. */
export interface CodeMetrics {
  readonly fontSizePx: number;
  readonly lineHeightPx: number;
  /** Where the code starts, from the clipboard's left edge of the code area (--code-left). */
  readonly codeLeftPx: number;
}

/** The kit's code size, line height and code start at this host, text size and window width included: asks the page what --code-size, --lh and --code-left resolve to. */
export function readCodeMetrics(host: HTMLElement): CodeMetrics {
  const probe = host.ownerDocument.createElement("span");
  probe.style.cssText = `position:absolute;visibility:hidden;font:400 var(--code-size, ${KIT_CODE_METRICS.fontSizePx}px)/var(--lh, ${KIT_CODE_METRICS.lineHeightPx}px) monospace;width:var(--code-left, ${KIT_CODE_METRICS.codeLeftPx}px)`;
  host.append(probe);
  const style = host.ownerDocument.defaultView?.getComputedStyle(probe);
  const fontSizePx = Number.parseFloat(style?.fontSize ?? "");
  const lineHeightPx = Number.parseFloat(style?.lineHeight ?? "");
  const codeLeftPx = Number.parseFloat(style?.width ?? "");
  probe.remove();
  return {
    fontSizePx: Number.isFinite(fontSizePx) ? fontSizePx : KIT_CODE_METRICS.fontSizePx,
    lineHeightPx: Number.isFinite(lineHeightPx) ? lineHeightPx : KIT_CODE_METRICS.lineHeightPx,
    codeLeftPx: Number.isFinite(codeLeftPx) ? codeLeftPx : KIT_CODE_METRICS.codeLeftPx,
  };
}

export interface KitEditorOptionInput {
  /** next/font's hashed family for JetBrains Mono (lib/ui/fonts.ts codeFontFamily). */
  readonly fontFamily: string;
  readonly ariaLabel: string;
  readonly readOnly: boolean;
  /** The motion policy is "reduce": the caret stops blinking. */
  readonly reduced: boolean;
  /** The code's type from readCodeMetrics; omitted, the defaults of KIT_CODE_METRICS. */
  readonly metrics?: CodeMetrics;
  /** The suggestion list is on for this editor (the screen gave it a source): it opens while typing (lib/editor/kitSuggest.ts). */
  readonly suggest?: boolean;
}

/** Monaco's number column: lineNumbersMinChars digits, rounded to whole pixels as Monaco rounds them. */
export function numberColumnWidth(digitWidthPx: number): number {
  return Math.round(KIT_CODE_METRICS.numberMinChars * digitWidthPx);
}

function layoutOptions(metrics: CodeMetrics): editor.IStandaloneEditorConstructionOptions {
  return {
    fontSize: metrics.fontSizePx,
    lineHeight: metrics.lineHeightPx,
    fontWeight: "400",
    letterSpacing: 0,
    fontLigatures: false,
    padding: { top: 0, bottom: 0 },
    lineNumbers: "on",
    lineNumbersMinChars: KIT_CODE_METRICS.numberMinChars,
    // The rest of the gutter, so the code starts at --code-left whatever the size.
    lineDecorationsWidth: Math.max(0, metrics.codeLeftPx - numberColumnWidth(metrics.fontSizePx * KIT_CODE_METRICS.digitAdvanceEm)),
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
}

const QUIET_OPTIONS: editor.IStandaloneEditorConstructionOptions = {
  renderLineHighlight: "none",
  // The word at the caret is not boxed in grey: a Fix step opens with the caret in the code and nothing marked.
  occurrencesHighlight: "off",
  selectionHighlight: false,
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
    ...layoutOptions(input.metrics ?? KIT_CODE_METRICS),
    ...QUIET_OPTIONS,
    ...(input.suggest === true ? suggestOptions((input.metrics ?? KIT_CODE_METRICS).fontSizePx) : {}),
    theme: KIT_THEME_NAME,
    language: KIT_JAVA_LANGUAGE_ID,
    fontFamily: input.fontFamily,
    ariaLabel: input.ariaLabel,
    readOnly: input.readOnly,
    cursorBlinking: input.reduced ? "solid" : "blink",
  };
}
