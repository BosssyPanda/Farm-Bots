// @vitest-environment node
import { describe, expect, it } from "vitest";
import { tokenizeLine } from "@/components/screens/kit/highlight";
import { KIT_JAVA_LANGUAGE_ID, KIT_TOKEN_SCOPES, kitJavaConfiguration, kitTokensProvider } from "@/lib/editor/kitJava";

/** The sample's code card (look-samples commit 6362a5d, index.html), plus a string, a char and a block comment. */
const LINES = [
  "// Plant three rows of wheat.",
  "for (int row = 0; row < 3; row++) {",
  "    for (int col = 0; col < 12; col++) {",
  "        drone.plant(Crop.WHEAT);",
  "        drone.moveEast();",
  "while (drone.harvest()) {",
  '    String label = "row (" + row + ")";',
  "    char c = 'x'; /* not a line comment */",
  "",
];

/** What the static code view draws for a line: each piece's start and its scope ("" for plain ink). */
function staticScopes(line: string): { startIndex: number; scopes: string }[] {
  let startIndex = 0;
  return tokenizeLine(line).map((token) => {
    const piece = { startIndex, scopes: token.kind === null ? "" : KIT_TOKEN_SCOPES[token.kind] };
    startIndex += token.text.length;
    return piece;
  });
}

describe("the editor's Java colouring", () => {
  it("colours every line exactly as the clipboard's static code view does, piece for piece", () => {
    const state = kitTokensProvider.getInitialState();
    for (const line of LINES) {
      expect(kitTokensProvider.tokenize(line, state).tokens, line).toEqual(staticScopes(line));
    }
  });

  it("marks the sample's tokens: keywords, methods, types and constants, numbers, comments", () => {
    const scopeAt = (line: string, text: string): string => {
      const start = line.indexOf(text);
      const tokens = kitTokensProvider.tokenize(line, kitTokensProvider.getInitialState()).tokens;
      const token = tokens.find((candidate) => candidate.startIndex === start);
      if (token === undefined) throw new Error(`no token starts at "${text}"`);
      return token.scopes;
    };
    expect(scopeAt(LINES[1], "for")).toBe(KIT_TOKEN_SCOPES.k);
    expect(scopeAt(LINES[1], "0")).toBe(KIT_TOKEN_SCOPES.n);
    expect(scopeAt(LINES[3], "plant")).toBe(KIT_TOKEN_SCOPES.m);
    expect(scopeAt(LINES[3], "Crop")).toBe(KIT_TOKEN_SCOPES.t);
    expect(scopeAt(LINES[3], "WHEAT")).toBe(KIT_TOKEN_SCOPES.t);
    expect(scopeAt(LINES[0], "//")).toBe(KIT_TOKEN_SCOPES.c);
  });

  it("carries no state from line to line, as the static view highlights line by line", () => {
    const state = kitTokensProvider.getInitialState();
    const result = kitTokensProvider.tokenize("int a = 1;", state);
    expect(result.endState.equals(state)).toBe(true);
    expect(state.clone().equals(state)).toBe(true);
  });

  it("is its own language, so Monaco's lazy Java grammar can never replace it", () => {
    expect(KIT_JAVA_LANGUAGE_ID).toBe("farmbots-java");
  });

  it("gives the editor Java's comments and brackets for commenting, matching and indenting", () => {
    expect(kitJavaConfiguration.comments).toEqual({ lineComment: "//", blockComment: ["/*", "*/"] });
    expect(kitJavaConfiguration.brackets).toEqual([
      ["{", "}"],
      ["[", "]"],
      ["(", ")"],
    ]);
  });
});
