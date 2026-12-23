/*
 * Suggestions while typing: which names the small wooden list may offer. Pure: no Monaco, no React, no I/O.
 *
 * The owner's rule ("typing real code is the skill being taught"): the list helps with spelling and never gives the answer.
 *  - Only names the player has MET: names in the "Bossy explains" cards of the lessons up to this one (read from the cards'
 *    own code, never from a hand-kept list), names in the code the task hands over, and the player's own variables.
 *  - At most 6, after "drone.", "farm.", "tile." (any receiver the cards showed) and after 2 letters of a word.
 *  - Never a whole line, never an argument, never in a comment or in a text in quotes.
 *  - Each entry: the name and 1 plain line from what the cards already say, or the name alone.
 */

/** Java's reserved words and core types: a card's code that uses one makes it "met". */
const JAVA_WORDS: ReadonlySet<string> = new Set(
  "abstract boolean break byte case catch char class continue default do double else extends final finally float for if implements import instanceof int interface long new null private protected public return short static super switch this throw throws true false try void while String".split(" "),
);

export const MAX_SUGGESTIONS = 6;
export const MIN_LETTERS = 2;

export type SuggestionKind = "method" | "constant" | "word" | "variable";

export interface Suggestion {
  readonly name: string;
  /** The line the lesson cards already say about it, or null. */
  readonly say: string | null;
  readonly kind: SuggestionKind;
  /** What goes in: "moveEast()" for a command that takes nothing, "plant(" + caret + ")" as a snippet for one that takes a value. */
  readonly insert: string;
  /** The insert is a snippet whose caret goes inside the brackets. */
  readonly snippet: boolean;
}

interface Member {
  readonly name: string;
  /** Seen only as a call with empty brackets; false when seen with a value, or not as a call. */
  readonly noArguments: boolean;
  readonly isCall: boolean;
}

export interface SuggestSource {
  readonly language: "java" | "sql";
  /** Receiver word (or "*" after a closing bracket) -> the members the cards and the given code showed after it. */
  readonly members: ReadonlyMap<string, ReadonlyMap<string, Member>>;
  /** Words that are not members: Java's reserved words and class names, or SQL words, seen so far. */
  readonly words: ReadonlySet<string>;
  /** Name -> the plain line the cards say about it. */
  readonly says: ReadonlyMap<string, string>;
  /** Extra names that always count as met (a database task's tables and columns). */
  readonly extra: ReadonlyArray<string>;
}

export interface CardLike {
  readonly code: readonly string[];
  readonly parts: ReadonlyArray<{ readonly part: string; readonly say: string }>;
}

/** The code with comments and text in quotes blanked out (same length, line breaks kept), so scans never read into them. */
export function blankStringsAndComments(code: string): string {
  const out: string[] = [];
  const blank = (char: string): string => (char === "\n" ? "\n" : " ");
  let i = 0;
  while (i < code.length) {
    const c = code[i] ?? "";
    const next = code[i + 1] ?? "";
    if (c === "/" && next === "/") {
      while (i < code.length && code[i] !== "\n") {
        out.push(" ");
        i += 1;
      }
    } else if (c === "/" && next === "*") {
      out.push(" ", " ");
      i += 2;
      while (i < code.length && !(code[i] === "*" && code[i + 1] === "/")) {
        out.push(blank(code[i] ?? ""));
        i += 1;
      }
      if (i < code.length) {
        out.push(" ", " ");
        i += 2;
      }
    } else if (c === '"' || c === "'") {
      out.push(c);
      i += 1;
      while (i < code.length && code[i] !== c && code[i] !== "\n") {
        if (code[i] === "\\") {
          out.push(" ");
          i += 1;
        }
        out.push(" ");
        i += 1;
      }
      if (i < code.length && code[i] === c) {
        out.push(c);
        i += 1;
      }
    } else {
      out.push(c);
      i += 1;
    }
  }
  return out.join("");
}

const MEMBER = /([A-Za-z_]\w*|\))\s*\.\s*([A-Za-z_]\w*)/g;
const CALL_AFTER = /^\s*(\()\s*(\))?/;
const WORD = /(?<![.\w])[A-Za-z_]\w*/g;

/** Reads the names the given code samples show. `sqlWords` is the language's word list for SQL (empty for Java). */
export function indexCode(codes: ReadonlyArray<string>, language: "java" | "sql" = "java", sqlWords: ReadonlySet<string> = new Set()): { members: Map<string, Map<string, Member>>; words: Set<string> } {
  const members = new Map<string, Map<string, Member>>();
  const words = new Set<string>();
  for (const code of codes) {
    const clean = blankStringsAndComments(code);
    if (language === "java") {
      for (const match of clean.matchAll(MEMBER)) {
        const receiver = match[1] === ")" ? "*" : (match[1] ?? "");
        const name = match[2] ?? "";
        const call = CALL_AFTER.exec(clean.slice((match.index ?? 0) + match[0].length));
        const isCall = call !== null;
        const empty = call?.[2] !== undefined;
        // The thing the dot follows (drone, farm, tile) is a word the player has met too.
        if (receiver !== "*" && !JAVA_WORDS.has(receiver)) words.add(receiver);
        const byName = members.get(receiver) ?? new Map<string, Member>();
        const before = byName.get(name);
        byName.set(name, { name, isCall: (before?.isCall ?? false) || isCall, noArguments: isCall && empty && (before === undefined || before.noArguments) });
        members.set(receiver, byName);
      }
    }
    for (const match of clean.matchAll(WORD)) {
      const word = match[0];
      if (language === "java") {
        if (JAVA_WORDS.has(word) || /^[A-Z][A-Za-z0-9]+$/.test(word)) words.add(word);
      } else if (sqlWords.has(word.toUpperCase())) {
        words.add(word.toUpperCase());
      }
    }
  }
  return { members, words };
}

/** The first plain line a card says about `name`: the part that names it, the shortest part when several do. */
export function saysFrom(cards: ReadonlyArray<CardLike>, names: Iterable<string>): Map<string, string> {
  const says = new Map<string, string>();
  const wanted = [...names];
  for (const name of wanted) {
    const pattern = new RegExp(`(?<![\\w])${name.replace(/[$]/g, "\\$&")}(?![\\w])`);
    let best: { part: string; say: string } | null = null;
    for (const card of cards) {
      for (const part of card.parts) {
        if (!pattern.test(part.part) || part.say.trim() === "") continue;
        if (best === null || part.part.length < best.part.length) best = part;
      }
      if (best !== null) break;
    }
    if (best !== null) says.set(name, best.say.trim().replace(/\s+/g, " "));
  }
  return says;
}

export interface SourceInput {
  readonly language?: "java" | "sql";
  /** The cards of the lessons up to this one, in lesson order. */
  readonly cards: ReadonlyArray<CardLike>;
  /** Code the task hands over (a starter, the lines around a part): its names count as met. */
  readonly given: ReadonlyArray<string>;
  /** SQL: the language's words, upper case (the colouring's list). */
  readonly sqlWords?: ReadonlySet<string>;
  /** SQL: the task's tables and columns. */
  readonly extra?: ReadonlyArray<string>;
  /** Word ("drone.plant", "int") -> its short line in the Java words list (lib/ui/javaWords.ts). */
  readonly lines?: ReadonlyMap<string, string>;
}

export function buildSource(input: SourceInput): SuggestSource {
  const language = input.language ?? "java";
  const { members, words } = indexCode([...input.cards.flatMap((card) => card.code.join("\n")), ...input.given], language, input.sqlWords);
  const extra = input.extra ?? [];
  // A line of help only for what a card explains by name: members (moveEast) and words, never the thing before the dot (drone).
  const names = new Set<string>([...words, ...extra]);
  for (const byName of members.values()) for (const name of byName.keys()) names.add(name);
  for (const receiver of members.keys()) names.delete(receiver);
  // The short lines of the Java words list win over the cards' longer ones: a line of help must fit its row.
  // "drone.x" explains x only where x is not also a name of the player's own (a loop's x).
  const short = [...(input.lines ?? [])].flatMap(([word, line]): [string, string][] => {
    const name = word.slice(word.lastIndexOf(".") + 1);
    const fits = word.includes(".") ? names.has(name) && !words.has(name) : words.has(name);
    return fits ? [[name, line]] : [];
  });
  return { language, members, words, says: new Map([...saysFrom(input.cards, names), ...short]), extra };
}

/** Where the caret stands. */
export type SuggestContext =
  | { readonly kind: "member"; readonly receiver: string; readonly prefix: string }
  | { readonly kind: "word"; readonly prefix: string };

/** Whether the end of `text` is inside a comment or a text in quotes (a line comment ends at the line's end; SQL's is "--"). */
export function insideCommentOrString(text: string, language: "java" | "sql" = "java"): boolean {
  let i = 0;
  while (i < text.length) {
    const c = text[i] ?? "";
    const next = text[i + 1] ?? "";
    if ((language === "java" && c === "/" && next === "/") || (language === "sql" && c === "-" && next === "-")) {
      const end = text.indexOf("\n", i);
      if (end < 0) return true;
      i = end + 1;
    } else if (language === "java" && c === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end < 0) return true;
      i = end + 2;
    } else if (c === '"' || c === "'") {
      i += 1;
      while (i < text.length && text[i] !== c && text[i] !== "\n") i += text[i] === "\\" ? 2 : 1;
      if (i >= text.length) return true;
      if (text[i] === "\n") continue;
      i += 1;
    } else {
      i += 1;
    }
  }
  return false;
}

const MEMBER_AT_END = /([A-Za-z_]\w*|\))\s*\.\s*([A-Za-z_]\w*)?$/;
const WORD_AT_END = /(?<![.\w])([A-Za-z_]\w*)$/;

/** What is being typed at the end of `textBefore`: a member after a dot, a word of 2 letters or more, or nothing. */
export function contextAt(textBefore: string, language: "java" | "sql" = "java"): SuggestContext | null {
  if (insideCommentOrString(textBefore, language)) return null;
  const member = MEMBER_AT_END.exec(textBefore);
  if (member !== null) return { kind: "member", receiver: member[1] === ")" ? "*" : (member[1] ?? ""), prefix: member[2] ?? "" };
  const word = WORD_AT_END.exec(textBefore);
  if (word !== null && (word[1] ?? "").length >= MIN_LETTERS) return { kind: "word", prefix: word[1] ?? "" };
  return null;
}

const DECLARED = /\b(?:int|double|boolean|String|char|long|float|var|[A-Z]\w*(?:<[^>;()]*>)?(?:\[\])*)\s+([a-z_]\w*)\s*(?=[=;,):])/g;

/** The player's own variables: names the text declares. The word being typed does not count as its own declaration. */
export function ownVariables(fullText: string, typing: string): ReadonlyArray<string> {
  const clean = blankStringsAndComments(fullText);
  const found = new Set<string>();
  for (const match of clean.matchAll(DECLARED)) {
    const name = match[1] ?? "";
    if (name !== "" && !JAVA_WORDS.has(name)) found.add(name);
  }
  found.delete(typing === "" ? "\u0000" : typing);
  return [...found];
}

function rank(a: string, b: string, prefix: string): number {
  const exactA = a === prefix ? 0 : 1;
  const exactB = b === prefix ? 0 : 1;
  return exactA - exactB || a.length - b.length || a.localeCompare(b);
}

function memberItem(source: SuggestSource, receiver: string, member: Member, prefix: string): Suggestion {
  const say = source.says.get(member.name) ?? null;
  if (!member.isCall) return { name: member.name, say, kind: "constant", insert: member.name, snippet: false };
  // The name already typed in full: taking it adds nothing, so Enter makes a new line (the editor's "smart" Enter).
  if (member.name === prefix) return { name: member.name, say, kind: "method", insert: member.name, snippet: false };
  return member.noArguments ? { name: member.name, say, kind: "method", insert: `${member.name}()`, snippet: false } : { name: member.name, say, kind: "method", insert: `${member.name}($0)`, snippet: true };
}

/** The list for what is typed: at most 6, never from a later lesson, in nothing but code. */
export function suggest(source: SuggestSource, textBefore: string, fullText: string): { readonly items: ReadonlyArray<Suggestion>; readonly prefix: string } {
  const context = contextAt(textBefore, source.language);
  if (context === null) return { items: [], prefix: "" };
  const lower = context.prefix.toLowerCase();
  const matches = (name: string): boolean => name.toLowerCase().startsWith(lower) && name !== "";
  if (context.kind === "member") {
    const byName = source.members.get(context.receiver);
    if (byName === undefined) return { items: [], prefix: context.prefix };
    const items = [...byName.values()].filter((member) => matches(member.name)).sort((a, b) => rank(a.name, b.name, context.prefix)).slice(0, MAX_SUGGESTIONS).map((member) => memberItem(source, context.receiver, member, context.prefix));
    return { items, prefix: context.prefix };
  }
  const seen = new Set<string>();
  const items: Suggestion[] = [];
  const own = source.language === "java" ? ownVariables(fullText, context.prefix) : [];
  const candidates: ReadonlyArray<{ readonly name: string; readonly kind: SuggestionKind }> = [
    ...own.map((name) => ({ name, kind: "variable" as const })),
    ...[...source.words, ...source.extra].map((name) => ({ name, kind: "word" as const })),
  ];
  for (const candidate of candidates.filter((c) => matches(c.name)).sort((a, b) => rank(a.name, b.name, context.prefix))) {
    if (seen.has(candidate.name) || candidate.name === context.prefix && candidate.kind === "variable") continue;
    seen.add(candidate.name);
    items.push({ name: candidate.name, say: source.says.get(candidate.name) ?? null, kind: candidate.kind, insert: candidate.name, snippet: false });
    if (items.length === MAX_SUGGESTIONS) break;
  }
  return { items, prefix: context.prefix };
}
