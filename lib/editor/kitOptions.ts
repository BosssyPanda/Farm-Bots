/**
 * The clipboard editor's options, set so Monaco lays the code out exactly as the static code view does
 * (look-samples 6362a5d ui.css .code, .ln, .no, .tx, resized by design.md change 4): JetBrains Mono at the kit's
 * code size on its lines (kit.module.css --code-size and --lh, read from the page by readCodeMetrics, so the founder's
 * one number and the Settings text size reach the editor), the code after the number column and 14 px of gap
 * (--code-left), no padding of its own (it sits in the code area, which pads 10 px top and
 * bottom), no lit line, no minimap, rulers, guides or visible scrollbars. Suggestions stay quiet until the
 * game's own completion provider exists.
 */
import type { editor } from "monaco-editor";
import { KIT_JAVA_LANGUAGE_ID } from "./kitJava";
import { KIT_THEME_NAME } from "./kitTheme";

export const KIT_CODE_METRICS = Object.freeze({
  /** What the page says when no kit is around to ask (dev pages, tests): the kit's 15 px code on 24 px lines at text size 100%. */
  fontSizePx: 15,
  lineHeightPx: 24,
  /** The gap after the number column (kit.module.css --code-left: 1.8 em of number column + 14 px). */
  codeGapPx: 14,
  /** JetBrains Mono advances 600 units per 1000 em, digits included. */
  digitAdvanceEm: 0.6,
  /** Digits the number column always makes room for. */
  numberMinChars: 3,
});

/** Spaces per indent stop, in the full editor and in the textarea standing in for it. */
export const KIT_TAB_SIZE = 4;

/** The model's indentation: 4 spaces, as the starters and the static view have it. */
export const KIT_MODEL_OPTIONS: editor.ITextModelUpdateOptions = { tabSize: KIT_TAB_SIZE, indentSize: KIT_TAB_SIZE, insertSpaces: true };

/** The code's type as the page sets it. */
export interface CodeMetrics {
  readonly fontSizePx: number;
  readonly lineHeightPx: number;
}

/** The kit's code size and line height at this host, text size included: asks the page what --code-size and --lh resolve to. */
export function readCodeMetrics(host: HTMLElement): CodeMetrics {
  const probe = host.ownerDocument.createElement("span");
  probe.style.cssText = `position:absolute;visibility:hidden;font:400 var(--code-size, ${KIT_CODE_METRICS.fontSizePx}px)/var(--lh, ${KIT_CODE_METRICS.lineHeightPx}px) monospace`;
  host.append(probe);
  const style = host.ownerDocument.defaultView?.getComputedStyle(probe);
  const fontSizePx = Number.parseFloat(style?.fontSize ?? "");
  const lineHeightPx = Number.parseFloat(style?.lineHeight ?? "");
  probe.remove();
  return {
    fontSizePx: Number.isFinite(fontSizePx) ? fontSizePx : KIT_CODE_METRICS.fontSizePx,
    lineHeightPx: Number.isFinite(lineHeightPx) ? lineHeightPx : KIT_CODE_METRICS.lineHeightPx,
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
    lineDecorationsWidth: KIT_CODE_METRICS.codeGapPx,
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
    theme: KIT_THEME_NAME,
    language: KIT_JAVA_LANGUAGE_ID,
    fontFamily: input.fontFamily,
    ariaLabel: input.ariaLabel,
    readOnly: input.readOnly,
    cursorBlinking: input.reduced ? "solid" : "blink",
  };
}
