/** The editor's options for the suggestion list; apart from the list itself (kitSuggest.ts), which loads with the editor. */
import type { editor } from "monaco-editor";

/** Options that turn the list on: it opens by itself while typing, after a dot, never in comments or texts in quotes. */
export function suggestOptions(fontSizePx: number): editor.IStandaloneEditorConstructionOptions {
  return {
    ...SUGGEST_OPTIONS,
    // Readable at 1024 px and at big text size: the list's letters and rows follow the code's size.
    suggestFontSize: Math.round(fontSizePx),
    suggestLineHeight: Math.round(fontSizePx * 1.9),
  };
}

const SUGGEST_OPTIONS: editor.IStandaloneEditorConstructionOptions = {
  quickSuggestions: { other: true, comments: false, strings: false },
  suggestOnTriggerCharacters: true,
  // "smart": Enter takes the entry only when that changes the text, so Enter on a fully typed first entry makes a new line.
  acceptSuggestionOnEnter: "smart",
  acceptSuggestionOnCommitCharacter: false,
  wordBasedSuggestions: "off",
  suggestSelection: "first",
  suggest: { showWords: false, showSnippets: false, showIcons: false, showStatusBar: false, preview: false, filterGraceful: false, localityBonus: false, shareSuggestSelections: false },
};
