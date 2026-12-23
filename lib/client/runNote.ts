/*
 * The one plain line the game shows when a run does not pass (user ruling 2026-12-13, "A quiet note on the
 * clipboard"): a red "Not yet" tag with this line under it. Pure: no React, no I/O. The screens key on `kind`
 * and `reason`, never on the text.
 *
 * The wording below is a DRAFT: the user checks it at the Home Farm milestone.
 */
import {
  INFRA_NETWORK,
  RUNNER_BUSY_MESSAGE,
  type Diagnostic,
  type RunResponseV2,
  type RuntimeError,
} from "@/lib/runner/contract";
import { SOLUTION_UNLOCK_FAILS } from "@/lib/save/types";
import { codeInNoteLine, JAVA_NOTE } from "./codeInNote";
import { bareCode, madeIn } from "./slips/code";
import { legalSlip } from "./slips/legal";
import { refusedSlip } from "./slips/refused";
import { say } from "./slips/sentences";

export type NotYetReason =
  | "checks-failed"
  | "structure-check"
  | "compile-error"
  | "not-allowed"
  | "crash"
  | "out-of-moves"
  | "time-limit"
  | "memory-limit"
  | "locked"
  | "too-many-runs"
  | "runs-used-up"
  | "offline"
  | "server-error"
  | "same-code";

export type RunNote =
  | { readonly kind: "passed" }
  | { readonly kind: "ran" }
  | {
      readonly kind: "not-yet";
      readonly reason: NotYetReason;
      readonly line: string;
      readonly file: string | null;
      readonly codeLine: number | null;
    };

/**
 * APPROVED words (founder sprint 2026-12-22, words-for-approval.json "firstFail"; {total} is the challenge's real number of
 * hidden tests, the same count the "16 of 20 hidden tests passed" line shows). Added after that line on a challenge run
 * that failed its hidden tests, until the player has passed a challenge once (the screen decides: RunNoteOptions).
 */
export const FIRST_FAIL_LINE =
  "The game tries your code {total} times, each time with other fields or numbers. Each try is a hidden test, and your code has to pass all of them.";

/** APPROVED words ("sameCode"): Run was pressed with exactly the code of the last run that did not pass; no run is sent. */
export const SAME_CODE_LINE = "This is the same code as your last run, and it did not pass. Change a line first, then press Run.";

/** One file of the code that was sent: its text lets a compile note name what is surely wrong on the line (typo lines). */
export interface NoteFile {
  readonly name: string;
  readonly content: string;
  /** A page the player only reads: a mistake that shows there says where to make the change. */
  readonly readOnly?: boolean;
}

/** What the screen knows that the reply does not. */
export interface RunNoteOptions {
  /** Say what the hidden tests are after the count (firstFail): true until the player has passed a challenge once. */
  readonly explainHiddenTests?: boolean;
  /** The files that were sent. Without them every compile mistake gets the general line. */
  readonly files?: readonly NoteFile[];
  /** The code the task opened with: with it, a run that was not right says when the player's code stands in a note (codeInNote.ts). */
  readonly start?: readonly NoteFile[];
  /** A challenge's help state at this moment: with it, a note for a run that was not right ends with what to do next (SHOW_ME_LINES). */
  readonly showMe?: ShowMeProgress;
}

/**
 * APPROVED words (founder, 23 Dec 2026, "All OK"; approved-but-missing.html part 2): what to do next after a run that was not right,
 * in a challenge. Exactly one is true for the player at that moment; {@link showMeLine} picks it.
 */
export const SHOW_ME_LINES = {
  hintLeft: "Next: change a line and press Run. Stuck? Open a hint.",
  oneMore: "Next: change a line and press Run. After 1 more wrong run, the Show me button opens.",
  open: "Next: change a line and press Run, or press Show me: it writes the answer into your code.",
} as const;

/** What the player's help state is: read live by the screen, so the line stays true when a hint is opened. */
export interface ShowMeProgress {
  /** A hint of this challenge is still closed. */
  readonly hintsClosed: boolean;
  /** The challenge has a worked answer to show (Show me writes it into the code). */
  readonly answerReady: boolean;
  /** The objective's not-right runs so far (a typo counts), as the save has them. */
  readonly notRightRuns: number;
  /** Show me is open now: all hints open, the save unlocked the answer, the challenge is not passed. */
  readonly unlocked: boolean;
}

/**
 * The line that is true for this player now, or null when none of the 3 is (no worked answer, or 2 or more wrong runs still to go
 * cannot happen after a run, but nothing untrue is said if it does).
 */
export function showMeLine(progress: ShowMeProgress): string | null {
  if (progress.hintsClosed) return SHOW_ME_LINES.hintLeft;
  if (!progress.answerReady) return null;
  if (progress.unlocked) return SHOW_ME_LINES.open;
  return progress.notRightRuns === SOLUTION_UNLOCK_FAILS - 1 ? SHOW_ME_LINES.oneMore : null;
}

/** The reasons of a run that judged the player's code and was not right: only these get the Show me line. */
const OWN_FAILURE_REASONS: ReadonlySet<NotYetReason> = new Set<NotYetReason>(["checks-failed", "structure-check", "compile-error", "not-allowed", "crash", "out-of-moves", "time-limit", "memory-limit"]);

/** `line` followed by the Show me line, one sentence after the other. */
export function withShowMeLine(line: string, progress: ShowMeProgress): string {
  const extra = showMeLine(progress);
  if (extra === null) return line;
  return /[.!?]$/.test(line) ? `${line} ${extra}` : `${line}. ${extra}`;
}

/**
 * PENDING THE FOUNDER'S YES (words-29-typos-20 page, part B): every sentence of the plain reasons for a typo stands here,
 * so a changed word is a one-line edit. {n} is the line number, the other {names} come from the message or the code.
 * A line shows only when the checks in typoLine prove it right; every other case gets `general`.
 */
export const TYPO_LINES = {
  general: "Java refuses line {n}. The mistake is there or just before it",
  closeBrace: "Line {n} has a } with no { before it",
  capital: "Line {n} has a capital letter too many. A name such as drone starts small",
  notStatement: "Line {n} does nothing yet. A call ends with (), and a sum needs a name and = in front",
  compareAlone: "Line {n} compares with ==. To store a value, type = instead",
  callWithoutBrackets: "Line {n} uses {name} without (). A call ends with (), so type {name}()",
  arrayLength: "Line {n} calls length() on an array. Leave out the ()",
  alreadyDefined: "Line {n} makes {name} again. To change {name}, leave out the type. For a second value, use a new name",
  commaFor: "Line {n} needs a ; between the 3 parts of the for, not a comma",
  forMissing: "Line {n} is missing a ; between the parts of the for",
  semicolonMiddle: "Line {n} needs a ; or a sign in the middle, or a name has a space. A name is 1 word, such as myCount",
  elseNoIf: "The else on line {n} has no if. Check for a ; right after the if, and check the { }",
  unreachable: "Line {n} can never run. The code before it always returns, stops the loop or never ends",
  singleQuotes: "Line {n} puts text in ' '. Text needs \" \"",
  illegalSign: "Line {n} has the sign {sign}, which Java does not know",
  illegalSignCurly: ". Type \" instead",
  wrongValues: "Line {n} calls {name} with the wrong values in the ( ).",
  needs: " {name} needs: {required}",
  operands: "Line {n} uses {op} on {a} and {b}. They do not fit together",
  privateAccess: "Line {n} uses {name}, but {name} is private in {owner}",
  wrongPlace: "Line {n} starts in the wrong place. Check the lines above it for a missing } or )",
  locked: ". {locked} is locked: make your change in {editable}",
  // PENDING THE OWNER'S YES (24 December 2026): a word Java does not know, when the code shows what is wrong with it.
  cropAlone: "Line {n} uses {name} alone. A crop needs Crop. in front: {right}",
  capitalsOnly: "Line {n} uses {name}. Java is exact about capital letters: type {right}",
  newVariable: "Line {n} gives {name} a value, but {name} is new. A new variable starts with its type, such as int or Crop",
} as const;

function typoText(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (_all, key: string) => String(values[key] ?? ""));
}

// "Out of ticks." on the visible field, "Out of ticks on another hidden test." on a hidden one (Harness.java).
const OUT_OF_TICKS_PREFIX = "Out of ticks";
/** The one check of a step run (engine StepSpec.CHECK_ID). */
const STEP_GOAL_CHECK = "matches-goal";
const ENTRY_POINT = "entry-point";
const COMPILER_CRASH = "compiler.crash";
const ENTRY_POINT_METHOD = /the method (.+)\.$/;
// javac names types in full ("java.lang.String"); the note uses the short name a player writes.
const PACKAGE_PREFIX = /\b(?:[a-z_$][\w$]*\.)+(?=[A-Z_$])/g;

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
  if (i < 0) return typoText(CRASH_LINES.indexBelowZero, { i });
  return length === 0 ? typoText(CRASH_LINES.indexInEmpty, { i }) : typoText(CRASH_LINES.indexTooBig, { i, last: length - 1 });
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
      if (part !== null && Number(part[1]) > Number(part[2])) return typoText(CRASH_LINES.partTooLong, { i: part[1], n: part[2] });
      const letter = /^(?:String index out of range: |index )(-?\d+)/.exec(message);
      if (letter === null) return crashReason(type);
      return typoText(Number(letter[1]) < 0 ? CRASH_LINES.letterBelowZero : CRASH_LINES.letterTooBig, { i: letter[1] });
    }
    case "NullPointerException": {
      const name = /because "([^"<]+)" is null$/.exec(message);
      return name === null ? crashReason(type) : typoText(CRASH_LINES.isNull, { name: name[1].replace(/^this\./, "") });
    }
    case "NumberFormatException": {
      const text = /^For input string: "([^"]{0,40})"/.exec(message);
      return text === null ? crashReason(type) : typoText(CRASH_LINES.notANumber, { text: text[1] });
    }
    default: {
      const plain = crashReason(type);
      if (plain !== type || message.trim() === "") return plain;
      return type === "IllegalStateException" || type === "IllegalArgumentException" ? message.trim() : `${type}: ${message.trim()}`;
    }
  }
}

/** Whether the words of a crash are a sentence of their own ("Tile (1, 0) already has CORN: ..."), so they follow a full stop, not a colon. */
function isSentence(words: string): boolean {
  return /[.!?]$/.test(words) && !/^[A-Z]\w*(?:Exception|Error)\b/.test(words);
}

function notYet(reason: NotYetReason, line: string, file: string | null = null, codeLine: number | null = null): RunNote {
  return { kind: "not-yet", reason, line, file, codeLine };
}

function positioned(diagnostic: Diagnostic | undefined): { file: string | null; codeLine: number | null } {
  if (diagnostic === undefined || diagnostic.file === null || diagnostic.line <= 0) {
    return { file: null, codeLine: null };
  }
  return { file: diagnostic.file, codeLine: diagnostic.line };
}

/** The plain words of an exception type, for the run note and for the step debugger's stop line. */
export function crashReason(type: string): string {
  return Object.prototype.hasOwnProperty.call(CRASH_REASONS, type) ? CRASH_REASONS[type] : type;
}

function crashNote(error: RuntimeError | null): RunNote {
  const reason = error === null ? "something went wrong" : crashWords(error.type, error.message);
  const said = `crashed${isSentence(reason) ? "." : ":"} ${reason}`;
  if (error !== null && error.file !== null && error.line !== null && error.line > 0) {
    return notYet("crash", `Line ${error.line} ${said}`, error.file, error.line);
  }
  return notYet("crash", `The code ${said}`);
}

function withArticle(javacType: string): string {
  const type = javacType.replace(PACKAGE_PREFIX, "");
  return `${/^[aeiou]/i.test(type) ? "an" : "a"} ${type}`;
}

/**
 * A compile error as one plain line: compiler messages are translated, never shown raw (the raw message stays in
 * the screen's printout). PlayerCompiler renders javac's messages with Locale.ENGLISH, so these English forms are
 * stable; each was captured from JDK 17 javac with the engine's options on 2026-12-13 (tests/backend/runNote.test.ts).
 * Null when the table does not know the message, or when the line it needs is missing: the caller then says only
 * that the code does not compile.
 */
/** The line a mistake is on and the whole text of its file, from the files that were sent. */
interface TypoContext {
  readonly lineText: string | null;
  readonly all: string;
}

const NO_CONTEXT: TypoContext = { lineText: null, all: "" };

function contextOf(files: readonly NoteFile[] | undefined, file: string | null, codeLine: number | null): TypoContext {
  if (files === undefined || file === null || codeLine === null) return NO_CONTEXT;
  const found = files.find((each) => each.name === file);
  if (found === undefined) return NO_CONTEXT;
  const lineText = found.content.split("\n")[codeLine - 1];
  return lineText === undefined ? NO_CONTEXT : { lineText: lineText.trim(), all: found.content };
}

/** One of drone, farm or a name the player declared, written with a small first letter. */
function isKnownName(name: string, all: string): boolean {
  if (name === "drone" || name === "farm") return true;
  return new RegExp(`[\\w\\]>]\\s+${name}\\s*(?:=|;|,|\\))`).test(all);
}

/** The methods that take no values, by the type javac names: a name of this table without () is a forgotten call, not a spelling mistake. */
const CALLS_WITHOUT_VALUES: Readonly<Record<string, readonly string[]>> = {
  Drone: ["moveNorth", "moveSouth", "moveEast", "moveWest", "x", "y", "harvest", "scan"],
  Farm: ["width", "height", "tick", "prices", "crops", "moisture", "grid", "shelf", "ledger"],
  Tile: ["crop", "ripe", "moisture"],
  Shelf: ["size"],
  Ledger: ["size"],
  String: ["length"],
  ArrayList: ["size"],
};

function callWithoutBrackets(name: string, owner: string, n: number): string | null {
  const type = owner.replace(PACKAGE_PREFIX, "").replace(/<.*$/, "");
  const calls = Object.prototype.hasOwnProperty.call(CALLS_WITHOUT_VALUES, type) ? CALLS_WITHOUT_VALUES[type] : [];
  return calls.includes(name) ? typoText(TYPO_LINES.callWithoutBrackets, { n, name }) : null;
}

const CROP_NAMES: ReadonlySet<string> = new Set(["WHEAT", "CORN", "CARROT", "PUMPKIN", "SUNFLOWER", "BERRY", "PETAL", "MELON", "CLOVER", "GOURD"]);
/** Names every program may use, by what javac calls them; the names the player's own code declares come on top. */
const KNOWN_WORDS: Readonly<Record<string, readonly string[]>> = {
  class: ["Crop", "Tile", "String", "System", "Math", "Integer", "ArrayList", "HashMap", "HashSet", "int", "double", "boolean", "char", "long", "void"],
  variable: ["drone", "farm", "Crop", "System", "Math", "Integer"],
  method: [...Object.values(CALLS_WITHOUT_VALUES).flat(), "plant", "rest", "watch", "println", "print", "charAt", "substring", "equals", "parseInt"],
};
const DECLARED: Readonly<Record<string, RegExp>> = {
  class: /\bclass\s+(\w+)/g,
  variable: /[\w\]>]\s+(\w+)\s*(?:=(?!=)|;|,|\)|:)/g,
  method: /[\w\]>]\s+(\w+)\s*\([^)]*\)\s*\{/g,
};

/** The line for a word Java does not know: what is wrong with it when the code proves it, else the general line. */
function unknownWord(kind: string, name: string, owner: string | null, n: number, { lineText, all }: TypoContext): string {
  const inCrop = owner !== null && /(?:^|\.)Crop$/.test(owner);
  const declared = [...all.matchAll(DECLARED[kind])].map((match) => match[1]);
  // A crop name in a program that has crops; elsewhere CORN is as likely a text without its quotes.
  if (kind === "variable" && !inCrop && CROP_NAMES.has(name.toUpperCase()) && (/\b(?:Crop|drone)\b/.test(all) || all === "")) {
    return typoText(TYPO_LINES.cropAlone, { n, name, right: `Crop.${name.toUpperCase()}` });
  }
  const right = (inCrop ? [...CROP_NAMES] : [...declared, ...KNOWN_WORDS[kind]]).find((word) => word !== name && word.toLowerCase() === name.toLowerCase());
  if (right !== undefined) return typoText(TYPO_LINES.capitalsOnly, { n, name, right });
  if (kind === "variable" && !inCrop && lineText !== null && new RegExp(`^(?:for\\s*\\(\\s*)?${name}\\s*=(?!=)`).test(lineText)) {
    // res = 3; where the program has a result: a name cut short, not a new variable.
    const near = [...new Set(madeIn(bareCode(all)).filter((made) => made.until >= n).map((made) => made.name))].filter((made) => name.length > 1 && (made.startsWith(name) || (made.length > 1 && name.startsWith(made))));
    return near.length === 1 ? say("near", { n, name, right: near[0] }) : typoText(TYPO_LINES.newVariable, { n, name });
  }
  return `Line ${n} ${kind === "method" ? "calls" : "uses"} ${name}, which Java does not know. Check the spelling`;
}

const CURLY_QUOTES = new Set(["\u2018", "\u2019", "\u201c", "\u201d"]);

/**
 * The typo line for a javac error, or null when the check does not prove it right (the caller then says the general
 * line). Every condition is listed in typos-brief.md; the words are TYPO_LINES.
 */
function typoLine(diagnostic: Diagnostic, n: number, context: TypoContext): string | null {
  const message = diagnostic.message;
  const head = message.split("\n", 1)[0];
  const text = context.lineText;
  switch (diagnostic.code) {
    case "compiler.err.expected4":
      return text !== null && text.startsWith("}") ? typoText(TYPO_LINES.closeBrace, { n }) : null;
    case "compiler.err.non-static.cant.be.ref": {
      if (text === null) return null;
      const capital = /\b([A-Z][A-Za-z0-9_]*)\./.exec(text);
      if (capital === null) return null;
      const small = capital[1].charAt(0).toLowerCase() + capital[1].slice(1);
      return isKnownName(small, context.all) ? typoText(TYPO_LINES.capital, { n }) : null;
    }
    case "compiler.err.not.stmt":
      if (text === null || /\d[A-Za-z_]/.test(text)) return null;
      if (/^[A-Za-z_]\w*(?:\[[^\]]*\]|\.\w+)*\s*==/.test(text)) return typoText(TYPO_LINES.compareAlone, { n });
      {
        // drone.plantseed; is no sum and no call: the word behind the dot is the mistake.
        const word = /^(?:drone|farm)\.(\w+)\s*;?$/.exec(text);
        if (word !== null) return callWithoutBrackets(word[1], "Drone", n) ?? unknownWord("variable", word[1], "Drone", n, context);
      }
      return typoText(TYPO_LINES.notStatement, { n });
    case "compiler.err.cant.resolve.location": {
      const missing = /^\s*symbol:\s+variable (\w+)$/m.exec(message);
      const place = /^\s*location:\s+(?:interface|class|variable \w+ of type) (\S+)$/m.exec(message);
      return missing === null || place === null ? null : callWithoutBrackets(missing[1], place[1], n);
    }
    case "compiler.err.cant.resolve.location.args":
      return /^\s*symbol:\s+method length\(\)$/m.test(message) && /^\s*location:.*\[\]$/m.test(message) ? typoText(TYPO_LINES.arrayLength, { n }) : null;
    case "compiler.err.already.defined": {
      if (text !== null && /^for\s*\(/.test(text) && text.includes(",") && !text.includes(";")) return typoText(TYPO_LINES.commaFor, { n });
      const variable = /^variable (\S+) is already defined/.exec(head);
      return variable === null ? null : typoText(TYPO_LINES.alreadyDefined, { n, name: variable[1] });
    }
    case "compiler.err.else.without.if":
      return typoText(TYPO_LINES.elseNoIf, { n });
    case "compiler.err.unreachable.stmt":
      return typoText(TYPO_LINES.unreachable, { n });
    case "compiler.err.unclosed.char.lit":
      return text !== null && /'[A-Za-z]{2,}'/.test(text) ? typoText(TYPO_LINES.singleQuotes, { n }) : null;
    case "compiler.err.illegal.char": {
      const sign = /^illegal character: '(.+)'$/.exec(head);
      if (sign === null) return null;
      const shown = /^\\u([0-9a-fA-F]{4})$/.exec(sign[1]) === null ? sign[1] : String.fromCharCode(parseInt(sign[1].slice(2), 16));
      return typoText(TYPO_LINES.illegalSign, { n, sign: shown }) + (CURLY_QUOTES.has(shown) ? TYPO_LINES.illegalSignCurly : "");
    }
    case "compiler.err.cant.apply.symbol": {
      const method = /^method (\w+) in /.exec(head);
      const required = /^\s*required:\s*(.+)$/m.exec(message);
      if (method === null || required === null) return null;
      const need = required[1].trim() === "no arguments" ? "no values" : required[1].trim().replace(PACKAGE_PREFIX, "");
      return typoText(TYPO_LINES.wrongValues, { n, name: method[1] }) + typoText(TYPO_LINES.needs, { name: method[1], required: need });
    }
    case "compiler.err.cant.apply.symbols": {
      const method = /^no suitable method found for (\w+)\(/.exec(head);
      return method === null ? null : typoText(TYPO_LINES.wrongValues, { n, name: method[1] }).replace(/\.$/, "");
    }
    case "compiler.err.operator.cant.be.applied.1": {
      const op = /^bad operand types for binary operator '(.+)'$/.exec(head);
      const first = /^\s*first type:\s*(\S+)/m.exec(message);
      const second = /^\s*second type:\s*(\S+)/m.exec(message);
      if (op === null || first === null || second === null) return null;
      return typoText(TYPO_LINES.operands, { n, op: op[1], a: withArticle(first[1]), b: withArticle(second[1]) });
    }
    case "compiler.err.report.access": {
      const access = /^(\S+) has private access in (\S+)$/.exec(head);
      if (access === null) return null;
      return callWithoutBrackets(access[1], access[2], n) ?? typoText(TYPO_LINES.privateAccess, { n, name: access[1], owner: access[2].replace(PACKAGE_PREFIX, "") });
    }
    case "compiler.err.illegal.start.of.expr":
      // Line 1 has no lines above it to check, so the line stays the general one there.
      return n > 1 && text !== null && /^(public|private|static)\b/.test(text) ? typoText(TYPO_LINES.wrongPlace, { n }) : null;
    default:
      return null;
  }
}

function plainCompileError(diagnostic: Diagnostic, codeLine: number | null, context: TypoContext = NO_CONTEXT): string | null {
  const message = diagnostic.message;
  const head = message.split("\n", 1)[0];
  if (diagnostic.code === ENTRY_POINT) {
    // The engine finds the entry point by reflection, so this error has no place; its message names the method.
    const method = ENTRY_POINT_METHOD.exec(message);
    return method === null ? message : `The code needs public class Strategy with the method ${method[1]}`;
  }
  if (diagnostic.code === COMPILER_CRASH) {
    return message;
  }
  if (diagnostic.code === "compiler.err.premature.eof") {
    return "The code ends too soon: a } is missing";
  }
  if (codeLine === null) {
    return null;
  }
  const at = `Line ${codeLine}`;
  const typo = typoLine(diagnostic, codeLine, context);
  if (typo !== null) {
    return typo;
  }
  switch (diagnostic.code) {
    case "compiler.err.expected": {
      const token = /^'(.)' expected$/.exec(head);
      if (token === null) {
        return null;
      }
      if (token[1] !== ";") {
        return `${at} is missing a ${token[1]}`;
      }
      const text = context.lineText;
      if (text !== null && /^for\s*\(/.test(text)) {
        if (text.includes(",") && !text.includes(";")) return typoText(TYPO_LINES.commaFor, { n: codeLine });
        if (text.split(";").length === 2) return typoText(TYPO_LINES.forMissing, { n: codeLine });
      }
      if (text !== null && (text.endsWith(";") || text.endsWith("{"))) return typoText(TYPO_LINES.semicolonMiddle, { n: codeLine });
      return `${at} is missing a ; at the end`;
    }
    case "compiler.err.cant.resolve":
    case "compiler.err.cant.resolve.args":
    case "compiler.err.cant.resolve.location":
    case "compiler.err.cant.resolve.location.args": {
      const symbol = /^\s*symbol:\s+(variable|method|class)\s+([A-Za-z_$][\w$]*)/m.exec(message);
      if (symbol === null) {
        return null;
      }
      const owner = /^\s*location:\s+(?:class|interface)\s+([\w$.]+)/m.exec(message);
      return unknownWord(symbol[1], symbol[2], owner === null ? null : owner[1], codeLine, context);
    }
    case "compiler.err.prob.found.req": {
      const lossy = /^incompatible types: possible lossy conversion from (\S+) to (\S+)$/.exec(head);
      if (lossy !== null) {
        return `${at} turns ${withArticle(lossy[1])} into ${withArticle(lossy[2])} and could lose part of it`;
      }
      const mismatch = /^incompatible types: (\S+) cannot be converted to (\S+)$/.exec(head);
      if (mismatch === null) {
        return null;
      }
      return `${at} uses ${withArticle(mismatch[1])} where ${withArticle(mismatch[2])} is needed`;
    }
    case "compiler.err.missing.ret.stmt":
      return `The method that ends on line ${codeLine} must return a value`;
    case "compiler.err.unclosed.str.lit":
      return `${at} opens a " but never closes it`;
    case "compiler.err.var.might.not.have.been.initialized": {
      const variable = /^variable (\S+) might not have been initialized$/.exec(head);
      return variable === null ? null : `${at} uses ${variable[1]} before it has a value`;
    }
    default:
      return null;
  }
}

function okNote(response: RunResponseV2, options: RunNoteOptions): RunNote {
  const verdict = response.verdict;
  if (verdict === null) {
    return { kind: "ran" };
  }
  if (verdict.passed) {
    return { kind: "passed" };
  }
  // The engine encodes an exhausted tick budget in a hidden case as a failed `completes` check whose message
  // starts "Out of ticks" (Harness.java). That message is the only signal: a visible run that used all its
  // ticks proves nothing, since a passing run can end that way and `completes` also fails for other causes.
  const completes = verdict.checks.find((check) => check.id === "completes");
  if (completes !== undefined && !completes.passed && completes.message.startsWith(OUT_OF_TICKS_PREFIX)) {
    return notYet("out-of-moves", "Bossy ran out of moves before finishing");
  }
  // A step run (Tweak, Fix, Write) carries the engine's own words: the counterexample, or the Fix step's symptom.
  const goal = verdict.checks.find((check) => check.id === STEP_GOAL_CHECK);
  if (goal !== undefined) {
    const stopped = completes !== undefined && !completes.passed ? completes : goal;
    if (!stopped.passed && stopped.message.length > 0) {
      return notYet("checks-failed", stopped.message);
    }
  }
  if (verdict.cases.passed >= verdict.cases.total) {
    const failing = verdict.checks.find((check) => !check.passed);
    if (failing !== undefined && !failing.passed) {
      return notYet("structure-check", failing.message);
    }
  }
  // "Hidden tests", the pass sheet's word for the same count (founder ruling 2026-12-13); the reason id stays.
  const count = `${verdict.cases.passed} of ${verdict.cases.total} hidden tests passed`;
  return notYet("checks-failed", options.explainHiddenTests === true ? `${count}. ${FIRST_FAIL_LINE.replace("{total}", String(verdict.cases.total))}` : count);
}

/** The note for a Run pressed on the code of the last run that did not pass: nothing was sent. */
export function sameCodeNote(): RunNote {
  return notYet("same-code", SAME_CODE_LINE);
}

/**
 * Whether the reply judged the player's code, so it can be "the last run that did not pass": every status except the ones
 * where the server never looked at it (busy, runs used up, the challenge locked, a lost connection or a server error).
 */
export function judgedTheCode(response: RunResponseV2): boolean {
  switch (response.status) {
    case "ok":
    case "compile_error":
    case "gate_error":
    case "runtime_error":
    case "memory_limit":
      return true;
    case "time_limit":
      // run null: the limit struck before the player's own program began (a step's reference phase), so nothing of theirs was judged.
      return response.run !== null;
    case "objective_locked":
    case "runner_busy":
    case "quota_exhausted":
    case "infra_error":
      return false;
    default: {
      const unreachable: never = response.status;
      return unreachable;
    }
  }
}

/** The second sentence for a mistake on a page the player only reads: it names the page that takes the change. */
function lockedSentence(files: readonly NoteFile[] | undefined, file: string | null): string {
  if (files === undefined || file === null) return "";
  const shown = files.find((each) => each.name === file);
  const editable = files.find((each) => each.readOnly !== true);
  if (shown === undefined || shown.readOnly !== true || editable === undefined) return "";
  return typoText(TYPO_LINES.locked, { locked: file, editable: editable.name });
}

/** The runs in which the player's own code was judged and a line of it can be the cause. */
const LINE_REASONS: ReadonlySet<NotYetReason> = new Set<NotYetReason>(["checks-failed", "structure-check", "compile-error", "crash", "out-of-moves", "time-limit"]);

/** Code behind `//` never ran, so for a run that was not right that is the first thing to say. */
function withCodeInNote(note: RunNote, { files = [], start = [] }: RunNoteOptions): RunNote {
  if (note.kind !== "not-yet" || !LINE_REASONS.has(note.reason)) return note;
  for (const file of files) {
    const given = start.find((each) => each.name === file.name);
    const said = given === undefined || file.readOnly === true ? null : codeInNoteLine(file.content, given.content, JAVA_NOTE);
    if (said !== null) return { ...note, line: `${said} ${note.line}` };
  }
  return note;
}

/** A line that is legal Java and still surely wrong, such as `if (x > 2);`: said before what the run did (a refused program names it itself). */
function withLegalSlip(note: RunNote, { files = [], start = [] }: RunNoteOptions): RunNote {
  if (note.kind !== "not-yet" || note.reason === "compile-error" || !LINE_REASONS.has(note.reason)) return note;
  const found = legalSlip(files, start);
  return found === null ? note : { ...note, line: `${found.slip.text}. ${note.line}`, file: found.slip.file, codeLine: found.slip.line };
}

export function runNote(response: RunResponseV2, options: RunNoteOptions = {}): RunNote {
  const note = withCodeInNote(withLegalSlip(noteOf(response, options), options), options);
  if (options.showMe === undefined || note.kind !== "not-yet" || !OWN_FAILURE_REASONS.has(note.reason)) return note;
  return { ...note, line: withShowMeLine(note.line, options.showMe) };
}

function noteOf(response: RunResponseV2, options: RunNoteOptions): RunNote {
  const status = response.status;
  const first = response.diagnostics[0];
  switch (status) {
    case "ok":
      return okNote(response, options);
    case "compile_error": {
      const error = response.diagnostics.find((diagnostic) => diagnostic.line > 0 && diagnostic.file !== null) ?? first;
      const where = positioned(error);
      const context = contextOf(options.files, where.file, where.codeLine);
      const slip = refusedSlip(response.diagnostics, options.files ?? [], options.start ?? []);
      if (slip !== null) return notYet("compile-error", slip.text + lockedSentence(options.files, slip.file), slip.file, slip.line);
      const plain = error === undefined ? null : plainCompileError(error, where.codeLine, context);
      if (where.codeLine === null) {
        return plain !== null ? notYet("compile-error", plain) : notYet("compile-error", "The code does not compile");
      }
      const line = plain ?? typoText(TYPO_LINES.general, { n: where.codeLine });
      return notYet("compile-error", line + lockedSentence(options.files, where.file), where.file, where.codeLine);
    }
    case "gate_error": {
      const where = positioned(first);
      const line = first !== undefined && first.message.length > 0 ? first.message : "The code uses something that is not allowed here";
      return notYet("not-allowed", line, where.file, where.codeLine);
    }
    case "runtime_error":
      return crashNote(response.run === null ? null : response.run.runtimeError);
    case "time_limit":
      // run null: the limit struck before the player's program began. That is not their loop: the same words as any server trouble.
      return response.run === null
        ? notYet("server-error", "Something went wrong on our side. Run again")
        : notYet("time-limit", "The code took too long. A loop may never end");
    case "memory_limit":
      return notYet("memory-limit", "The code used too much memory");
    case "objective_locked":
      return notYet("locked", "This challenge is not open yet");
    case "runner_busy":
      return notYet("too-many-runs", RUNNER_BUSY_MESSAGE);
    case "quota_exhausted":
      return notYet("runs-used-up", "The game's runs are used up for now. Try again later");
    case "infra_error":
      return first !== undefined && first.code === INFRA_NETWORK
        ? notYet("offline", "The game could not reach the server. Check your connection")
        : notYet("server-error", "Something went wrong on our side. Run again");
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}
