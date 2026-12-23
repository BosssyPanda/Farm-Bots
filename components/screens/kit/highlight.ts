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

/**
 * The width of a word field in the code (kit.module.css .blank) that shows `chars` letters whole: its padding and border take
 * 20 px, the cursor behind the last letter 2 px. Narrower, and the field scrolls and cuts the first letter.
 */
export function blankWidth(chars: number): string {
  return `calc(${chars}ch + 22px)`;
}

/** The style that makes a code line's wrapped rows hang by its indent (kit.module.css .tx). */
export function hang(line: string): CSSProperties {
  return { "--ind": indentOf(line) } as CSSProperties;
}

export const SQL_KEYWORDS: ReadonlySet<string> = new Set([
  "ADD", "ALTER", "AND", "AS", "ASC", "AVG", "BEGIN", "BETWEEN", "BY", "CASCADE", "CHECK", "COMMIT", "COUNT", "CREATE", "CROSS", "DEFAULT", "DELETE", "DESC",
  "DISTINCT", "DROP", "ELSE", "END", "EXISTS", "FOREIGN", "FROM", "FULL", "GROUP", "HAVING", "IN", "INNER", "INSERT", "INTO", "IS", "JOIN", "KEY", "LEFT",
  "LIKE", "LIMIT", "MAX", "MIN", "NOT", "NULL", "ON", "OR", "ORDER", "OUTER", "PRIMARY", "REFERENCES", "RENAME", "RIGHT", "ROLLBACK", "SELECT", "SET", "SUM",
  "TABLE", "THEN", "TO", "UNIQUE", "UPDATE", "VALUES", "VIEW", "WHEN", "WHERE", "WITH", "COLUMN", "CASE", "UNION", "TRANSACTION", "IF", "CONSTRAINT",
]);
const SQL_TYPES: ReadonlySet<string> = new Set(["INTEGER", "INT", "TEXT", "REAL", "BLOB", "VARCHAR", "CHAR", "DATE", "DECIMAL", "FLOAT", "BOOLEAN", "NUMERIC"]);
const SQL_PIECE = /--.*$|'(?:[^']|'')*'|\b\d+(?:\.\d+)?\b|[A-Za-z_][\w]*|\s+|./g;

/**
 * Splits one SQL line into the kit's token kinds (the colours of the Java view: k keyword, t type or text in quotes, m a name
 * of a table or column, n number, c comment). Keywords are found in any case, since SQL does not care. Neighbouring plain
 * pieces are merged.
 */
export function tokenizeSql(line: string): readonly Token[] {
  const tokens: Token[] = [];
  for (const match of line.matchAll(SQL_PIECE)) {
    const text = match[0];
    let kind: TokenKind | null = null;
    if (text.startsWith("--")) kind = "c";
    else if (text.startsWith("'")) kind = "t";
    else if (NUMBER.test(text)) kind = "n";
    else if (IDENTIFIER.test(text)) kind = SQL_KEYWORDS.has(text.toUpperCase()) ? "k" : SQL_TYPES.has(text.toUpperCase()) ? "t" : "m";
    const last = tokens[tokens.length - 1];
    if (kind === null && last !== undefined && last.kind === null) tokens[tokens.length - 1] = { text: last.text + text, kind: null };
    else tokens.push({ text, kind });
  }
  return tokens;
}
