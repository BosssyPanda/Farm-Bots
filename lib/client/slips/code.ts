/**
 * Reads the player's Java just far enough for the slip rules: what is code and what is a note or a text, which names it makes and
 * where they end, its methods and classes. No parser: the code is broken when these rules are asked. Pure: no React, no I/O.
 */
export interface CodeFile {
  readonly name: string;
  readonly content: string;
  readonly readOnly?: boolean;
}

/** Words that can stand in front of a name and are no type. */
const NO_TYPES: ReadonlySet<string> = new Set(["return", "new", "else", "throw", "throws", "import", "package", "case", "extends", "implements", "instanceof", "public", "private", "protected", "static", "final", "abstract", "class", "interface", "enum"]);

/** The code with its notes and the insides of its texts blanked out, letter for letter: every place and line stays. */
export function bareCode(code: string): string {
  let out = "";
  let i = 0;
  const blank = (): void => {
    out += code[i] === "\n" ? "\n" : " ";
    i += 1;
  };
  while (i < code.length) {
    const two = code.slice(i, i + 2);
    if (two === "//") while (i < code.length && code[i] !== "\n") blank();
    else if (two === "/*") {
      const end = code.indexOf("*/", i + 2);
      const stop = end < 0 ? code.length : end + 2;
      while (i < stop) blank();
    } else if (code[i] === '"' || code[i] === "'") {
      const quote = code[i];
      out += quote;
      i += 1;
      while (i < code.length && code[i] !== quote && code[i] !== "\n") {
        if (code[i] === "\\" && code[i + 1] !== "\n" && i + 1 < code.length) blank();
        blank();
      }
      if (code[i] === quote) {
        out += quote;
        i += 1;
      }
    } else {
      out += code[i];
      i += 1;
    }
  }
  return out;
}

export const lineOf = (bare: string, at: number): number => bare.slice(0, at).split("\n").length;

/** Where the ( or { at `open` is closed; the end of the code when it never is. */
export function closeOf(bare: string, open: number): number {
  const [from, to] = bare[open] === "(" ? ["(", ")"] : ["{", "}"];
  let depth = 0;
  for (let i = open; i < bare.length; i += 1) {
    if (bare[i] === from) depth += 1;
    if (bare[i] === to) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return bare.length;
}

/** The { whose block holds the place `at`, or -1 outside every block. */
function blockAround(bare: string, at: number): number {
  let depth = 0;
  for (let i = at - 1; i >= 0; i -= 1) {
    if (bare[i] === "}") depth += 1;
    if (bare[i] === "{") {
      if (depth === 0) return i;
      depth -= 1;
    }
  }
  return -1;
}

export interface Made {
  readonly name: string;
  readonly type: string;
  readonly line: number;
  /** The last line on which the name can be used. */
  readonly until: number;
  /** An attribute of a class: made between the { } of the class itself. */
  readonly field: boolean;
}

const MAKES = /([A-Za-z_]\w*(?:<[^;(){}]*>)?(?:\[\])*)\s+([A-Za-z_]\w*)\s*(?==(?!=)|;|,|\)|:(?!:))/g;

/** Every variable, attribute and parameter the code makes, in order. */
export function madeIn(bare: string): readonly Made[] {
  const made: Made[] = [];
  for (const match of bare.matchAll(MAKES)) {
    const [, type, name] = match;
    if (NO_TYPES.has(type) || NO_TYPES.has(name)) continue;
    const at = match.index;
    const around = blockAround(bare, at);
    const head = bare.lastIndexOf("(", at);
    const inHead = head > around && closeOf(bare, head) > at;
    const open = inHead ? bare.indexOf("{", closeOf(bare, head)) : around;
    const end = open < 0 ? bare.length : closeOf(bare, open);
    const owner = around < 0 ? "" : bare.slice(Math.max(0, bare.lastIndexOf("\n", around - 1)), around);
    made.push({ name, type, line: lineOf(bare, at + match[0].lastIndexOf(name)), until: lineOf(bare, end), field: !inHead && around >= 0 && /\b(?:class|interface|enum)\s+\w/.test(owner) });
  }
  return made;
}

export interface Method {
  readonly name: string;
  readonly type: string;
  readonly line: number;
  readonly last: number;
  readonly body: string;
  readonly isStatic: boolean;
}

const METHOD = /((?:\b(?:public|private|protected|static|final|abstract)\s+)*)([A-Za-z_]\w*(?:<[^;(){}]*>)?(?:\[\])*)\s+([A-Za-z_]\w*)\s*\([^(){}]*\)\s*(?:throws\s+[\w\s,.]+?)?\s*\{/g;

/** Every method with a type in front; a constructor has none and is not listed. */
export function methodsIn(bare: string): readonly Method[] {
  return [...bare.matchAll(METHOD)].filter((match) => !NO_TYPES.has(match[2])).map((match) => {
    const open = match.index + match[0].length - 1;
    const close = closeOf(bare, open);
    return { name: match[3], type: match[2], line: lineOf(bare, match.index + match[0].lastIndexOf(match[3])), last: lineOf(bare, close), body: bare.slice(open, close), isStatic: /\bstatic\b/.test(match[1]) };
  });
}

export const methodAt = (bare: string, line: number): Method | null => methodsIn(bare).find((method) => method.line <= line && line <= method.last) ?? null;

/** The classes the program's files make, each with its file. */
export function classesIn(files: readonly CodeFile[]): ReadonlyMap<string, CodeFile> {
  const classes = new Map<string, CodeFile>();
  for (const file of files) for (const match of bareCode(file.content).matchAll(/\b(?:class|interface|enum)\s+([A-Za-z_]\w*)/g)) classes.set(match[1], file);
  return classes;
}

/** The lines (1-based) the player typed: those the task's own text does not have. Each line of the task counts once. */
export function typedLines(now: string, start: string): ReadonlySet<number> {
  const left = start.split("\n").map((row) => row.trim());
  const typed = new Set<number>();
  now.split("\n").forEach((row, index) => {
    const same = left.indexOf(row.trim());
    if (same >= 0) left.splice(same, 1);
    else typed.add(index + 1);
  });
  return typed;
}
