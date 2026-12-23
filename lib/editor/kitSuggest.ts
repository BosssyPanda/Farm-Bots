/**
 * The suggestion list inside Monaco: the editor's own list widget, fed by lib/editor/suggest.ts and dressed in the kit's paper
 * and wood (kitEditor.module.css). One provider per editor, answering only for its own model.
 */
import type { IDisposable, editor, languages } from "monaco-editor";
import type { Monaco } from "./monacoLoad";
import { MAX_SUGGESTIONS, suggest, type SuggestSource } from "./suggest";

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
  suggest: { showWords: false, showSnippets: false, showIcons: false, showStatusBar: false, preview: false, maxVisibleSuggestions: MAX_SUGGESTIONS, filterGraceful: false, localityBonus: false, shareSuggestSelections: false },
};

const KIND = (monaco: Monaco, kind: "method" | "constant" | "word" | "variable"): languages.CompletionItemKind => {
  const kinds = monaco.languages.CompletionItemKind;
  return kind === "method" ? kinds.Method : kind === "constant" ? kinds.Constant : kind === "variable" ? kinds.Variable : kinds.Keyword;
};

/** Registers the list for `model`; the source is read at each request, so it can arrive later. */
export function attachSuggest(monaco: Monaco, languageId: string, model: editor.ITextModel, getSource: () => SuggestSource | null): IDisposable {
  return monaco.languages.registerCompletionItemProvider(languageId, {
    triggerCharacters: ["."],
    provideCompletionItems(requested, position) {
      const source = getSource();
      if (requested !== model || source === null) return { suggestions: [] };
      const before = requested.getValueInRange({ startLineNumber: 1, startColumn: 1, endLineNumber: position.lineNumber, endColumn: position.column });
      const { items, prefix } = suggest(source, before, requested.getValue());
      const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: position.column - prefix.length, endColumn: position.column };
      return {
        suggestions: items.map((item, at) => ({
          label: { label: item.name, description: item.say ?? undefined },
          kind: KIND(monaco, item.kind),
          insertText: item.insert,
          insertTextRules: item.snippet ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
          range,
          filterText: item.name,
          sortText: String(at).padStart(2, "0"),
        })),
      };
    },
  });
}
