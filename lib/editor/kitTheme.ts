/**
 * The clipboard editor's theme, every value from the approved kit stylesheet (look-samples 6362a5d,
 * kit.css, as components/screens/kit/kit.module.css carries it):
 * - paper #FAF4E6 (.code-wrap) and ink #2B1D14 (.code);
 * - line numbers #7A6C5D (.no);
 * - tokens .k #B4401F, .t #7A5200, .m #1F6E54, .n #7B2F7A, .c #6F6253 in italic (ui.css .c);
 * - the selection in the kit's highlighter yellow #FFE9A8 (.hl), pop-ups on the note paper #FFF3C4 with an
 *   ink edge (.pop), the error squiggle in the kit red #B4401F, whitespace in the rule colour #DDD3BE.
 * The editor's own background is clear, so the clipboard's ruled paper shows through it as it does behind
 * the static code view. No line is lit and nothing casts a soft shadow.
 */
import type { editor } from "monaco-editor";
import { KIT_TOKEN_SCOPES } from "./kitJava";

export const KIT_THEME_NAME = "farmbots-kit";

export const KIT_CODE_COLORS = Object.freeze({
  paper: "#FAF4E6",
  ink: "#2B1D14",
  lineNumber: "#7A6C5D",
  keyword: "#B4401F",
  type: "#7A5200",
  method: "#1F6E54",
  number: "#7B2F7A",
  comment: "#6F6253",
  rule: "#DDD3BE",
  highlight: "#FFE9A8",
  note: "#FFF3C4",
  error: "#B4401F",
});

const TRANSPARENT = "#00000000";
const CLEAR_PAPER = `${KIT_CODE_COLORS.paper}00`;

/** Monaco's token rules take a colour without its #. */
function bare(color: string): string {
  return color.slice(1);
}

export const kitThemeData: editor.IStandaloneThemeData = {
  base: "vs",
  inherit: false,
  rules: [
    { token: "", foreground: bare(KIT_CODE_COLORS.ink) },
    { token: KIT_TOKEN_SCOPES.k, foreground: bare(KIT_CODE_COLORS.keyword) },
    { token: KIT_TOKEN_SCOPES.t, foreground: bare(KIT_CODE_COLORS.type) },
    { token: KIT_TOKEN_SCOPES.m, foreground: bare(KIT_CODE_COLORS.method) },
    { token: KIT_TOKEN_SCOPES.n, foreground: bare(KIT_CODE_COLORS.number) },
    { token: KIT_TOKEN_SCOPES.c, foreground: bare(KIT_CODE_COLORS.comment), fontStyle: "italic" },
  ],
  colors: {
    "editor.background": CLEAR_PAPER,
    "editor.foreground": KIT_CODE_COLORS.ink,
    "editorGutter.background": CLEAR_PAPER,
    "editorLineNumber.foreground": KIT_CODE_COLORS.lineNumber,
    "editorLineNumber.activeForeground": KIT_CODE_COLORS.lineNumber,
    "editorCursor.foreground": KIT_CODE_COLORS.ink,
    "editor.selectionBackground": KIT_CODE_COLORS.highlight,
    "editor.inactiveSelectionBackground": KIT_CODE_COLORS.note,
    "editor.lineHighlightBackground": TRANSPARENT,
    "editor.lineHighlightBorder": TRANSPARENT,
    "editorWhitespace.foreground": KIT_CODE_COLORS.rule,
    "editorBracketMatch.background": KIT_CODE_COLORS.highlight,
    "editorBracketMatch.border": KIT_CODE_COLORS.ink,
    "editorError.foreground": KIT_CODE_COLORS.error,
    "editorWidget.background": KIT_CODE_COLORS.note,
    "editorWidget.border": KIT_CODE_COLORS.ink,
    "editorSuggestWidget.background": KIT_CODE_COLORS.note,
    "editorSuggestWidget.border": KIT_CODE_COLORS.ink,
    "editorHoverWidget.background": KIT_CODE_COLORS.note,
    "editorHoverWidget.border": KIT_CODE_COLORS.ink,
    "scrollbar.shadow": TRANSPARENT,
    "widget.shadow": TRANSPARENT,
    focusBorder: KIT_CODE_COLORS.ink,
  },
};
