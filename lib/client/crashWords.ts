/**
 * A crash in plain words (24 December 2026, PENDING THE OWNER'S YES where marked): for the run note, the printout and the step
 * debugger's stop line. Pure.
 */

/** A sentence with its values put in: only {word} is a value. */
export function filled(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (_all, key: string) => String(values[key] ?? ""));
}

const CRASH_REASONS: Readonly<Record<string, string>> = {
  ArrayIndexOutOfBoundsException: "an index is outside the list",
  IndexOutOfBoundsException: "an index is outside the list",
  StringIndexOutOfBoundsException: "an index is outside the list",
  NullPointerException: "something is null",
  ArithmeticException: "division by zero",
  StackOverflowError: "too many calls inside calls",
  NumberFormatException: "the text is not a number",
  ClassCastException: "a value has the wrong type",
  ConcurrentModificationException: "a list changed while it was being looped over",
  // PENDING THE OWNER'S YES (24 December 2026), with CRASH_LINES below.
  EmptyStackException: "the stack is empty, so nothing can come off it",
  NoSuchElementException: "nothing is left to take out",
  NegativeArraySizeException: "an array cannot have fewer than 0 places",
  UnsupportedOperationException: "this list cannot be changed",
};

/** A crash with the number, text or name that Java's own message holds: {i} the index asked for, {last} the last one there is. */
export const CRASH_LINES = {
  indexTooBig: "it asks for index {i}, but the last index is {last}",
  indexBelowZero: "it asks for index {i}, but the first index is 0",
  indexInEmpty: "it asks for index {i}, but the list is empty",
  letterTooBig: "it asks for letter {i}, but the text ends before that. The first letter is 0",
  letterBelowZero: "it asks for letter {i}, but the first letter is 0",
  partTooLong: "it takes a part up to {i}, but the text has {n} letters",
  isNull: "{name} is null, so it holds nothing yet",
  notANumber: 'the text "{text}" is not a number',
} as const;

function indexWords(i: number, length: number): string {
  if (i < 0) return filled(CRASH_LINES.indexBelowZero, { i });
  return length === 0 ? filled(CRASH_LINES.indexInEmpty, { i }) : filled(CRASH_LINES.indexTooBig, { i, last: length - 1 });
}

/**
 * The plain words of a crash, from the exception's type and Java's own message (the forms of JDK 17). The farm's own errors
 * (IllegalStateException: "Tile (1, 0) already has CORN: harvest it first.") are plain sentences already: they stay as they are.
 */
export function crashWords(type: string, message: string): string {
  const index = /^Index (-?\d+) out of bounds for length (\d+)$/.exec(message);
  if (index !== null) return indexWords(Number(index[1]), Number(index[2]));
  switch (type) {
    case "StringIndexOutOfBoundsException": {
      const part = /^begin -?\d+, end (-?\d+), length (\d+)$/.exec(message);
      if (part !== null && Number(part[1]) > Number(part[2])) return filled(CRASH_LINES.partTooLong, { i: part[1], n: part[2] });
      const letter = /^(?:String index out of range: |index )(-?\d+)/.exec(message);
      if (letter === null) return crashReason(type);
      return filled(Number(letter[1]) < 0 ? CRASH_LINES.letterBelowZero : CRASH_LINES.letterTooBig, { i: letter[1] });
    }
    case "NullPointerException": {
      const name = /because "([^"<]+)" is null$/.exec(message);
      return name === null ? crashReason(type) : filled(CRASH_LINES.isNull, { name: name[1].replace(/^this\./, "") });
    }
    case "NumberFormatException": {
      const text = /^For input string: "([^"]{0,40})"/.exec(message);
      return text === null ? crashReason(type) : filled(CRASH_LINES.notANumber, { text: text[1] });
    }
    default: {
      const plain = crashReason(type);
      if (plain !== type || message.trim() === "") return plain;
      return type === "IllegalStateException" || type === "IllegalArgumentException" ? message.trim() : `${type}: ${message.trim()}`;
    }
  }
}

/** Whether the words of a crash are a sentence of their own ("Tile (1, 0) already has CORN: ..."), so they follow a full stop, not a colon. */
export function isSentence(words: string): boolean {
  return /[.!?]$/.test(words) && !/^[A-Z]\w*(?:Exception|Error)\b/.test(words);
}

/** The plain words of an exception type, for the run note and for the step debugger's stop line. */
export function crashReason(type: string): string {
  return Object.prototype.hasOwnProperty.call(CRASH_REASONS, type) ? CRASH_REASONS[type] : type;
}

/** "... your code threw ArithmeticException (/ by zero) at line 8 of Strategy.java.": the engine's words for a crash in a test (Harness.java). */
const TEST_CRASH = /^(.*) your code threw (\w+)(?: \((.*)\))? at line (\d+) of (\S+)\.$/s;

/** The file whose line crashed in a test, from the engine's words; null when the text tells of no crash. */
export function crashFile(text: string): string | null {
  return TEST_CRASH.exec(text)?.[5] ?? null;
}

/** A crash in a test with its last part in plain words: "... line 8 of Strategy.java crashed: division by zero." Any other text stays as it is. */
export function plainCrash(text: string): string {
  const crash = TEST_CRASH.exec(text);
  if (crash === null) return text;
  const words = crashWords(crash[2], crash[3] ?? "");
  return `${crash[1]} line ${crash[4]} of ${crash[5]} crashed${isSentence(words) ? `. ${words}` : `: ${words}.`}`;
}
