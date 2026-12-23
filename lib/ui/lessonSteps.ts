/**
 * The lesson steps the island kit shows (all six kinds of every concept that has them), built from the raw steps of backend's generated
 * step file of ONE island (lib/content/steps/<island>.generated.json, read by lib/ui/islandLessons.ts), which holds every step in walk
 * order, each naming its concept. For server components only, as kitChallenges.ts is: the file holds every step's answer key, so it
 * stays out of the browser bundle (this module holds no file itself), and the page hands
 * the screen plain data (only the key parts the screen needs: Predict's right choice, Watch's lit lines). Anything the
 * screen cannot use throws, never guessed.
 */
import { hasReplayStart, type ReplayRunPart, type RunPart } from "@/lib/ui/runTypes";
import { getConcept } from "@/lib/ui/concepts";
import type { Wrapper } from "@/lib/runner/contract";
import type { StartField } from "@/lib/sim/startField";
import type { BetweenLine } from "@/lib/ui/watchPace";
import type { IbCode } from "@/fixtures/engine/first-pass/types";

export type LessonKind = "watch" | "predict" | "fill" | "tweak" | "fix" | "write";

/** The kinds the server runs: the player edits code and the engine judges it (lib/client/stepSession.ts). */
export type ServerKind = "tweak" | "fix" | "write";

export interface LessonChoice {
  readonly text: string;
  /** The line shown when this wrong choice is picked; null on the right one. */
  readonly slip: string | null;
}

export interface LessonBlank {
  readonly accepted: readonly string[];
  readonly wrong: readonly { readonly form: string; readonly reason: string }[];
  readonly otherwise: string;
}

/**
 * The part of the player's program that is theirs (0-based columns, 1-based lines, as the generated file has them): one
 * token (Tweak), a block of whole lines (Write), or the whole file (Fix).
 */
export type StepRegion =
  | { readonly kind: "token"; readonly line: number; readonly column: number; readonly length: number }
  | { readonly kind: "lines"; readonly firstLine: number; readonly lastLine: number }
  | { readonly kind: "all" };

/** What a server-run step needs beyond the shared fields. The answer is kept here only for Show me. */
export interface ServerPart {
  readonly wrapper: Wrapper;
  readonly region: StepRegion;
  /** Tweak 1, Fix 3, Write 3; the session says how many are unlocked. */
  readonly hints: readonly string[];
  /** Fix only: the one line the engine shows for a wrong run. */
  readonly symptom: string | null;
  /** The whole file as the engine's scaffold has it (the trailing newline included): what a run sends outside the player's part. */
  readonly source: string;
  /** The text of the player's part once Show me puts the answer there: the token, the lines, or the whole fixed file. */
  readonly shown: string;
}

/** A lesson step: a browser step (Watch, Predict, Fill) or a server-run one (Tweak, Fix, Write: `server` is set). */
export interface LessonStep {
  readonly id: string;
  readonly kind: LessonKind;
  /** Set for Tweak, Fix and Write; null for the browser kinds. */
  readonly server: ServerPart | null;
  readonly title: string;
  readonly goal: string;
  /** The file the screen opens on and the one the player changes (a server step's region file; a Fill's file with the blanks), else the first file. */
  readonly fileName: string;
  readonly code: string;
  /**
   * Every file of the step in file order, for the clipboard's tabs: `code` without trailing line breaks (what the clipboard shows),
   * `content` as the generated file has it (what a run sends). More than one file only on Clockwork Workshop and Harbor Warehouse.
   */
  readonly files: readonly LessonFile[];
  /** Predict only. */
  readonly question: { readonly text: string; readonly choices: readonly LessonChoice[]; readonly right: number } | null;
  /** Fill only, one per blank in order of appearance. */
  readonly blanks: readonly LessonBlank[] | null;
  /** Watch only: the 1-based source line lit for each frame that can be checked, in order. */
  readonly lines: readonly number[] | null;
  /** Watch only: the reference run Bossy acts out on the island, when it carries a replay start; else null. */
  readonly run: ReplayRunPart | null;
  /** Watch only: the 1-based line lit at each frame of `run` (null where none is), so the highlight follows Bossy. */
  readonly frameLines: readonly (number | null)[] | null;
  /** Watch only: the file each entry of `frameLines` is a line of (null where no line is lit). Parallel to `frameLines`. */
  readonly frameFiles: readonly (string | null)[] | null;
  /** Watch only: the lines the program runs between 2 frames, in order (scripts/content/path.mjs); null when the key has none. */
  readonly between: readonly BetweenLine[] | null;
  /** Watch only: the file each entry of `lines` is a line of. Parallel to `lines`. */
  readonly lineFiles: readonly string[] | null;
  /**
   * Predict and Fill only: the reference run when it has moves (more than 1 frame) and can be replayed on the island. After a right
   * answer Bossy acts it out before RIGHT shows (design.md change 7); null: the answer shows at once.
   */
  readonly answerRun: ReplayRunPart | null;
  /** The field the step uses, with the crops that stand on it (Predict, Fill and Watch have one); null for a step the server runs. The island tills it. */
  readonly plot: StartField | null;
}

export interface LessonFile {
  readonly name: string;
  readonly code: string;
  readonly content: string;
}

export interface LessonPeg {
  readonly id: string;
  readonly kind: LessonKind;
}

export interface Lesson {
  readonly concept: string;
  /** The concept is Higher Level only (concepts.json, a FIXTURE: tests/ui/ibLevels.test.ts holds it to the coverage doc); false is SL and HL. */
  readonly hl: boolean;
  /** Every step of the concept's walk, in order: one peg each. */
  readonly pegs: readonly LessonPeg[];
  /** Every step of the walk, in order: one per peg. */
  readonly steps: readonly LessonStep[];
}

/** One step as the generated file has it (lib/content/steps/<island>.generated.json). */
export interface RawStep {
  readonly id: string;
  readonly kind: LessonKind;
  readonly concept: string;
  readonly title: string;
  readonly goal: string;
  readonly files: readonly { readonly name: string; readonly content: string }[];
  readonly wrapper?: Wrapper;
  readonly region?: { readonly file?: string; readonly kind: string; readonly line?: number; readonly column?: number; readonly length?: number; readonly firstLine?: number; readonly lastLine?: number };
  readonly hints?: readonly string[];
  readonly symptom?: string | null;
  readonly shown?: { readonly edit?: string; readonly files?: readonly { readonly name: string; readonly content: string }[] };
  readonly question?: { readonly text: string; readonly choices: readonly { readonly text: string; readonly slip?: string | null }[] };
  readonly blanks?: readonly LessonBlank[];
  /** A browser step's own field: its size (the tiles it uses) and what stands on it. */
  readonly field?: StartField;
  readonly key?: { readonly choice?: number; readonly lines?: readonly ({ readonly file: string; readonly line: number } | null)[]; readonly run?: unknown; readonly path?: readonly (readonly (number | string | null)[])[] };
}

const SERVER_KINDS: readonly LessonKind[] = ["tweak", "fix", "write"];
/** A Fill blank in the generated code (8 underscores). */
const BLANK_MARK = "________";

/** The file a step opens on: a server step's own file (its region's), a Fill's file with the blanks, else the first. */
function mainFileOf(raw: RawStep): { readonly name: string; readonly content: string } {
  const first = raw.files[0];
  if (first === undefined) throw new Error(`step "${raw.id}" has no file`);
  let named: string | undefined;
  if (SERVER_KINDS.includes(raw.kind)) named = raw.region?.file;
  else if (raw.kind === "fill") named = raw.files.find((file) => file.content.includes(BLANK_MARK))?.name;
  if (named === undefined) return first;
  const found = raw.files.find((file) => file.name === named);
  if (found === undefined) throw new Error(`step "${raw.id}" names the file "${named}", which it does not hold`);
  return found;
}

/** The notes a Write step's lines start as: "// Write 1 line here: ...". */
const isNote = (row: string): boolean => row.trimStart().startsWith("//");

/**
 * A Write step with a line of the player's own. In the scaffold the player's lines are only notes; a player who clicks into them types
 * behind the `//`, where Java skips the code (found playing the first lesson as a beginner, 2026-12-23). So the note stays as a locked
 * line, and the player's part is an empty line under it, indented like the note. The engine takes both: its editable part is the whole block.
 */
function withOwnLine(raw: RawStep): RawStep {
  const { region } = raw;
  if (raw.kind !== "write" || region?.kind !== "lines" || region.firstLine === undefined || region.lastLine === undefined) return raw;
  const file = mainFileOf(raw);
  const rows = file.content.split("\n");
  const notes = rows.slice(region.firstLine - 1, region.lastLine);
  if (notes.length === 0 || !notes.every(isNote)) throw new Error(`write step "${raw.id}" starts with more than notes`);
  const last = notes[notes.length - 1]!;
  const own = region.lastLine + 1;
  const content = [...rows.slice(0, region.lastLine), last.slice(0, last.length - last.trimStart().length), ...rows.slice(region.lastLine)].join("\n");
  return { ...raw, files: raw.files.map((each) => (each === file ? { ...each, content } : each)), region: { ...region, firstLine: own, lastLine: own } };
}

function stepOf(given: RawStep): LessonStep {
  const raw = withOwnLine(given);
  const file = mainFileOf(raw);
  let question: LessonStep["question"] = null;
  if (raw.kind === "predict") {
    const right = raw.key?.choice;
    if (raw.question === undefined || right === undefined) throw new Error(`predict step "${raw.id}" has no question or key`);
    question = { text: raw.question.text, right, choices: raw.question.choices.map((choice) => ({ text: choice.text, slip: choice.slip ?? null })) };
  }
  if (raw.kind === "fill" && raw.blanks === undefined) throw new Error(`fill step "${raw.id}" has no blanks`);
  const litEntries = raw.kind === "watch" ? (raw.key?.lines ?? []).flatMap((entry) => (entry === null ? [] : [entry])) : null;
  const lit = litEntries === null ? null : litEntries.map((entry) => entry.line);
  return {
    id: raw.id,
    kind: raw.kind,
    server: serverPart(raw),
    title: raw.title,
    goal: raw.goal,
    fileName: file.name,
    code: file.content.replace(/\n+$/, ""),
    files: raw.files.map((each) => ({ name: each.name, code: each.content.replace(/\n+$/, ""), content: each.content })),
    question,
    blanks: raw.kind === "fill" ? (raw.blanks ?? null) : null,
    lines: lit,
    lineFiles: litEntries === null ? null : litEntries.map((entry) => entry.file),
    plot: raw.field === undefined ? null : { width: raw.field.width, height: raw.field.height, crops: raw.field.crops ?? [] },
    answerRun: answerRunOf(raw),
    ...watchRun(raw),
  };
}

/** The 0-based start of a 1-based line of `text`. */
function lineStart(text: string, line: number): number {
  let at = 0;
  for (let i = 1; i < line; i += 1) {
    const next = text.indexOf("\n", at);
    if (next < 0) throw new RangeError(`the file has no line ${line}`);
    at = next + 1;
  }
  return at;
}

function regionOf(raw: RawStep): StepRegion {
  const region = raw.region;
  if (region === undefined) throw new Error(`step "${raw.id}" has no region`);
  if (region.kind === "all") return { kind: "all" };
  if (region.kind === "token" && region.line !== undefined && region.column !== undefined && region.length !== undefined) {
    return { kind: "token", line: region.line, column: region.column, length: region.length };
  }
  if (region.kind === "lines" && region.firstLine !== undefined && region.lastLine !== undefined && region.firstLine <= region.lastLine) {
    return { kind: "lines", firstLine: region.firstLine, lastLine: region.lastLine };
  }
  throw new RangeError(`step "${raw.id}" has a region this screen cannot use`);
}

/** The text of the player's part in `source`: the token, the lines (no final line break), or the whole file without its trailing line breaks. */
export function partOf(source: string, region: StepRegion): string {
  if (region.kind === "all") return source.replace(/\n+$/, "");
  if (region.kind === "token") {
    const start = lineStart(source, region.line) + region.column;
    return source.slice(start, start + region.length);
  }
  const from = lineStart(source, region.firstLine);
  const end = lineStart(source, region.lastLine + 1);
  return source.slice(from, end).replace(/\n$/, "");
}

/** The whole program with the player's part set to `part`: the locked text is the scaffold's, byte for byte. */
export function programWith(source: string, region: StepRegion, part: string): string {
  if (region.kind === "all") return source.endsWith("\n") ? `${part.replace(/\n+$/, "")}\n` : part;
  if (region.kind === "token") {
    const start = lineStart(source, region.line) + region.column;
    return `${source.slice(0, start)}${part}${source.slice(start + region.length)}`;
  }
  const from = lineStart(source, region.firstLine);
  const end = lineStart(source, region.lastLine + 1);
  // An empty part keeps its line, so the numbers on the clipboard are the program's own.
  return `${source.slice(0, from)}${part.replace(/\n$/, "")}\n${source.slice(end)}`;
}

/**
 * The player's part of a program that autocorrect repaired: programWith's inverse. A repair never adds or removes a line, so a token is
 * found where it stood, and a block is everything between the locked lines above and below it, however many lines the player wrote.
 */
export function partFrom(source: string, region: StepRegion, program: string): string {
  if (region.kind === "all") return program.replace(/\n+$/, "");
  const lines = program.split("\n");
  if (region.kind === "lines") return lines.slice(region.firstLine - 1, lines.length - (source.split("\n").length - region.lastLine)).join("\n");
  const line = lines[region.line - 1];
  const original = source.split("\n")[region.line - 1];
  if (line === undefined || original === undefined) throw new RangeError(`the program has no line ${region.line}`);
  return line.slice(region.column, line.length - (original.length - region.column - region.length));
}

/** A server-run step's own data, or null for a browser step. Anything the screen cannot use throws. */
function serverPart(raw: RawStep): ServerPart | null {
  if (!SERVER_KINDS.includes(raw.kind)) return null;
  const file = mainFileOf(raw);
  if (raw.wrapper === undefined || raw.hints === undefined || raw.shown === undefined) throw new Error(`server step "${raw.id}" lacks its wrapper, hints or shown answer`);
  const region = regionOf(raw);
  let shown: string;
  if (raw.kind === "fix") {
    const fixed = raw.shown.files?.[0];
    if (fixed === undefined) throw new Error(`fix step "${raw.id}" has no shown file`);
    shown = fixed.content.replace(/\n+$/, "");
  } else {
    if (raw.shown.edit === undefined) throw new Error(`step "${raw.id}" has no shown edit`);
    shown = region.kind === "lines" ? raw.shown.edit.replace(/\n$/, "") : raw.shown.edit;
  }
  return { wrapper: raw.wrapper, region, hints: raw.hints, symptom: raw.symptom ?? null, source: file.content, shown };
}

/** A Watch step's reference run and its per-frame lines, when the run can be replayed on the island. */
function watchRun(raw: RawStep): Pick<LessonStep, "run" | "frameLines" | "frameFiles" | "between"> {
  const run = raw.kind === "watch" ? (raw.key?.run as RunPart | null | undefined) : null;
  if (run === null || run === undefined || !hasReplayStart(run)) return { run: null, frameLines: null, frameFiles: null, between: null };
  const entries = raw.key?.lines ?? [];
  const frameLines = entries.map((entry) => (entry === null ? null : entry.line));
  const frameFiles = entries.map((entry) => (entry === null ? null : entry.file));
  if (frameLines.length !== run.frames.length) return { run: null, frameLines: null, frameFiles: null, between: null };
  return { run, frameLines, frameFiles, between: raw.key?.path === undefined ? null : raw.key.path.map((entry) => betweenLine(raw.id, entry)) };
}

/** One [after, line, tag?, file?] of a Watch key's path (scripts/content/path.mjs). */
function betweenLine(id: string, [after, line, tag = null, file = null]: readonly (number | string | null)[]): BetweenLine {
  if (typeof after !== "number" || typeof line !== "number" || typeof tag === "number" || typeof file === "number") throw new Error(`step "${id}": a path entry must be [frame, line, tag, file]`);
  return { after, line, tag, file };
}

/** A Predict or Fill step's reference run, when it has moves to act out (see LessonStep.answerRun). */
function answerRunOf(raw: RawStep): ReplayRunPart | null {
  if (raw.kind !== "predict" && raw.kind !== "fill") return null;
  const run = raw.key?.run as RunPart | null | undefined;
  return run !== null && run !== undefined && hasReplayStart(run) && run.frames.length > 1 ? run : null;
}

/** The concepts that have steps, in the order the step file first names them. */
function conceptsOf(raws: readonly RawStep[]): readonly string[] {
  return [...new Set(raws.map((raw) => raw.concept))];
}

/** The lesson of one concept of an island: its steps in the file's walk order. Throws for a concept with no steps. */
export function lessonOf(raws: readonly RawStep[], concept: string): Lesson {
  const own = raws.filter((raw) => raw.concept === concept);
  if (own.length === 0) throw new RangeError(`concept "${concept}" has no steps`);
  const pegs = own.map((raw): LessonPeg => ({ id: raw.id, kind: raw.kind }));
  const steps = own.map(stepOf);
  return { concept, hl: getConcept(concept as IbCode).hl, pegs, steps };
}

/** Every concept of an island with at least one step, by concept code: the lessons the island can show. */
export function lessonsOf(raws: readonly RawStep[]): Readonly<Record<string, Lesson>> {
  const out: Record<string, Lesson> = {};
  for (const concept of conceptsOf(raws)) {
    const lesson = lessonOf(raws, concept);
    if (lesson.steps.length > 0) out[concept] = lesson;
  }
  return out;
}
