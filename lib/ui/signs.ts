/**
 * The row of code signs under the code (owner pick "Row under the code", 2026-12-23: small keys, "only the signs this task needs"). Pure.
 *
 * What a task needs comes from its finished code (what Show me would write) against the code it hands over: the signs that are still to be
 * typed. They come in groups, so 1 needed sign shows its whole group and the row never points at the answer: `( )`, `{ }`, `[ ]`,
 * `< > =` (with `!` where == or != is typed), `|| && !`, `+ - * / %`, and single ones: `=` for giving a value, `+`, `"`, `'`, `\`, `:`, `_`, `;`.
 * A Fix step also shows the groups of the code that stands there, so the row does not say where the mistake is. A task that asks for no
 * sign (a word in a blank, another number) has no row.
 */

export type SignLanguage = "java" | "sql";

/** One key: the text it types and an id for its spoken name and the small word beside it. */
export interface SignKey {
  readonly text: string;
  readonly id: string;
}

export interface SignTask {
  /** The code the task hands over ("" when it hands over none). */
  readonly start: string;
  /** The finished code; null while the page does not know it: then only the hints speak. */
  readonly finished: string | null;
  /** The hints: the signs of the last one count too when it shows code, because many players write the task that way. */
  readonly hints?: readonly string[];
  /** A Fill step: the accepted forms of its blanks, all that is typed there. */
  readonly blanks?: readonly string[];
  /** A Fix step: the signs that stand in the code are shown as well. */
  readonly fix?: boolean;
}

type GroupId = "paren" | "brace" | "bracket" | "compare" | "assign" | "logic" | "not" | "math" | "plus" | "quote" | "apos" | "back" | "colon" | "under" | "comma" | "star" | "semi";

const key = (text: string, id: string): SignKey => ({ text, id });
const GROUPS: Readonly<Record<GroupId, readonly SignKey[]>> = {
  paren: [key("(", "paren-open"), key(")", "paren-close")],
  brace: [key("{", "brace-open"), key("}", "brace-close")],
  bracket: [key("[", "bracket-open"), key("]", "bracket-close")],
  compare: [key("<", "less"), key(">", "greater"), key("=", "equals")],
  assign: [key("=", "equals")],
  logic: [key("||", "or"), key("&&", "and")],
  not: [key("!", "not")],
  math: [key("+", "plus"), key("-", "minus"), key("*", "times"), key("/", "divide"), key("%", "remainder")],
  plus: [key("+", "plus")],
  quote: [key('"', "quote")],
  apos: [key("'", "apostrophe")],
  back: [key("\\", "backslash")],
  colon: [key(":", "colon")],
  under: [key("_", "underscore")],
  comma: [key(",", "comma")],
  star: [key("*", "star")],
  semi: [key(";", "semicolon")],
};

/** The order the keys stand in, left to right, and which groups the language has. */
const ORDER: Readonly<Record<SignLanguage, readonly GroupId[]>> = {
  java: ["paren", "brace", "bracket", "compare", "assign", "logic", "not", "math", "plus", "quote", "apos", "back", "colon", "semi"],
  sql: ["paren", "apos", "comma", "star", "under", "compare", "semi"],
};

/** How often each group's signs stand in a text, comments left out. The 2-letter signs are taken out first, so <= is no plain =. */
function countsOf(text: string, language: SignLanguage): Map<GroupId, number> {
  const counts = new Map<GroupId, number>();
  const add = (id: GroupId, times: number): void => {
    if (times > 0) counts.set(id, (counts.get(id) ?? 0) + times);
  };
  let rest = language === "sql" ? text.replace(/--[^\n]*/g, "") : text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
  const take = (id: GroupId, sign: RegExp): void => {
    add(id, rest.match(sign)?.length ?? 0);
    rest = rest.replace(sign, " ");
  };
  take("paren", /[()]/g);
  take("semi", /;/g);
  if (language === "sql") {
    take("apos", /'/g);
    take("comma", /,/g);
    take("star", /\*/g);
    take("under", /_/g);
    take("compare", /<=|>=|<>|[<>=]/g);
    return counts;
  }
  take("back", /\\/g);
  take("quote", /"/g);
  take("apos", /'/g);
  take("brace", /[{}]/g);
  take("bracket", /[[\]]/g);
  take("logic", /\|\||&&/g);
  const equal = rest.match(/==|!=/g)?.length ?? 0;
  take("compare", /==|!=|<=|>=|[<>]/g);
  add("not", equal);
  take("not", /!/g);
  take("plus", /\+\+|\+=/g);
  take("math", /--|[-*/%]=|[-*/%]/g);
  take("plus", /\+/g);
  take("assign", /=/g);
  take("colon", /:/g);
  return counts;
}

/** A line of code in a hint. */
const CODE_LINE = /[;{}]\s*$/m;

/** The groups a task still asks for. */
function needed(task: SignTask, language: SignLanguage): Set<GroupId> {
  const wanted = new Set<GroupId>();
  if (task.blanks !== undefined) {
    for (const id of countsOf(task.blanks.join("\n"), language).keys()) wanted.add(id);
  } else if (task.finished === null) {
    for (const id of countsOf((task.hints ?? []).join("\n"), language).keys()) wanted.add(id);
  } else {
    const start = countsOf(task.start, language);
    for (const [id, times] of countsOf(task.finished, language)) if (times > (start.get(id) ?? 0)) wanted.add(id);
    const last = task.hints?.at(-1);
    if (last !== undefined && CODE_LINE.test(last)) for (const id of countsOf(last, language).keys()) wanted.add(id);
  }
  if (wanted.size === 0) return wanted;
  if (task.fix === true) for (const id of countsOf(task.start, language).keys()) wanted.add(id);
  // || and && are asked with !, and a Java line that has any sign ends with ;
  if (wanted.has("logic")) wanted.add("not");
  if (language === "java" && task.blanks === undefined) wanted.add("semi");
  // No key twice: < > = has the =, + - * / % has the +.
  if (wanted.has("compare")) wanted.delete("assign");
  if (wanted.has("math")) wanted.delete("plus");
  return wanted;
}

/** The keys of a task, in the row's fixed order; none when the task asks for no sign, or only for the ; of a line. */
export function signsFor(task: SignTask, language: SignLanguage): readonly SignKey[] {
  const wanted = needed(task, language);
  if (wanted.size === 0 || (wanted.size === 1 && wanted.has("semi"))) return [];
  return ORDER[language].flatMap((id) => (wanted.has(id) ? GROUPS[id] : []));
}
