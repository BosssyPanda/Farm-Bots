/**
 * The suggestion list inside Monaco: the editor's own list widget, fed by lib/editor/suggest.ts and dressed in the kit's paper
 * and wood (suggestList.css). One provider per editor, answering only for its own model. Loaded with the editor, not with the page.
 */
import type { IDisposable, editor, languages } from "monaco-editor";
import type { Monaco } from "./monacoLoad";
import { suggest, type SuggestSource } from "./suggest";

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
