/**
 * The clipboard editor's Java colouring. It runs the same line highlighter as the clipboard's static code
 * view (components/screens/kit/highlight.ts), so the two colour every line identically and the swap to
 * Monaco changes nothing. It is its own language id, so Monaco's lazily loaded Java grammar can never
 * replace it.
 */
import type { languages } from "monaco-editor";
import { tokenizeLine, type TokenKind } from "@/components/screens/kit/highlight";

export const KIT_JAVA_LANGUAGE_ID = "farmbots-java";

/** Monaco token scopes for the highlighter's kinds (kit.css .k .t .m .n .c); plain ink is the empty scope. */
export const KIT_TOKEN_SCOPES: Readonly<Record<TokenKind, string>> = Object.freeze({
  k: "keyword",
  t: "type",
  m: "method",
  n: "number",
  c: "comment",
});

const PLAIN_SCOPE = "";

/** The highlighter reads one line at a time, so every line starts from this one state. */
const LINE_STATE: languages.IState = {
  clone: () => LINE_STATE,
  equals: (other) => other === LINE_STATE,
};

function lineTokens(line: string): languages.IToken[] {
  const tokens: languages.IToken[] = [];
  let startIndex = 0;
  for (const piece of tokenizeLine(line)) {
    tokens.push({ startIndex, scopes: piece.kind === null ? PLAIN_SCOPE : KIT_TOKEN_SCOPES[piece.kind] });
    startIndex += piece.text.length;
  }
  return tokens;
}

export const kitTokensProvider: languages.TokensProvider = {
  getInitialState: () => LINE_STATE,
  tokenize: (line) => ({ tokens: lineTokens(line), endState: LINE_STATE }),
};

const PAIRS: languages.IAutoClosingPair[] = [
  { open: "{", close: "}" },
  { open: "[", close: "]" },
  { open: "(", close: ")" },
  { open: '"', close: '"' },
  { open: "'", close: "'" },
];

/** Java's comments and brackets, as Monaco's own Java configuration has them, for commenting, matching and indenting. */
export const kitJavaConfiguration: languages.LanguageConfiguration = {
  comments: { lineComment: "//", blockComment: ["/*", "*/"] },
  brackets: [
    ["{", "}"],
    ["[", "]"],
    ["(", ")"],
  ],
  autoClosingPairs: PAIRS,
  surroundingPairs: PAIRS,
};
