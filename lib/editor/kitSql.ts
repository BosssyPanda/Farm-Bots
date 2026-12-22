/**
 * The clipboard editor's SQL colouring: the same line highlighter as the clipboard's static code view (tokenizeSql in
 * components/screens/kit/highlight.ts), so the swap to Monaco changes nothing. Its own language id, as the Java one is.
 */
import type { languages } from "monaco-editor";
import { tokenizeSql } from "@/components/screens/kit/highlight";
import { KIT_TOKEN_SCOPES } from "./kitJava";

export const KIT_SQL_LANGUAGE_ID = "farmbots-sql";

const LINE_STATE: languages.IState = {
  clone: () => LINE_STATE,
  equals: (other) => other === LINE_STATE,
};

function lineTokens(line: string): languages.IToken[] {
  const tokens: languages.IToken[] = [];
  let startIndex = 0;
  for (const piece of tokenizeSql(line)) {
    tokens.push({ startIndex, scopes: piece.kind === null ? "" : KIT_TOKEN_SCOPES[piece.kind] });
    startIndex += piece.text.length;
  }
  return tokens;
}

export const kitSqlTokensProvider: languages.TokensProvider = {
  getInitialState: () => LINE_STATE,
  tokenize: (line) => ({ tokens: lineTokens(line), endState: LINE_STATE }),
};

const PAIRS: languages.IAutoClosingPair[] = [
  { open: "[", close: "]" },
  { open: "(", close: ")" },
  { open: "'", close: "'" },
];

/** SQL's comments and brackets, for commenting, matching and indenting. */
export const kitSqlConfiguration: languages.LanguageConfiguration = {
  comments: { lineComment: "--", blockComment: ["/*", "*/"] },
  brackets: [
    ["[", "]"],
    ["(", ")"],
  ],
  autoClosingPairs: PAIRS,
  surroundingPairs: PAIRS,
};
