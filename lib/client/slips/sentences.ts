/**
 * What the paper says about the natural slips of a beginner (24 December 2026, from 9 testers who typed them into every task).
 * PENDING THE OWNER'S YES: every sentence of the slip rules stands here, so a changed word is a one-line edit. {n} is the line.
 * A sentence shows only when the code proves it (refused.ts, unknown.ts, legal.ts); every other mistake keeps the older words.
 */
export const SLIP_LINES = {
  sentence: "Line {n} is a sentence, not code. Code has names, signs and a ; at the end",
  extraWord: "Line {n} starts with the word {name}, which Java does not know. Leave it out",
  notHere: "Line {n} uses {name}, but the code has no {name}. Check the spelling, or use a name from the code",
  // Words that belong behind another word.
  alone: "Line {n} uses {name} alone. It needs {owner}. in front: type {right}",
  behind: "Line {n} asks {owner} for {name}, but {name} belongs behind {other}: type {right}",
  aloneText: "Line {n} uses {name} alone. It needs a text in front, such as word.{name}( )",
  aloneField: "Line {n} uses {name} alone. It belongs to a {type}: type {right}",
  aloneOther: "Line {n} uses {name} alone. It belongs to a {type}, so it needs a {type} and a dot in front",
  aloneList: "Line {n} uses ( ) on {name}. For a place in a list, type {right}",
  isIt: "Line {n} uses {name}, which Java does not know. Is it {right}?",
  // Crops.
  cropDot: "Line {n} has Crop without the dot behind it: type {right}",
  cropWhich: "Line {n} does not say which crop. Put a dot and a name behind Crop, such as Crop.WHEAT",
  cropCall: "Line {n} puts ( ) behind a crop. A crop has none: type {right}",
  // ( ) and names.
  space: "Line {n} has a space inside a name. A name is 1 word: type {right}",
  around: "Line {n} is missing the ( ) around {value}: type {right}",
  needs: "Line {n} uses {name} without ( ). What it needs goes between them, such as {right}",
  brackets: "Line {n} uses {name} without ( ). A call has ( ) behind its name: {name}( )",
  empty: "Line {n} puts something between the ( ) of {name}. They stay empty: type {right}",
  tooMany: "Line {n} has a ) too many. Every ( needs one )",
  tooFew: "Line {n} is missing a )",
  headBrackets: "Line {n} needs ( ) behind {name}. A method has them, also when nothing goes in",
  headComma: "Line {n} needs a comma between {a} and {b}",
  braceExtra: "Line {n} has a } with no { before it",
  braceAbove: "Line {n} comes after a } too many. Every } needs its own {",
  braceOpen: "Line {n} has no { at its end. The { opens the block",
  callType: "Line {n} has a type inside the ( ) of a call. Write only the names: type {right}",
  comma: "Line {n} needs a comma between 2 groups: type }, {",
  // Texts, numbers and kinds of values.
  quotes: "Line {n} needs a crop, not a text: type {right} without quotes",
  text: 'Line {n} uses {name}, which Java does not know. A text needs quotes: "{name}"',
  numberWord: "Line {n} uses the word {name}. Write the number with digits: {right}",
  letter: "Line {n} compares a letter with a text. A letter stands in ' ': type {right}",
  truth: "Line {n} compares a number with true or false. Compare it with a number, such as == 0",
  cast: "Line {n} writes (double) the wrong way. It stands in front of the name: type {right}",
  nullNumber: "Line {n} compares a number with null. A number is never null",
  noDot: "Line {n} puts a dot behind a number. A number has no calls: compare with ==, < or >",
  boxed: "Line {n} puts {typed} between < >. There it is written {right}",
  has: "Line {n}: {owner} is {type}, and that has no {name}. Type {right}",
  hasNot: "Line {n}: {owner} is {type}, and that has no {name}",
  hasOnly: "Line {n}: {owner} is an array, and that has no {name}. An array has only .length and [ ]",
  place: "Line {n} uses ( ) on {name}. A place in an array needs [ ]: type {right}",
  noPlace: "Line {n} uses [ ] on {name}, but {name} is {type}. Type {right}",
  noPlaceAtAll: "Line {n} uses [ ] on {name}, but {name} is {type}, not an array",
  numberQuotes: "Line {n} has a number in quotes. Type {right} without them",
  singleText: "Line {n} puts text in ' '. Text needs \" \"",
  noDotLetter: "Line {n} puts a dot behind a letter. Compare letters with ==, such as == 'R'",
  notPlace: "Line {n} uses ( ) on {name}, but {name} is a number. For times, type *",
  indexComma: "Line {n} has a comma inside [ ]. Each number needs its own [ ]: type {right}",
  touch: "Line {n} has a number right before a name. For times, type {right}",
  digitName: "Line {n} makes a name that starts with a digit. A name starts with a letter",
  quoteChar: `Line {n} has a ' inside ' '. Put it into a text: "'"`,
  // Signs.
  store: "Line {n} has =, which stores a value. To compare, type ==",
  sign: "Line {n} has {typed}. Java writes {right}",
  power: "Line {n} has **, which Java does not know. Multiply with *, once for each time",
  chain: "Line {n} compares twice in a row. Write 2 tests with && between them",
  oneTest: "Line {n} closes the ( ) too early. The whole test stands in one ( ), with {sign} inside",
  splitSign: "Line {n} has a space inside {right}. Type it as 1 sign",
  word: "Line {n} uses the word {word}. Java writes {right}",
  gates: "Line {n} uses the word {word}. Java writes AND as &&, OR as || and NOT as !",
  storeNew: "Line {n} compares with ==. To store a value, type = instead",
  notNumber: "Line {n} has ! in front of a number. Put the whole test in ( ): !( )",
  textMinus: "Line {n} takes a number from a text. Put ( ) around the numbers: ({right})",
  // else, for, while, try.
  elseTest: "Line {n} gives else a test. Type else if, or leave the ( ) away",
  elseIf: "Line {n} has {name}. Java writes it as 2 words: else if",
  then: "Line {n} uses the word then. Java has none: the { comes right behind the ( )",
  forTest: "Line {n}: a for has 3 parts with ; between them. To repeat while a test is true, type while",
  tryOpen: "Line {n} starts with catch, but its try has no } yet. Close the try with } first",
  fileText: "Line {n} reads the text itself, not the file. Type new Scanner(new File({right}))",
  // Variables.
  first: "Line {n} changes {name}, but {name} is not made yet. Make it above first, such as int {name} = 0;",
  noName: "Line {n} has the type {type} but no name behind it, such as {type} {example}",
  again: "Line {n} makes {name} again. To change {name}, leave out the type",
  near: "Line {n} gives {name} a value, but there is no {name}. Is it {right}?",
  twice: "Line {n} has the type {type} twice. Type it once",
  ended: "Line {n} uses {name}, but {name} was made inside the { } above and ended there. Make it before them",
  later: "Line {n} uses {name}, but {name} is only made on line {made}. Make it first",
  // Methods, classes, objects.
  make: "Line {n} uses {name} without new. To make one, type new {right}",
  makeArray: "Line {n} makes an array without new: type {right}",
  fileClass: "Line {n} names the class {name}, but the file is {file}. Both need the same name: type {right}",
  makeBrackets: "Line {n} needs ( ) behind new {name}: type new {name}( )",
  makeValues: "Line {n} makes a {name} with the wrong values in the ( ). {name} needs: {need}",
  constructorType: "Line {n} has {type} in front of {name}. A constructor has no type in front",
  giveBack: "Line {n} works out a value and drops it. To give it back, type return in front",
  methodName: "Line {n} gives {name} a value, but {name} is the method. To give the answer back, type return",
  noMethod: "Line {n} calls {name}, but there is no method {name}. Check the spelling, or write it",
  afterReturn: "Line {n} can never run: the return on line {made} ends the method first",
  ownClass: "Line {n} has {owner}. in front of {name}. Inside the class, leave it out: type {right}",
  noReturn: "Line {n} gives a value back, but nothing waits for one here. Take the value away",
  someReturn: "The method that ends on line {n} can end without a return, such as when an if is false. Every way needs one",
  valueType: "Line {n} needs a type in front of each name in the ( ), such as int {name}",
  capitals: "Line {n} uses {name}. Java is exact about capital letters: type {right}",
  resultType: "Line {n} needs a type in front of {name}: what it gives back, such as int, or void for nothing",
  outside: "Line {n} stands outside the class. Put it between the { } of the class",
  outsideBrace: "Line {n} stands outside the class: a } above it is too many",
  access: "Line {n} has the word default. The words for who may use it are public, protected and private",
  override: "Line {n} changes nothing: the superclass has no such method. Match its name and ( ), or take @Override away",
  isStatic: "Line {n} is inside a static method, but {name} is not static. Type static in front of its type",
  notStatic: "Line {n} calls {name} on the class, but {name} is not static. Type static in front of its type",
  import: "Line {n} uses {name}. Java finds it only with this line at the top: import {right};",
  // Lines that are legal Java and still surely wrong.
  semicolon: "Line {n} has a ; right after the ( ). The {word} ends there. Take the ; away",
  self: "Line {n} stores {name} in itself. Type this.{name} = {name}; to fill the object's own {name}",
  hides: "Line {n} makes a new {name}. To set the object's own {name}, leave out the type",
  compareText: "Line {n} compares a text with {sign}. Type {right}",
} as const;

export type SlipName = keyof typeof SLIP_LINES;

/** A sentence about a line: `file` and `line` say where the paper marks it. */
export interface Slip {
  readonly text: string;
  readonly file: string;
  readonly line: number;
}

/** The sentence with its values. "{ }" and "}, {" in a sentence stay as they are: only {word} is a value. */
export function say(name: SlipName, values: Readonly<Record<string, string | number>>): string {
  return SLIP_LINES[name].replace(/\{(\w+)\}/g, (_all, key: string) => String(values[key] ?? ""));
}
