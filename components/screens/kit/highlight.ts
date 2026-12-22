/**
 * A small static Java highlighter for the kit's code view. The sample's code was hand-marked HTML, so this
 * is new: it produces the sample's classes (k keyword, t type or constant, m method call, n number, c comment).
 */
import type { CSSProperties } from "react";

export type TokenKind = "k" | "t" | "m" | "n" | "c";

export interface Token {
  readonly text: string;
  readonly kind: TokenKind | null;
}

const KEYWORDS: ReadonlySet<string> = new Set([
  "abstract", "boolean", "break", "byte", "case", "catch", "char", "class", "continue", "default", "do",
  "double", "else", "enum", "extends", "false", "final", "finally", "float", "for", "if", "implements",
  "import", "instanceof", "int", "interface", "long", "new", "null", "package", "private", "protected",
  "public", "return", "short", "static", "super", "switch", "this", "throw", "throws", "true", "try",
  "void", "while",
]);

const PIECE = /\/\/.*$|"(?:[^"\\]|\\.)*"|\b\d+(?:\.\d+)?[LlFfDd]?\b|[A-Za-z_$][\w$]*|\s+|./g;
const IDENTIFIER = /^[A-Za-z_$]/;
const NUMBER = /^\d/;
const CAPITAL = /^[A-Z]/;

function classify(piece: string, rest: string): TokenKind | null {
  if (piece.startsWith("//")) return "c";
  if (NUMBER.test(piece)) return "n";
  if (!IDENTIFIER.test(piece)) return null;
  if (KEYWORDS.has(piece)) return "k";
  if (CAPITAL.test(piece)) return "t";
  return /^\s*\(/.test(rest) ? "m" : null;
}

/** Splits one source line into tokens; neighbouring plain pieces are merged. */
export function tokenizeLine(line: string): readonly Token[] {
  const tokens: Token[] = [];
  for (const match of line.matchAll(PIECE)) {
    const text = match[0];
    const kind = classify(text, line.slice((match.index ?? 0) + text.length));
    const last = tokens[tokens.length - 1];
    if (kind === null && last !== undefined && last.kind === null) {
      tokens[tokens.length - 1] = { text: last.text + text, kind: null };
    } else {
      tokens.push({ text, kind });
    }
  }
  return tokens;
}

/** The leading spaces of a code line (a tab counts 4): the width a wrapped line hangs by (kit.module.css .tx --ind). */
export function indentOf(line: string): number {
  let width = 0;
  for (const char of line) {
    if (char === " ") width += 1;
    else if (char === "\t") width += 4;
    else break;
  }
  return width;
}

/** The style that makes a code line's wrapped rows hang by its indent (kit.module.css .tx). */
export function hang(line: string): CSSProperties {
  return { "--ind": indentOf(line) } as CSSProperties;
}
