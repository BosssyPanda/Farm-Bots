/**
 * Small typos in a typed query (owner pick "1 Bossy fixes it", 2026-12-23; the autocorrect RULES.md). Pure: no React, no engine.
 * SQLite blames the wrong word for a typo (WHRE is read as a name), so the words are read here, not taken from its message.
 *   - Only an unknown word is repaired, never a word of the lesson, a table, a column or a word of the goal or of the given text.
 *   - Never numbers, signs or quoted text (they are blanked before the words are read), never a 1 or 2 letter word.
 *   - A word that stands in the text itself (a new table the query creates) counts: the form that stands less often is the
 *     typo. When both stand equally often nobody can tell which one is it (rule 7 says the later one; that turned a right word
 *     into a typo in 21 of 3824 sweep cases, so it is left alone).
 *   - A missing ; between 2 statements and a missing ) are tried too.
 * The caller runs every variant, in order, and takes the first that runs; this module only makes the candidates. Words are
 * compared without capitals (SQL does too), so a wrong capital letter is never an error here.
 */
import { skeleton } from "@/lib/runtimes/sql/core.mjs";
import type { SqlMode } from "@/lib/runtimes/sql/core.mjs";
import type { Ask, Fix } from "@/lib/client/fixNote";
import { decideWord } from "@/lib/client/wordRepair";
import type { SqlDatabaseDef } from "@/lib/ui/sqlTask";

/** The words of the SQL the lessons teach, and the plain clause words around them. */
export const SQL_KEYWORDS = [
  "ADD", "ALTER", "AS", "ASC", "AVG", "BEGIN", "BETWEEN", "BLOB", "BOOLEAN", "BY", "CHECK", "COLUMN", "COMMIT", "COUNT", "CREATE", "DATE", "DECIMAL", "DEFAULT", "DELETE", "DESC", "DISTINCT", "DROP", "FALSE", "FLOAT", "FOREIGN", "FROM", "GROUP", "HAVING", "IN", "INNER", "INSERT", "INT", "INTEGER", "INTO", "IS", "JOIN", "KEY", "LEFT", "LIKE", "LIMIT", "MAX", "MIN", "NOT", "NULL", "OFFSET", "ON", "OR", "AND", "ORDER", "OUTER", "PRIMARY", "REAL", "REFERENCES", "RENAME", "ROLLBACK", "SELECT", "SET", "SUM", "TABLE", "TEXT", "TO", "TRUE", "UNION", "UNIQUE", "UPDATE", "VALUES", "VARCHAR", "VIEW", "WHERE", "WITH", "ROUND", "LENGTH", "UPPER", "LOWER", "ABS", "IFNULL", "COALESCE", "CAST", "CASE", "WHEN", "THEN", "ELSE", "END", "EXISTS", "ALL", "ANY", "TRANSACTION", "STRICT", "AUTOINCREMENT", "CONSTRAINT", "CROSS", "NATURAL", "USING", "EXCEPT", "INTERSECT", "PRAGMA", "TEMP", "IF", "REPLACE", "IGNORE", "CHAR", "NUMERIC", "TIMESTAMP",
] as const;

/** Words SQL knows that no lesson here teaches: a typed word is never repaired into one of them (it would be offered as "did you mean WHEN"), though a player who types one is left alone. */
const NOT_TAUGHT = new Set(["case", "when", "then", "else", "end", "cross", "natural", "using", "except", "intersect", "union", "outer", "exists", "all", "any", "cast", "coalesce", "ifnull", "abs", "length", "upper", "lower", "autoincrement", "constraint", "temp", "if", "ignore", "replace", "timestamp", "offset", "strict", "pragma", "check", "default"]);
const taught = (words: Iterable<string>): string[] => [...words].filter((word) => !NOT_TAUGHT.has(word));

const READ_FIRST = ["SELECT", "WITH"];
const WRITE_FIRST = ["SELECT", "WITH", "CREATE", "INSERT", "UPDATE", "DELETE", "DROP", "ALTER", "PRAGMA", "BEGIN", "COMMIT", "ROLLBACK"];
const WORD = /[A-Za-z_][A-Za-z0-9_]*/g;

/** What the words of one task are: the lesson's SQL, the tables and columns of its database, and the goal and given text. */
export interface SqlVocab {
  /** lower case word -> how it is written when it replaces a typo. */
  readonly words: ReadonlyMap<string, string>;
}

/** Tables and columns of the database, plus the words of the texts the player was given (goal, scaffold, starter): never the model answer or the hints. */
export function sqlVocab(database: SqlDatabaseDef, given: readonly string[]): SqlVocab {
  const words = new Map<string, string>();
  for (const word of SQL_KEYWORDS) words.set(word.toLowerCase(), word);
  const add = (word: string): void => {
    if (word.length >= 3 && !words.has(word.toLowerCase())) words.set(word.toLowerCase(), word.toLowerCase());
  };
  for (const table of database.tables) {
    add(table.name);
    for (const column of table.columns) add(column.name);
  }
  for (const text of given) for (const word of skeleton(text).match(WORD) ?? []) add(word);
  return { words };
}

/** One way to read the typed text as a query with its typos repaired, with what was changed (positions in the repaired text). */
export interface SqlVariant {
  readonly query: string;
  readonly fixes: readonly Fix[];
}

export interface SqlPlan {
  readonly variants: readonly SqlVariant[];
  readonly ask: Ask | null;
}

interface Edit {
  readonly start: number;
  readonly end: number;
  readonly to: string;
  readonly from: string;
}

/** The text with the edits made (edits in text order, none touching), and the 1-based place of each in the new text. */
function apply(query: string, edits: readonly Edit[], file: string): SqlVariant {
  let out = "";
  let at = 0;
  const fixes: Fix[] = [];
  for (const edit of edits) {
    out += query.slice(at, edit.start);
    const before = out;
    out += edit.to;
    at = edit.end;
    const lines = before.split("\n");
    const col = (lines[lines.length - 1] ?? "").length + 1;
    fixes.push({ file, line: lines.length, col, endCol: col + edit.to.length, from: edit.from, to: edit.to });
  }
  return { query: out + query.slice(at), fixes };
}

interface Token {
  readonly word: string;
  readonly start: number;
  readonly end: number;
}

function tokens(flat: string): Token[] {
  const out: Token[] = [];
  for (const match of flat.matchAll(WORD)) {
    const start = match.index;
    // 12abc and 2.5e3: a word glued to a number is part of the number
    if (start > 0 && /[0-9]/.test(flat[start - 1]!)) continue;
    out.push({ word: match[0], start, end: start + match[0].length });
  }
  return out;
}

/** How a repaired word is written: a keyword keeps the capitals style of the typed word (all small stays small), a name stays as the vocabulary has it. */
function written(vocab: SqlVocab, typed: string, key: string): string {
  const form = vocab.words.get(key) ?? key;
  if (/^[A-Z]+$/.test(form)) return typed === typed.toLowerCase() ? form.toLowerCase() : form;
  return form;
}

/** The places where the query itself makes up a name (a new table, view, column or alias): such a word is the player's own, never repaired toward another name. */
function declaredAt(flat: string): Set<number> {
  const out = new Set<number>();
  for (const match of flat.matchAll(/\b(?:CREATE\s+(?:TEMP\s+|TEMPORARY\s+)?(?:TABLE|VIEW)\s+(?:IF\s+NOT\s+EXISTS\s+)?|ADD\s+(?:COLUMN\s+)?|RENAME\s+(?:COLUMN\s+\w+\s+)?TO\s+|\bAS\s+)([A-Za-z_][A-Za-z0-9_]*)/gi)) out.add(match.index + match[0].length - match[1]!.length);
  // the columns of a CREATE TABLE: the first word of each top-level item between its brackets
  for (const match of flat.matchAll(/\bCREATE\s+(?:TEMP\s+|TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[A-Za-z_][A-Za-z0-9_]*\s*\(/gi)) {
    let depth = 1;
    let itemStart = true;
    for (let i = match.index + match[0].length; i < flat.length && depth > 0; i += 1) {
      const c = flat[i]!;
      if (c === "(") depth += 1;
      else if (c === ")") depth -= 1;
      else if (depth === 1 && c === ",") itemStart = true;
      else if (itemStart && /[A-Za-z_]/.test(c)) {
        const word = /^[A-Za-z_][A-Za-z0-9_]*/.exec(flat.slice(i))![0];
        if (!/^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT)$/i.test(word)) out.add(i);
        i += word.length - 1;
        itemStart = false;
      } else if (!/\s/.test(c)) itemStart = false;
    }
  }
  return out;
}

export function planRepair(query: string, mode: SqlMode, vocab: SqlVocab, file: string): SqlPlan {
  const flat = skeleton(query);
  const all = tokens(flat);
  const counts = new Map<string, number>();
  for (const token of all) {
    const key = token.word.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  // The words the query makes up are found on a copy where the plain keyword typos (CRETE TABLE) are already read right, so a typo in CREATE does not hide them. Edits keep the word count, so token i is token i.
  const keywordPool = taught(SQL_KEYWORDS.map((word) => word.toLowerCase()));
  let shadow = flat;
  for (const token of [...all].reverse()) {
    if (vocab.words.has(token.word.toLowerCase()) || token.word.length < 3) continue;
    const quick = decideWord(token.word.toLowerCase(), keywordPool);
    if (quick.kind === "fix") shadow = shadow.slice(0, token.start) + quick.to + shadow.slice(token.end);
  }
  const shadowTokens = tokens(shadow);
  const declaredShadow = declaredAt(shadow);
  const declared = new Set<number>();
  shadowTokens.forEach((token, index) => {
    if (declaredShadow.has(token.start) && all[index] !== undefined) declared.add(all[index]!.start);
  });
  const startWords = (mode === "read" ? READ_FIRST : WRITE_FIRST).map((word) => word.toLowerCase());
  const edits: Edit[] = [];
  let atStart = true;
  let previous = "";
  for (let i = 0; i < all.length; i += 1) {
    const token = all[i]!;
    const between = flat.slice(i === 0 ? 0 : all[i - 1]!.end, token.start);
    if (between.includes(";") || i === 0) atStart = true;
    else atStart = false;
    const key = token.word.toLowerCase();
    const before = previous;
    previous = key;
    if (vocab.words.has(key)) {
      // a known word stays, whatever stands around it
      continue;
    }
    if (token.word.length < 3 || declared.has(token.start)) continue;
    // a name the query made up and uses more often than this word is what this word was meant to be (equally often: nobody can tell which is the typo, so nothing is changed)
    const own = counts.get(key) ?? 0;
    const madeUp = [...counts.keys()].filter((other) => other !== key && !vocab.words.has(other) && other.length >= 4 && (counts.get(other) ?? 0) > own);
    const pool = atStart ? startWords : before === "insert" ? ["into"] : [...taught(vocab.words.keys()), ...madeUp];
    const decision = decideWord(key, pool);
    if (decision.kind === "none") continue;
    if (decision.kind === "ask") {
      const lines = query.slice(0, token.start).split("\n");
      const col = (lines[lines.length - 1] ?? "").length + 1;
      return { variants: [], ask: { file, line: lines.length, col, endCol: col + token.word.length, from: token.word, options: [written(vocab, token.word, decision.options[0]), written(vocab, token.word, decision.options[1])] } };
    }
    edits.push({ start: token.start, end: token.end, from: token.word, to: written(vocab, token.word, decision.to) });
  }
  const variants: SqlVariant[] = [];
  const seen = new Set<string>();
  const push = (variant: SqlVariant): void => {
    if (variant.fixes.length === 0 || variant.fixes.length > 3 || variant.query === query || seen.has(variant.query)) return;
    seen.add(variant.query);
    variants.push(variant);
  };
  if (edits.length > 0) push(apply(query, edits, file));
  // a missing ; between 2 statements, then a missing )
  const semicolons = missingSemicolons(query, flat, startWords);
  const brackets = missingBracket(flat);
  const withWords = edits;
  if (semicolons.length > 0) push(apply(query, mergeEdits([...withWords, ...semicolons]), file));
  for (const bracket of brackets) {
    push(apply(query, mergeEdits([...withWords, ...bracket]), file));
    if (semicolons.length > 0) push(apply(query, mergeEdits([...withWords, ...semicolons, ...bracket]), file));
  }
  return { variants, ask: null };
}

function mergeEdits(edits: readonly Edit[]): Edit[] {
  return [...edits].sort((a, b) => a.start - b.start || a.end - b.end);
}

/** Words that never end a statement: a new line after them continues it. */
const CONTINUES = new Set(["as", "union", "all", "intersect", "except", "with", "exists", "in", "and", "or", "not", "on", "from", "where", "set", "by", "into", "values", "join", "select", "then", "else", "when", "case", "is", "like", "between"]);

function missingSemicolons(query: string, flat: string, startWords: readonly string[]): Edit[] {
  const out: Edit[] = [];
  const lineStarts = [...flat.matchAll(/^[ \t]*([A-Za-z_]+)/gm)];
  for (const match of lineStarts) {
    const word = match[1]!.toLowerCase();
    if (word === "with" || !startWords.includes(word)) continue;
    const at = match.index + match[0].length - match[1]!.length;
    const head = flat.slice(0, at).trimEnd();
    if (head === "") continue;
    const last = head[head.length - 1]!;
    if (last === ";" || last === "," || last === "(") continue;
    if ((head.match(/\(/g) ?? []).length !== (head.match(/\)/g) ?? []).length) continue;
    const lastWord = /([A-Za-z_]+)$/.exec(head)?.[1]?.toLowerCase() ?? "";
    if (CONTINUES.has(lastWord)) continue;
    // the statement before must itself have started with a statement word
    const priorStart = [...flat.slice(0, head.length).matchAll(/(?:^|;)\s*([A-Za-z_]+)/g)].pop()?.[1]?.toLowerCase();
    if (priorStart === undefined || !startWords.includes(priorStart)) continue;
    out.push({ start: head.length, end: head.length, from: "", to: ";" });
  }
  return out;
}

/** Where a missing ) could stand, one answer per place to try: at the end of the statement, or before the next clause word. */
function missingBracket(flat: string): Edit[][] {
  const options: Edit[][] = [];
  for (const match of flat.matchAll(/[^;]+/g)) {
    const text = match[0];
    const base = match.index;
    let depth = 0;
    let lastOpen = -1;
    for (let i = 0; i < text.length; i += 1) {
      if (text[i] === "(") {
        depth += 1;
        lastOpen = i;
      } else if (text[i] === ")") depth -= 1;
    }
    if (depth !== 1) continue;
    const end = base + text.trimEnd().length;
    options.push([{ start: end, end, from: "", to: ")" }]);
    const clause = /\b(FROM|WHERE|GROUP|ORDER|HAVING|LIMIT|VALUES)\b/i.exec(text.slice(lastOpen));
    if (clause !== null) {
      const at = base + lastOpen + clause.index;
      const gap = flat.slice(0, at).length - flat.slice(0, at).trimEnd().length;
      options.push([{ start: at - gap, end: at - gap, from: "", to: ")" }]);
    }
  }
  return options;
}

/** The decision for one word the player typed in a blank (a Tweak): the known word it is a typo of, 2 words to ask about, or nothing. A word that is known, or that stood there before, is never replaced. */
export function repairWord(typed: string, vocab: SqlVocab, before: string): { kind: "fix"; to: string } | { kind: "ask"; options: readonly [string, string] } | { kind: "none" } {
  const key = typed.toLowerCase();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(typed) || typed.length < 3 || vocab.words.has(key)) return { kind: "none" };
  const pool = taught(vocab.words.keys()).filter((word) => word !== before.toLowerCase());
  const decision = decideWord(key, pool);
  if (decision.kind === "fix") return { kind: "fix", to: written(vocab, typed, decision.to) };
  if (decision.kind === "ask") {
    // never an ask that names the word that stood there before: it would give the answer away
    return { kind: "ask", options: [written(vocab, typed, decision.options[0]), written(vocab, typed, decision.options[1])] };
  }
  return { kind: "none" };
}
