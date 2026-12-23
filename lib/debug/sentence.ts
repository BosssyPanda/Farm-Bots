/*
 * Step by step: the one sentence under the code. Plain English for a person who never coded, at most 14 words,
 * made in the browser from the parts of a step (the engine sends no sentences). Pure: no React, no I/O.
 * The words are DRAFT until the founder approves them; the first 5 examples are the ones of the approved picture and brief.
 */
import { crashWords } from "@/lib/client/crashWords";
import type { DebugStep } from "./trace";

export const MAX_SENTENCE_WORDS = 14;

export function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
}

/** `Strategy.run` -> `run`; `Counter.<init>` -> `Counter`. */
export function shortMethod(method: string): string {
  const name = method.slice(method.lastIndexOf(".") + 1);
  return name === "<init>" || name === "<clinit>" ? method.slice(0, method.lastIndexOf(".")) || "the constructor" : name;
}

const PLANT = /\.plant\s*\(\s*(?:Crop\.)?(\w+)/;
const MOVE = /\.move(\w+)\s*\(/;
const HARVEST = /\.harvest\s*\(/;
const REST = /\.rest\s*\(/;
const WATER = /\.water\s*\(/;
const SCAN = /\.scan\s*\(/;
const LOOP_LINE = /^\s*(?:\}\s*)?(?:for|while|do)\b/;

/** What one farm answer says in plain words, or null when it is not one Bossy can say simply. */
function answerWords(q: string, a: string): string | null {
  const move = MOVE.exec(q);
  if (move !== null) return `Bossy moves 1 tile ${(move[1] ?? "").toLowerCase()}.`;
  const plant = PLANT.exec(q);
  if (plant !== null) return `Bossy plants ${(plant[1] ?? "").toLowerCase()}.`;
  if (REST.test(q)) return "Bossy waits a moment.";
  if (WATER.test(q)) return "Bossy waters the tile.";
  if (HARVEST.test(q)) {
    // Said from the line alone (a statement carries no answer), the sentence cannot know what came back: it claims nothing.
    if (a === "" || a === "void") return "Bossy tries to harvest here.";
    return a === "NONE" ? "There was nothing to harvest." : `Bossy harvests ${a.toLowerCase()}.`;
  }
  if (SCAN.test(q) && a !== "" && a !== "void") return `Bossy read ${a}.`;
  if (a !== "" && a !== "void") return `The farm answers ${a}.`;
  return null;
}

/** What Bossy read with his scanner on this line (other answers, such as farm.width(), are not a reading). */
function reading(step: DebugStep): string | null {
  for (const answer of step.r ?? []) {
    if (SCAN.test(answer.q) && answer.a !== "" && answer.a !== "void") return answer.a;
  }
  return null;
}

function setSentence(step: DebugStep): string[] {
  const changes = step.v ?? [];
  const read = reading(step);
  const [only, second] = changes;
  if (only === undefined) return ["nothing changes."];
  if (changes.length === 1) {
    if (only.was === undefined) return read === null ? [`${only.n} starts at ${only.to}.`] : [`Bossy read ${read}, so ${only.n} starts at ${only.to}.`, `${only.n} starts at ${only.to}.`];
    return read === null ? [`${only.n} was ${only.was}, now it is ${only.to}.`] : [`${only.n} was ${only.was}. Bossy read ${read}, so ${only.n} is ${only.to}.`, `${only.n} was ${only.was}, now it is ${only.to}.`];
  }
  if (changes.length === 2 && second !== undefined) return [`${only.n} is now ${only.to} and ${second.n} is now ${second.to}.`, `${only.n} and ${second.n} get new values.`];
  return [`${changes.length} variables get new values.`];
}

/** Whether the if on this line is followed by an else at the same depth: the first line after it that closes at the same indent says so. */
function elseFollows(lineIndex: number, source: ReadonlyArray<string>): boolean {
  const own = source[lineIndex] ?? "";
  const indent = own.length - own.trimStart().length;
  for (let at = lineIndex + 1; at < source.length; at += 1) {
    const text = source[at] ?? "";
    if (text.trim() === "") continue;
    const depth = text.length - text.trimStart().length;
    if (depth < indent) return false;
    if (depth === indent) return /^\s*\}\s*else\b/.test(text);
  }
  return false;
}

function testSentence(step: DebugStep, lineText: string, source: ReadonlyArray<string>): string[] {
  const test = step.t;
  if (test === undefined) return ["Bossy asks a question."];
  const loop = LOOP_LINE.test(lineText);
  const otherwise = !test.a && !loop && /^\s*(?:\}\s*else\s+)?if\b/.test(lineText) && elseFollows(step.l - 1, source);
  const goes = test.a ? (loop ? "the loop goes on" : "Bossy goes inside") : loop ? "the loop ends" : otherwise ? "Bossy goes to the else part" : "Bossy skips it";
  const answer = test.a ? "Yes" : "No";
  return [`is ${test.as}? ${answer}, so ${goes}.`, `the answer is ${answer.toLowerCase()}, so ${goes}.`];
}

function callSentence(steps: ReadonlyArray<DebugStep>, n: number, lineText: string): string[] {
  const step = steps[n];
  if (step === undefined) return ["Bossy calls something."];
  const words = (step.r ?? []).map((answer) => answerWords(answer.q, answer.a)).filter((text): text is string => text !== null);
  if (words.length > 0) return [words.join(" "), words[0] ?? ""];
  const written = answerWords(lineText, "");
  if (written !== null) return [written];
  const next = steps[n + 1];
  if (next !== undefined && next.d > step.d) return [`jumps into ${shortMethod(next.m)}.`];
  return ["calls a method."];
}

function returnSentence(step: DebugStep): string[] {
  const name = shortMethod(step.m);
  return [step.g === undefined ? `${name} is done.` : `${name} gives back ${step.g}.`];
}

/** The plain words of a stop line: "ArithmeticException: / by zero" becomes "crashed: division by zero."; a line the engine already made plain stays. */
function stopWords(e: string | undefined): string {
  if (e === undefined || e === "") return "something went wrong.";
  const typed = /^([A-Za-z]+(?:Exception|Error))(?::\s*([^]*))?$/.exec(e);
  if (typed !== null) {
    const words = crashWords(typed[1] ?? "", typed[2] ?? "");
    return /[.!?]$/.test(words) ? words : `crashed: ${words}.`;
  }
  return e;
}

/**
 * The sentence for step `n`: "Line 3: total was 7. Bossy read 8, so total is 15." The first form that fits in 14 words
 * wins; a stop line (an error the engine already made plain) is cut to fit rather than dropped.
 */
export function sentenceAt(steps: ReadonlyArray<DebugStep>, n: number, lineText = "", source: ReadonlyArray<string> = []): string {
  const step = steps[n];
  if (step === undefined) return "";
  if (step.k === "end") return "The program is finished.";
  const prefix = `Line ${step.l}: `;
  let forms: string[];
  switch (step.k) {
    case "set":
      forms = setSentence(step);
      break;
    case "test":
      forms = testSentence(step, lineText, source);
      break;
    case "call":
      forms = callSentence(steps, n, lineText);
      break;
    case "return":
      forms = returnSentence(step);
      break;
    default:
      forms = [stopWords(step.e)];
      break;
  }
  const first = forms.map((form) => `${prefix}${form}`).find((text) => wordCount(text) <= MAX_SENTENCE_WORDS);
  if (first !== undefined) return first;
  const long = `${prefix}${forms[forms.length - 1] ?? ""}`.trim().split(/\s+/);
  return `${long.slice(0, MAX_SENTENCE_WORDS - 1).join(" ")} ${long[MAX_SENTENCE_WORDS - 1] ?? ""}`.trim().replace(/[.,;:?!]*$/, "…");
}
