/**
 * The row of code signs under the code (owner pick "Row under the code", 2026-12-23). Pure: which keys a task shows, in which order.
 * It reads only what the player can already see or open: the code on the paper, the hints and the goal (never the solution).
 * Signs come in groups, so a task that needs 1 sign of a group shows the whole group and never points at the answer:
 * `( )` `{ }` `[ ]` `< > =` (with `!`) `|| && !` `+ - * / %` `"` `;`. A Fill step always gets the whole set of its language.
 */

export type SignLanguage = "java" | "sql";

/** One key: the text it types and an id for its spoken name and the small word beside it. */
export interface SignKey {
  readonly text: string;
  readonly id: string;
}

type GroupId = "paren" | "brace" | "bracket" | "compare" | "logic" | "not" | "plus" | "math" | "quote" | "apos" | "semi" | "comma" | "star";

const key = (text: string, id: string): SignKey => ({ text, id });
const GROUPS: Readonly<Record<GroupId, readonly SignKey[]>> = {
  paren: [key("(", "paren-open"), key(")", "paren-close")],
  brace: [key("{", "brace-open"), key("}", "brace-close")],
  bracket: [key("[", "bracket-open"), key("]", "bracket-close")],
  compare: [key("<", "less"), key(">", "greater"), key("=", "equals")],
  logic: [key("||", "or"), key("&&", "and")],
  not: [key("!", "not")],
  plus: [key("+", "plus")],
  math: [key("+", "plus"), key("-", "minus"), key("*", "times"), key("/", "divide"), key("%", "remainder")],
  quote: [key('"', "quote")],
  apos: [key("'", "apostrophe")],
  semi: [key(";", "semicolon")],
  comma: [key(",", "comma")],
  star: [key("*", "star")],
};

/** The order the keys stand in, left to right, and which groups the language has. */
const ORDER: Readonly<Record<SignLanguage, readonly GroupId[]>> = {
  java: ["paren", "brace", "bracket", "compare", "logic", "not", "math", "plus", "quote", "semi"],
  sql: ["paren", "apos", "comma", "star", "compare", "semi"],
};
/** Which group is dropped last when the row has no room: the signs a beginner needs most come first. */
const PRIORITY: Readonly<Record<SignLanguage, readonly GroupId[]>> = {
  java: ["paren", "semi", "brace", "quote", "bracket", "compare", "math", "plus", "logic", "not"],
  sql: ["paren", "semi", "apos", "comma", "compare", "star"],
};

/** Operators as they stand in code: not the hyphen of a word, not a comment's slashes. */
const MINUS = /(^|\s)-(\s|\d|$)|\d-\d|-=|--/;
const TIMES = /(?<!\/)\*(?!\/)/;
const DIVIDE = /(?<![/*])\/(?![/*])/;

/** The groups a task shows, from the texts the player can see; `;` always for Java and SQL. */
function groupsIn(text: string, language: SignLanguage): Set<GroupId> {
  const found = new Set<GroupId>(["semi"]);
  if (/[()]/.test(text)) found.add("paren");
  if (/[<>=]/.test(text)) found.add("compare");
  if (language === "sql") {
    if (text.includes("'")) found.add("apos");
    if (text.includes(",")) found.add("comma");
    if (text.includes("*")) found.add("star");
    return found;
  }
  if (/[{}]/.test(text)) found.add("brace");
  if (/[[\]]/.test(text)) found.add("bracket");
  if (text.includes("||") || text.includes("&&")) found.add("logic");
  // `!` stands with `< > =` when a != or ! can be needed, and always with `|| &&`.
  if (text.includes("!") || found.has("logic")) {
    found.add("not");
    found.add("compare");
  }
  if (text.includes('"')) found.add("quote");
  if (MINUS.test(text) || TIMES.test(text) || DIVIDE.test(text) || text.includes("%")) found.add("math");
  else if (text.includes("+")) found.add("plus");
  return found;
}

/**
 * The keys of a task: `texts` are what the player sees (goal, hints, the code on the paper). `fill`: a Fill step gets the whole set of
 * its language, never one made from its answers. The order is fixed; `room` (the number of keys that fit, default 12) drops whole
 * groups, the last of the priority list first.
 */
export function signsFor(texts: readonly string[], language: SignLanguage, options: { readonly fill?: boolean; readonly room?: number } = {}): readonly SignKey[] {
  const wanted = options.fill === true ? new Set<GroupId>(ORDER[language]) : groupsIn(texts.join("\n"), language);
  if (options.fill === true) wanted.delete("plus");
  const room = options.room ?? 12;
  const kept = new Set<GroupId>();
  let used = 0;
  for (const id of PRIORITY[language]) {
    if (!wanted.has(id)) continue;
    const size = GROUPS[id].length;
    if (used + size > room) continue;
    kept.add(id);
    used += size;
  }
  // A Fill (and any task) never shows both `+` forms.
  if (kept.has("math")) kept.delete("plus");
  return ORDER[language].flatMap((id) => (kept.has(id) ? GROUPS[id] : []));
}
