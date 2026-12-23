/*
 * "Java words" (order java-words): every Java word, command and sign the "New code" cards teach, with 1 plain line, 1 short
 * example taken from the card's own program, its topic and its group. A word shows only once the player has finished the first
 * step of the topic that teaches it (knownWords); the later ones are only counted. Pure data and functions: the page loads this
 * file only when the player opens the words. The lines are proposals for the owner to read (docs: java-words-list.md); a line comes
 * from a card only when the card's part is exactly the word and short, else it is written here (at most 12 words, present tense).
 */
import archive from "./cards/archive-tower.json";
import clockwork from "./cards/clockwork-workshop.json";
import harbor from "./cards/harbor-warehouse.json";
import hedge from "./cards/hedge-maze.json";
import home from "./cards/home-farm.json";
import lighthouse from "./cards/signal-lighthouse.json";
import market from "./cards/market-town.json";
import observatory from "./cards/observatory.json";
import windmill from "./cards/windmill-works.json";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import type { Save } from "@/lib/save/types";
import { ISLAND_IDS } from "@/components/world/islands/registry";

export type WordGroup = "bossy" | "values" | "operators" | "text" | "decisions" | "loops" | "methods" | "lists" | "classes" | "databases" | "tables";

/** The groups in the order of the paper; a group never holds fewer than 3 or more than 14 words. */
export const WORD_GROUPS: ReadonlyArray<{ readonly id: WordGroup; readonly name: string }> = [
  { id: "bossy", name: "Bossy" },
  { id: "values", name: "Values" },
  { id: "operators", name: "Signs" },
  { id: "text", name: "Text" },
  { id: "decisions", name: "Decisions" },
  { id: "loops", name: "Loops" },
  { id: "methods", name: "Methods" },
  { id: "lists", name: "Lists" },
  { id: "classes", name: "Classes" },
  { id: "databases", name: "Databases" },
  { id: "tables", name: "Tables" },
];

export interface JavaWord {
  readonly word: string;
  readonly line: string;
  /** Whether the line is the lesson card's own or written for this list (a proposal for the owner to read). */
  readonly lineFrom: "card" | "written";
  /** One line of the card's own program that holds the word. */
  readonly example: string;
  /** The yellow parts of the example: [from, to) positions. */
  readonly marks: ReadonlyArray<readonly [number, number]>;
  readonly topic: string;
  readonly topicTitle: string;
  /** The island whose lessons teach the topic (the lesson opens there). */
  readonly island: string;
  readonly group: WordGroup;
  /** Plain English words that find it in the search ("repeat", "number"). */
  readonly plain: string;
}

interface Card {
  readonly island?: string;
  readonly topic?: string;
  readonly title: string;
  readonly code: ReadonlyArray<string>;
  readonly parts: ReadonlyArray<{ readonly part: string; readonly say: string }>;
}

/** The cards in curriculum order: the islands in order, each island's own order. */
const ISLAND_FILES: ReadonlyArray<readonly [string, unknown]> = [["home-farm", home], ["market-town", market], ["clockwork-workshop", clockwork], ["harbor-warehouse", harbor], ["archive-tower", archive], ["signal-lighthouse", lighthouse], ["windmill-works", windmill], ["hedge-maze", hedge], ["observatory", observatory]];
const ALL_CARDS: ReadonlyArray<Card> = ISLAND_FILES.flatMap(([island, file]) => (file as ReadonlyArray<Card>).filter((card) => card.topic !== undefined).map((card) => ({ ...card, island })));

/**
 * The cards in the order the GAME teaches them (not the syllabus numbers): the islands in order, on each island the concepts of its gate
 * challenges in the order the walk takes them (catalogRegistry.gateConceptsOf), then any other card of the island in its own order.
 */
function teachingOrder(): ReadonlyArray<Card> {
  const out: Card[] = [];
  for (const island of ISLAND_IDS) {
    const own = ALL_CARDS.filter((card) => card.island === island);
    const walk = catalogRegistry.gateConceptsOf.get(island) ?? [];
    const seen = new Set<string>();
    for (const code of walk) {
      const card = own.find((c) => c.topic === code);
      if (card !== undefined && !seen.has(code)) {
        out.push(card);
        seen.add(code);
      }
    }
    for (const card of own) if (!seen.has(card.topic ?? "")) out.push(card);
  }
  return out;
}
const CARDS: ReadonlyArray<Card> = teachingOrder();

/** word, how to find it in a program, group, line, plain-English search words, and (optionally) the topic that teaches it. */
type Spec = readonly [word: string, find: string, group: WordGroup, line: string, plain: string, topic?: string];

const W = (s: string): string => `(?<![A-Za-z0-9_.])${s}(?![A-Za-z0-9_])`;

const SPECS: ReadonlyArray<Spec> = [
  ["drone.plant", "drone\\.plant", "bossy", "Puts a crop into the soil on Bossy's tile.", "seed grow sow"],
  ["drone.harvest", "drone\\.harvest", "bossy", "Picks the ripe crop on Bossy's tile and hands it back.", "pick collect"],
  ["drone.scan", "drone\\.scan", "bossy", "Looks at Bossy's tile and tells what is there.", "look read sensor"],
  ["drone.moveEast", "drone\\.moveEast", "bossy", "Moves Bossy one tile east, to the right.", "walk go step right"],
  ["drone.watch", "drone\\.watch", "bossy", "Shows a name and a value on the island as it runs.", "print show debug"],
  ["drone.x", "drone\\.x\\(", "bossy", "Gives the number of the column Bossy stands in.", "position column"],
  ["Crop", "Crop\\.", "bossy", "The list of crop kinds, written Crop.WHEAT, Crop.CORN and so on.", "plant kind enum"],
  ["in.nextInt", "in\\.nextInt", "bossy", "Reads the next whole number the program is given.", "input read"],
  ["int", W("int"), "values", "A whole number, like 7 or -3.", "number integer whole", "B2.1.1"],
  ["double", W("double"), "values", "A number with a decimal point, like 2.5.", "decimal fraction float"],
  ["boolean", W("boolean"), "values", "A value that is either true or false.", "yes no logic"],
  ["char", W("char"), "values", "One single letter or sign, in single quotes.", "letter character"],
  ["long", W("long"), "values", "A whole number that may be much bigger than an int.", "big number"],
  ["String", W("String"), "values", "Text, written in double quotes.", "text words letters", "B2.1.1"],
  ["true", W("true"), "values", "The yes value of a boolean.", "yes"],
  ["false", W("false"), "values", "The no value of a boolean.", "no"],
  ["null", W("null"), "values", "Nothing: a name that does not point at any object yet.", "empty nothing none"],
  ["StringBuilder", W("StringBuilder"), "values", "Builds a text piece by piece without making many copies.", "text join build"],
  ["=", "[A-Za-z\\]]\\s=\\s", "operators", "Stores the value on the right into the name on the left.", "set assign store", "B2.1.1"],
  ["+", "[A-Za-z0-9\\)]\\s\\+\\s", "operators", "Adds two numbers, or joins two texts.", "add plus join"],
  ["-", "[A-Za-z0-9\\)]\\s-\\s[A-Za-z0-9(]", "operators", "Subtracts the right number from the left one.", "minus subtract"],
  ["*", "[A-Za-z0-9\\)]\\s\\*\\s", "operators", "Multiplies two numbers.", "times multiply"],
  ["/", "[A-Za-z0-9\\)]\\s/\\s", "operators", "Divides; with whole numbers the rest is dropped.", "divide"],
  ["%", "[A-Za-z0-9\\)]\\s%\\s", "operators", "Gives the remainder left after dividing.", "remainder modulo rest"],
  ["Math.abs", "Math\\.abs", "text", "Gives the number without its minus sign.", "absolute distance"],
  ["Integer.parseInt", "Integer\\.parseInt", "text", "Turns text like \"12\" into the number 12.", "convert text to number"],
  ["substring", "\\.substring", "text", "Cuts a piece out of a text, between two places.", "cut slice part"],
  ["replace", "\\.replace\\(", "text", "Gives the text with every old part swapped for a new part.", "swap change"],
  ["charAt", "\\.charAt", "text", "Gives the letter at a place in a text, counting from 0.", "letter at position"],
  ["length", "\\.length", "text", "How many letters or items something holds.", "size count"],
  ["equals", "\\.equals", "text", "Asks if two texts are exactly the same.", "same compare"],
  ["if", W("if"), "decisions", "Runs the lines inside only when the test is true.", "when condition test", "B2.3.2"],
  ["else", W("else"), "decisions", "Runs when the test of the if before it was false.", "otherwise", "B2.3.2"],
  ["<", "\\s<\\s", "decisions", "Asks if the left number is smaller than the right.", "less smaller below"],
  [">", "\\s>\\s", "decisions", "Asks if the left number is bigger than the right.", "greater bigger above more"],
  ["<=", "<=", "decisions", "Asks if the left number is smaller or equal.", "at most"],
  [">=", ">=", "decisions", "Asks if the left number is bigger or equal.", "at least"],
  ["==", "==", "decisions", "Asks if two values are equal. One = would store.", "equal same"],
  ["!=", "!=", "decisions", "Asks if two values are different.", "not equal different"],
  ["&&", "&&", "decisions", "Is true only when both sides are true.", "and both"],
  ["||", "\\|\\|", "decisions", "Is true when at least one side is true.", "or either"],
  ["!", "![A-Za-z(]", "decisions", "Turns true into false and false into true.", "not opposite"],
  ["try", W("try"), "decisions", "Runs lines that might fail, and lets catch deal with the failure.", "error attempt", "B2.1.3"],
  ["catch", W("catch"), "decisions", "Runs when the lines in try failed with this kind of error.", "error handle"],
  ["for", W("for"), "loops", "Repeats the lines inside a fixed number of times.", "repeat loop count times", "B2.3.3"],
  ["while", W("while"), "loops", "Repeats the lines inside as long as the test is true.", "repeat loop until"],
  ["++", "\\+\\+", "loops", "Adds 1 to the number in the name.", "increase count up"],
  ["return", W("return"), "methods", "Ends the method and hands a value back to the caller.", "give back result answer", "B2.3.4"],
  ["void", W("void"), "methods", "Says a method gives nothing back.", "no result"],
  ["public", W("public"), "methods", "Says other code may use this method or class.", "open visible"],
  ["[]", "\\[\\]", "lists", "Marks an array: a fixed row of values of one kind.", "array list row"],
  ["ArrayList", W("ArrayList"), "lists", "A list that grows when you add more items.", "list growing"],
  ["add", "\\.add\\(", "lists", "Puts one more item at the end of a list.", "append push"],
  ["HashSet", W("HashSet"), "lists", "A collection that keeps each value only once.", "unique set"],
  ["Node", W("Node"), "lists", "A small object with a value and a link onward.", "link chain"],
  ["next", "\\.next", "lists", "The link from a node to the node after it.", "following link"],
  ["prev", "\\.prev", "lists", "The link from a node to the node before it.", "previous back link"],
  ["left", "\\.left", "lists", "The link from a tree node to its left child.", "tree branch"],
  ["right", "\\.right", "lists", "The link from a tree node to its right child.", "tree branch"],
  ["class", W("class"), "classes", "Describes a kind of object: what it holds and can do.", "type blueprint object"],
  ["new", W("new"), "classes", "Makes a new object from a class.", "create make"],
  ["private", W("private"), "classes", "Says only the class itself may use this.", "hidden secret"],
  ["static", W("static"), "classes", "Says it belongs to the class, not to one object.", "shared"],
  ["this", W("this"), "classes", "Means the object whose code is running now.", "itself self"],
  ["extends", W("extends"), "classes", "Makes a class build on another class and keep what it has.", "inherit child"],
  ["super", W("super"), "classes", "Reaches the class this one extends.", "parent"],
  ["abstract", W("abstract"), "classes", "Marks a class that is only a base for others.", "base template"],
  ["SELECT", W("SELECT"), "databases", "Starts a question to the database: which columns to show.", "query ask show columns"],
  ["FROM", W("FROM"), "databases", "Says which table the rows come from.", "table source"],
  ["WHERE", W("WHERE"), "databases", "Keeps only the rows that fit a test.", "filter condition"],
  ["JOIN", W("JOIN"), "databases", "Puts rows of two tables side by side where they match.", "combine link tables"],
  ["ON", W("ON"), "databases", "Says which columns must match in a JOIN.", "match"],
  ["ORDER BY", "ORDER BY", "databases", "Sorts the rows by a column.", "sort order"],
  ["DESC", W("DESC"), "databases", "Sorts from the biggest to the smallest.", "descending backwards"],
  ["DISTINCT", W("DISTINCT"), "databases", "Shows each different value only once.", "unique no repeats"],
  ["COUNT", W("COUNT"), "databases", "Counts the rows.", "how many number"],
  ["AVG", W("AVG"), "databases", "Gives the average of a number column.", "mean"],
  ["GROUP BY", "GROUP BY", "databases", "Makes one answer row for each different value.", "sum per group"],
  ["BEGIN", W("BEGIN"), "databases", "Starts a transaction: changes that must succeed together.", "transaction start"],
  ["COMMIT", W("COMMIT"), "databases", "Keeps all the changes of the transaction.", "save changes"],
  ["CREATE TABLE", "CREATE TABLE", "tables", "Makes a new table with the columns you name.", "new table"],
  ["DROP TABLE", "DROP TABLE", "tables", "Throws a table away with all its rows.", "delete table remove"],
  ["INSERT INTO", "INSERT INTO", "tables", "Adds a new row to a table.", "add row"],
  ["VALUES", W("VALUES"), "tables", "Gives the values of the new row.", "row data"],
  ["UPDATE", W("UPDATE"), "tables", "Changes values in rows that already exist.", "change edit"],
  ["SET", W("SET"), "tables", "Says which column gets which new value.", "assign column"],
  ["DELETE", W("DELETE"), "tables", "Removes rows from a table.", "remove erase"],
  ["PRIMARY KEY", "PRIMARY KEY", "tables", "The column whose value is different in every row.", "id unique"],
  ["REFERENCES", W("REFERENCES"), "tables", "Points a column at the key of another table.", "foreign key link"],
  ["VIEW", W("VIEW"), "tables", "A saved question that looks like a table.", "saved query"],
  ["INTEGER", W("INTEGER"), "tables", "A column type for whole numbers.", "number"],
  ["REAL", W("REAL"), "tables", "A column type for numbers with decimals.", "decimal"],
  ["TEXT", W("TEXT"), "tables", "A column type for text.", "words"],
  ["DATE", W("DATE"), "tables", "A column type for a day.", "day time"],
];

function build(spec: Spec): JavaWord {
  const [word, find, group, writtenLine, plain, topicOverride] = spec;
  const pattern = new RegExp(find);
  const ordered = topicOverride === undefined ? CARDS : [...CARDS.filter((card) => card.topic === topicOverride), ...CARDS];
  for (const card of ordered) {
    for (const code of card.code) {
      const hit = pattern.exec(code);
      if (hit === null) continue;
      const text = code.trim();
      const shift = code.length - code.trimStart().length;
      const part = card.parts.find((p) => p.part === word);
      const cardLine = part !== undefined && part.say.split(/\s+/).length <= 12 ? part.say : null;
      return {
        word,
        line: cardLine ?? writtenLine,
        lineFrom: cardLine === null ? "written" : "card",
        example: text,
        marks: [[hit.index - shift + (hit[0].length - hit[0].trimStart().length), hit.index - shift + hit[0].length - (hit[0].length - hit[0].trimEnd().length)]],
        topic: card.topic ?? "",
        topicTitle: card.title,
        island: card.island ?? "home-farm",
        group,
        plain,
      };
    }
  }
  throw new Error(`java word "${word}" is in no card`);
}

let cache: ReadonlyArray<JavaWord> | null = null;

/** Every word, group by group in the paper's order, each group in the order its topics are taught. */
export function allWords(): ReadonlyArray<JavaWord> {
  if (cache === null) {
    const order = new Map(CARDS.map((card, index) => [card.topic ?? "", index]));
    const made = SPECS.map(build);
    cache = WORD_GROUPS.flatMap((g) => made.filter((w) => w.group === g.id).sort((a, b) => (order.get(a.topic) ?? 0) - (order.get(b.topic) ?? 0)));
  }
  return cache;
}

/** The topics the player has begun: a finished step of it, or a credited pass over a challenge that covers it. */
export function startedTopics(save: Save): ReadonlySet<string> {
  const topics = new Set<string>();
  for (const [id, record] of Object.entries(save.steps.records)) if (record.done || record.skipped !== null) topics.add(id.split("/")[0] ?? id);
  for (const [concept, progress] of Object.entries(save.progress.concepts)) if (progress.credits > 0 || progress.mastered) topics.add(concept);
  return topics;
}

/** The words the player knows, and how many more wait (never shown, only counted). */
export function wordsFor(save: Save): { readonly known: ReadonlyArray<JavaWord>; readonly waiting: number } {
  const started = startedTopics(save);
  const all = allWords();
  const known = all.filter((w) => started.has(w.topic));
  return { known, waiting: all.length - known.length };
}

/** The words that match what was typed: the word, its line, its plain-English words, its example or its topic. */
export function searchWords(words: ReadonlyArray<JavaWord>, query: string): ReadonlyArray<JavaWord> {
  const q = query.trim().toLowerCase();
  if (q === "") return words;
  const score = (w: JavaWord): number => {
    if (w.word.toLowerCase() === q) return 0;
    if (w.word.toLowerCase().startsWith(q)) return 1;
    if (w.plain.toLowerCase().split(/\s+/).includes(q)) return 2;
    if (`${w.line} ${w.plain} ${w.topicTitle}`.toLowerCase().includes(q) || w.example.toLowerCase().includes(q)) return 3;
    return 9;
  };
  return words.map((w) => [w, score(w)] as const).filter(([, s]) => s < 9).sort((a, b) => a[1] - b[1]).map(([w]) => w);
}
