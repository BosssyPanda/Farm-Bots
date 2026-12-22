/**
 * The 12 "Bossy explains" cards of Home Farm (design.md change 3). The words are the founder's, exactly as approved
 * (sprint-2026-12-22/picks/words-for-approval.json): the title, and for each of the 4 parts the part's name and its sentence.
 * Everything else here is layout: the code as Java is normally written (several lines), and where each part sits in it.
 * A part is 1 or more marks (a mark is a stretch of 1 code line, columns from..to, to exclusive) or, for "Both lines", a bracket over lines.
 * Marks are found by their text, so a typo in the code or in a mark throws when the module loads. The file is generated from
 * the approved words by a one-off script; edit by hand with care: a sentence changes only with the founder's yes.
 */
export interface CardMark {
  readonly line: number;
  readonly from: number;
  readonly to: number;
}

export interface CardPart {
  /** The part as the founder named it (it is not always literal code: "Both lines", "if, else if, else", "{ }"). */
  readonly part: string;
  readonly say: string;
  /** Where the part is in the code; empty for a bracket. */
  readonly marks: readonly CardMark[];
  /** "Both lines": a bracket beside these code lines (first and last, 0-based). */
  readonly bracket: readonly [first: number, last: number] | null;
}

export interface ExplainCard {
  /** The concept code the card opens on, such as "B2.3.3". */
  readonly topic: string;
  readonly title: string;
  /** The code, one entry per line, indent as spaces. */
  readonly code: readonly string[];
  /** Always 4: one colour each. */
  readonly parts: readonly CardPart[];
}

function mark(code: readonly string[], line: number, text: string, nth = 0): CardMark {
  const row = code[line];
  if (row === undefined) throw new RangeError(`the card has no line ${line}`);
  let at = -1;
  for (let i = 0; i <= nth; i += 1) {
    at = row.indexOf(text, at + 1);
    if (at < 0) throw new RangeError(`line ${line} "${row}" has no ${nth + 1}. "${text}"`);
  }
  return { line, from: at, to: at + text.length };
}

function card(topic: string, title: string, code: readonly string[], parts: readonly (readonly [part: string, say: string, marks: readonly (readonly [number, string] | readonly [number, string, number])[], bracket?: readonly [number, number]])[]): ExplainCard {
  return {
    topic,
    title,
    code,
    parts: parts.map(([part, say, marks, bracket]) => ({ part, say, marks: marks.map(([line, text, nth]) => mark(code, line, text, nth)), bracket: bracket ?? null })),
  };
}

export const EXPLAIN_CARDS: readonly ExplainCard[] = [
  card("B1.1.1", "Tests at the edge", [
    "if (moisture < 30) {",
    "    drone.plant(Crop.WHEAT);",
    "}",
  ], [
    ["<", "Asks if the left number is smaller. Equal does not count. The sign > asks if it is bigger.", [[0, "<"]]],
    ["30", "The edge of the rule. A tester tries 29, 30 and 31.", [[0, "30"]]],
    ["moisture < 30", "Bugs hide at the edge: a wrong sign, or a number that is 1 off.", [[0, "moisture < 30"]]],
    ["drone.plant(Crop.WHEAT);", "The spec says in words what must happen. A test checks that the code does it.", [[1, "drone.plant(Crop.WHEAT);"]]],
  ]),
  card("B1.1.2", "Splitting a big job", [
    "public int pickTime(int rows) {",
    "    return rows * 4;",
    "}",
  ], [
    ["pickTime", "A small method with 1 job. Splitting a big job like this is decomposition.", [[0, "pickTime"]]],
    ["int rows", "What goes in. The call pickTime(3) puts 3 in rows.", [[0, "int rows"]]],
    ["return rows * 4;", "Sends the answer back: pickTime(3) gives 12.", [[1, "return rows * 4;"]]],
    ["rows", "The only fact this part needs. Leaving out the rest is abstraction.", [[1, "rows"]]],
  ]),
  card("B1.1.3", "Following a pattern", [
    "total = total + inRow;",
    "inRow = inRow + 2;",
  ], [
    ["total = total + inRow;", "Adds the seeds of the current row to total.", [[0, "total = total + inRow;"]]],
    ["inRow = inRow + 2;", "Makes the next row hold 2 more seeds. That rule is the pattern.", [[1, "inRow = inRow + 2;"]]],
    ["inRow", "Holds how many seeds the current row has. It changes in every round.", [[1, "inRow", 0]]],
    ["total", "To trace the loop, write total and inRow down once for each row.", [[0, "total", 0]]],
  ]),
  card("B1.1.4", "Flowchart to code", [
    "int moisture = drone.scan().moisture();",
    "if (moisture < 50) {",
    "    drone.plant(Crop.WHEAT);",
    "} else {",
    "    drone.plant(Crop.CORN);",
    "}",
  ], [
    ["drone.scan().moisture()", "An Input box: data comes in. Here, the moisture of the tile.", [[0, "drone.scan().moisture()"]]],
    ["if (moisture < 50)", "A Decision diamond: a yes or no question with 2 ways out.", [[1, "if (moisture < 50)"]]],
    ["drone.plant(Crop.WHEAT);", "A Process box: 1 action. Each way out of a Decision leads to one.", [[2, "drone.plant(Crop.WHEAT);"]]],
    ["else", "The way out for the answer no. An arrow back up makes the steps repeat.", [[3, "else"]]],
  ]),
  card("B2.1.1", "Variables keep values", [
    "Crop saved = drone.harvest();",
    "drone.plant(saved);",
  ], [
    ["Crop", "The type: what kind of thing the variable holds.", [[0, "Crop"]]],
    ["saved", "The name. Pick a name that says what the variable holds.", [[0, "saved"]]],
    ["= drone.harvest()", "Picks up the crop on Bossy's tile and keeps it in saved.", [[0, "= drone.harvest()"]]],
    ["drone.plant(saved);", "Plants the kept crop on the tile Bossy is on now.", [[1, "drone.plant(saved);"]]],
  ]),
  card("B2.1.2", "Letters have numbers", [
    "String name = \"CORN\";",
    "String part = name.substring(1, 3);",
  ], [
    ["\"CORN\"", "A String holds text. Its letters are numbered from 0: C is 0.", [[0, "\"CORN\""]]],
    ["substring", "Takes a part out of name. Here the part is \"OR\".", [[1, "substring"]]],
    ["1", "Where the part starts: letter number 1 is O.", [[1, "1"]]],
    ["3", "Where the part stops. Letter 3 itself is left out.", [[1, "3"]]],
  ]),
  card("B2.1.3", "Try and catch", [
    "int number;",
    "try {",
    "    number = Integer.parseInt(text);",
    "} catch (NumberFormatException e) {",
    "    number = 0;",
    "}",
  ], [
    ["try", "Holds the lines that might fail. Java tries them first.", [[1, "try"]]],
    ["Integer.parseInt(text)", "Turns text into a whole number. It fails on text like 4x.", [[2, "Integer.parseInt(text)"]]],
    ["catch (NumberFormatException e)", "Runs only when turning the text into a number fails. If nothing fails, it is skipped.", [[3, "catch (NumberFormatException e)"]]],
    ["number = 0;", "Gives number the value 0 instead. Then the code carries on.", [[4, "number = 0;"]]],
  ]),
  card("B2.1.4", "Finding a bug", [
    "for (int i = 1; i < 4; i++) {",
    "    drone.watch(\"i\", i);",
    "}",
  ], [
    ["drone.watch(\"i\", i);", "Shows the value of i while the code runs, so you can see a bug.", [[1, "drone.watch(\"i\", i);"]]],
    ["i < 4", "Stops the loop once i reaches 4. In the last round i is 3.", [[0, "i < 4"]]],
    ["int i = 1", "A start or stop that is 1 wrong is called an off-by-one bug.", [[0, "int i = 1"]]],
    ["for", "To trace a loop, write each variable down after every round.", [[0, "for"]]],
  ]),
  card("B2.3.1", "Lines run in order", [
    "drone.moveEast();",
    "drone.plant(Crop.WHEAT);",
  ], [
    ["drone.moveEast();", "Moves Bossy 1 tile east, to the right. Every moveEast line is 1 more tile.", [[0, "drone.moveEast();"]]],
    ["drone.plant(Crop.WHEAT);", "Plants on the tile Bossy is standing on at that moment.", [[1, "drone.plant(Crop.WHEAT);"]]],
    ["Crop.WHEAT", "Picks the crop. Crop names are written in capitals.", [[1, "Crop.WHEAT"]]],
    ["Both lines", "The top line runs first. Then the next line down runs.", [], [0, 1]],
  ]),
  card("B2.3.2", "If and else", [
    "if (moisture < 30) {",
    "    drone.plant(Crop.WHEAT);",
    "} else if (moisture < 70) {",
    "    drone.plant(Crop.CORN);",
    "} else {",
    "    drone.plant(Crop.PUMPKIN);",
    "}",
  ], [
    ["if (moisture < 30)", "Asks if moisture is below 30. If that is true, the lines in the { } after it run.", [[0, "if (moisture < 30)"]]],
    ["else if (moisture < 70)", "Asks the next question, only when every test above was false.", [[2, "else if (moisture < 70)"]]],
    ["else", "Has no test. It runs when every test above was false.", [[4, "else"]]],
    ["if, else if, else", "Only 1 block runs: the first true test wins, the rest are skipped.", [[0, "if"], [2, "else if"], [4, "else"]]],
  ]),
  card("B2.3.3", "The for loop", [
    "for (int i = 0; i < 3; i++) {",
    "    drone.plant(Crop.WHEAT);",
    "}",
  ], [
    ["int i = 0", "Starts a counter called i at 0.", [[0, "int i = 0"]]],
    ["i < 3", "Before each round, Java asks: is i still below 3?", [[0, "i < 3"]]],
    ["i++", "Adds 1 to i after each round.", [[0, "i++"]]],
    ["{ }", "The lines in here run 3 times: i is 0, 1, then 2.", [[0, "{"], [2, "}"]]],
  ]),
  card("B2.3.4", "Methods and return", [
    "public int half(int number) {",
    "    return number / 2;",
    "}",
  ], [
    ["int", "Says the method hands back a whole number.", [[0, "int", 0]]],
    ["int number", "Holds what is passed in. The call half(6) puts 6 in number.", [[0, "int number"]]],
    ["return number / 2;", "Sends the answer back: half(6) gives 3.", [[1, "return number / 2;"]]],
    ["/", "Divides. Java does * and / before adding or subtracting, as in maths.", [[1, "/"]]],
  ]),
];

const HANDED_ON = new Set<string>();

/** The player went from this topic's card to the whole lesson ("All steps"): the lesson's first step does not open the card again. In memory only, nothing saved. */
export function handCardOn(topic: string): void {
  HANDED_ON.add(topic);
}

/** True once `handCardOn` ran for the topic, until `resetHandedOn`. */
export function cardHandedOn(topic: string): boolean {
  return HANDED_ON.has(topic);
}

export function resetHandedOn(): void {
  HANDED_ON.clear();
}

/** The card of a concept, or null when the topic has none yet (every island but Home Farm). */
export function explainCardFor(concept: string): ExplainCard | null {
  return EXPLAIN_CARDS.find((candidate) => candidate.topic === concept) ?? null;
}
