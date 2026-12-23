"use client";
/**
 * One database task on the island (Archive Tower, AGENTS.md 5.7): a lesson step of any of the 6 kinds, or a challenge, on the
 * Foreman's kit with the picked look: the Tables sheet at the left, the query alone on the clipboard, the result slip under it.
 * The query runs in the browser (lib/ui/sqlEngine.ts); graded kinds run the reference on the same data and on 3 drawn copies,
 * and a pass is paid through the save exactly as the Java screens pay it (completeStep for a step, applyRun for a challenge).
 * Everything on the sheet and the slip is the engine's own answer; a stop or a dead engine is said in plain words, never a fake.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { CODE_AREA_CLASS, CodeLines, type CodeClipboardProps } from "@/components/screens/kit/CodeClipboard";
import { FILL_RIGHT_LINE, KIT_COPY, allTestsMatch, blankLine, blanksNote, ibTag as ibTagOf, islandKicker, nextTag, predictRightLine } from "@/components/screens/kit/copy";
import { tokenizeSql } from "@/components/screens/kit/highlight";
import { KitScreen } from "@/components/screens/kit/KitScreen";
import styles from "@/components/screens/kit/kit.module.css";
import { KIT_ISLAND_COPY, ofTotal } from "@/components/screens/kitIsland/copy";
import { usePanels, useSky } from "@/components/screens/kitIsland/KitIslandScreen";
import { usePublishFieldView } from "@/components/screens/useWorldInsets";
import { LessonCode, type BlankState } from "@/components/screens/lesson/LessonCode";
import { Choices, ResultLines, answerToneOf, type ResultLine } from "@/components/screens/lesson/LessonSheet";
import { useAnswerTone } from "@/components/ui/useAnswerTone";
import { cardHasTabs, ExplainCardBody } from "@/components/screens/explain/ExplainCardBody";
import { useSheetFocus } from "@/components/screens/explain/useSheetFocus";
import { cardHandedOn, handCardOn } from "@/lib/ui/explainCards";
import { useExplainCard } from "@/lib/ui/explainCardsContext";
import { KitEditor } from "@/lib/editor/KitEditor";
import { useSuggestSource } from "@/lib/editor/useSuggestSource";
import { requestMonaco } from "@/lib/editor/monacoLoad";
import { bumpSameRun, useSameRuns } from "@/lib/ui/sameRuns";
import { codeInNoteLine } from "@/lib/client/codeInNote";
import { SAME_CODE_LINE, withShowMeLine, type ShowMeProgress } from "@/lib/client/runNote";
import { hintLevelFor, maxHintFor, type ServerStepKind } from "@/lib/client/hintLevels";
import { unlockSolution } from "@/lib/game/progress";
import { act as saveAct } from "@/lib/ui/run/runKit";
import { useWords } from "@/lib/stores/words";
import type { SignTask } from "@/lib/ui/signs";
import { useFlyIn } from "@/lib/stores/flyIn";
import { useHelpTick, useStuck } from "@/lib/ui/useStuck";
import { topBar } from "@/lib/client/saveReadouts";
import { applyRun } from "@/lib/game/progress";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { completeStep, setCurrentStep } from "@/lib/game/steps";
import { sqlCrashResponse, sqlGradeResponse, sqlNotStartedResponse, sqlRunRequest, freshRunSeed } from "@/lib/runtimes/sql/progress";
import type { SqlResponse } from "@/lib/runtimes/sql/core.mjs";
import { requestCamera } from "@/lib/stores/cockpit";
import { selectMuted, selectSingleKeys, toggleMuted, useSettingsStore } from "@/lib/stores/settings";
import { codeFontFamily } from "@/lib/ui/fonts";
import { cx } from "@/lib/ui/cx";
import { useHintLadder } from "@/lib/ui/kit/hintLadder";
import { useClipboardFold } from "@/lib/ui/kit/useClipboardFold";
import { useScreenKeys } from "@/lib/ui/kit/useScreenKeys";
import { draftOf, keepDraft } from "@/lib/ui/kit/stepDrafts";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import type { ResultsExtras } from "@/components/screens/kit/ResultsSheet";
import { todayKey } from "@/lib/ui/practice/today";
import { goldMissing, goldState } from "@/lib/game/gold";
import { usePracticeStore } from "@/lib/stores/practice";
import { practiceContentOf } from "@/lib/ui/practice/content";
import { PracticeClosing, PracticeOffer } from "@/components/screens/practice/PracticeSheets";
import { PRACTICE_COPY } from "@/components/screens/practice/copy";
import type { PracticeMode } from "@/lib/ui/practice/mode";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import { useSaveSnapshot } from "@/lib/ui/saveHooks";
import { saveGate } from "@/lib/ui/saveStatus";
import type { LessonKind } from "@/lib/ui/lessonSteps";
import { gradeOnCopies, runOnVisible, type Reply } from "@/lib/ui/sqlEngine";
import { askLine, fixLines, type Ask, type Fix } from "@/lib/client/fixNote";
import { withWord } from "@/lib/ui/kit/fixState";
import { FixNote } from "@/components/screens/kit/FixNote";
import { repairFill } from "@/components/screens/lesson/lessonCheck";
import { planRepair, repairWord, sqlVocab } from "@/lib/ui/sqlRepair";
import { missingWord, type SqlChallengeDef, type SqlDatabaseDef, type SqlStep } from "@/lib/ui/sqlTask";
import { SQL_COPY, SQL_NOTE } from "./copy";
import { SqlSheet } from "./SqlSheet";
import { SqlSlipBody, slipCount } from "./SqlSlip";
import { useSqlBoard } from "./useSqlBoard";
import { useSqlInsets } from "./useSqlInsets";
import sql from "./sql.module.css";

const s = styles;
const BLANK = "________";
/** The engine's answers to a player's own text that stop before any comparison: they are not a wrong run. */
const COMPARED = new Set(["columns", "row-count", "rows", "order", "state", "no-select"]);

/** Wrong runs per task, for as long as the page is open (memory only, as the Java step session). */
const wrongRuns = new Map<string, number>();
/** What Bossy added to a step's wrong runs when the player stayed stuck (lib/ui/stuck.ts): kept per step while the page is open, never counted as wrong for the XP. */
const stuckAssists = new Map<string, number>();

export interface SqlWalk {
  readonly label: string;
  readonly pegs: readonly ("done" | "now" | "todo")[];
  readonly title: string;
  readonly onBack: (() => void) | null;
  readonly code: string;
  readonly hl: boolean;
  readonly onChallenge: (() => void) | null;
}

export interface SqlTaskScreenProps {
  readonly island: { readonly id: string; readonly name: string; readonly order: number };
  readonly database: SqlDatabaseDef;
  readonly id: string;
  readonly kind: LessonKind | "challenge";
  readonly goal: string;
  readonly step: SqlStep | null;
  readonly challenge: SqlChallengeDef | null;
  readonly walk: SqlWalk | null;
  /** A solved step: the plank's tag ("Next: Step 3 of 6") and where Next step goes. */
  readonly afterTag: string;
  readonly last: boolean;
  readonly advance: () => void;
  /** A passed challenge: Next challenge; null on the island's last. */
  readonly onNextChallenge: (() => void) | null;
  /** The lesson's concept code: its "Bossy explains" card belongs to it. */
  readonly concept: string;
  /** A lesson's first step: the card opens by itself, the first time. */
  readonly autoCard: boolean;
  /** The challenge's Lesson button: where "All steps" on the card goes; null when the topic has no lesson. */
  readonly onLesson: (() => void) | null;
  /** A practice question (lib/ui/practice/mode.ts): a right answer pays the practice card, not the step; the plank says Next question or Done; no place is kept. Omitted: a lesson or a challenge. */
  readonly practice?: PracticeMode | null;
  /** After a finished lesson: the "Quick practice" card waits for its Start or Later (SqlLessonScreen); omitted: none. */
  readonly offer?: { readonly topics: readonly string[]; readonly onStart: () => void; readonly onLater: () => void } | null;
}

interface Work {
  readonly picked: number | null;
  readonly struck: readonly number[];
  readonly values: readonly string[];
  readonly states: readonly BlankState[];
  readonly lines: readonly ResultLine[];
  /** The `lines` array of the last run that was not right, in a challenge (the same object while it still shows): it ends with what to do next, read live. */
  readonly notRightLines: readonly ResultLine[] | null;
  readonly solved: boolean;
  readonly answerShown: boolean;
  /** Fill: how far Bossy's own help has gone (lib/ui/stuck.ts): 1 the first open blank's line shown, 2 Show me open. */
  readonly helps: number;
  readonly busy: boolean;
  readonly runs: number;
  readonly played: boolean;
  readonly beat: number;
  readonly watched: boolean;
  readonly stopped: string | null;
  readonly resultsOpen: boolean;
  readonly passedXp: number | null;
  readonly passedCases: { readonly passed: number; readonly total: number } | null;
  /** The small typos Bossy repaired on the last run (shared form: positions in the repaired text; for a blank, `line` is its number); empty when none. Cleared by the next key press. */
  readonly fixes: readonly Fix[];
  /** 2 words fit a typo about equally: Bossy asks (positions in the typed text); null when not. */
  readonly ask: Ask | null;
}

/** The lines under the code: a beat's words, else the last result; a challenge's miss ends with the Show me line that is true now. */
function linesShown(beatSay: string | null, shown: readonly ResultLine[], notRight: readonly ResultLine[] | null, showMe: ShowMeProgress): readonly ResultLine[] {
  if (beatSay !== null) return [{ kind: "info", text: beatSay }];
  if (notRight === null || notRight !== shown) return shown;
  return shown.map((line, i) => (i === shown.length - 1 ? { ...line, text: withShowMeLine(line.text, showMe) } : line));
}

const lineOf = (text: string, index: number): number => text.slice(0, index).split("\n").length;
/**
 * The line a watch step lights at beat `beat`: where that beat's mark starts, but never above a line an earlier
 * beat already lit (a report may name FROM after JOIN; the light only moves down the query as the beats play).
 */
function litLineAt(query: string, beats: ReadonlyArray<{ readonly mark: string }>, beat: number): number {
  let line = 1;
  for (let i = 0; i <= beat; i += 1) line = Math.max(line, lineOf(query, Math.max(0, query.indexOf(beats[i]?.mark ?? ""))));
  return line;
}

function initialValues(step: SqlStep | null): string[] {
  if (step === null) return [];
  if (step.kind === "fill") return step.blanks.map(() => "");
  if (step.kind === "tweak") return [step.scaffold.slice(step.edit.start, step.edit.end)];
  return [];
}

function fresh(step: SqlStep | null): Work {
  const values = initialValues(step);
  return { picked: null, struck: [], values, states: values.map((): BlankState => "open"), lines: [], notRightLines: null, solved: false, answerShown: false, helps: 0, busy: false, runs: 0, played: false, beat: -1, watched: false, stopped: null, resultsOpen: false, passedXp: null, passedCases: null, fixes: [], ask: null };
}

function startText(step: SqlStep | null, challenge: SqlChallengeDef | null): string {
  // The notes stand first and the cursor starts on an empty line under them.
  const notes = challenge !== null ? challenge.starter : step !== null && (step.kind === "fix" || step.kind === "write") ? step.scaffold : "";
  return notes === "" || notes.endsWith("\n") ? notes : `${notes}\n`;
}

/** The word or sign a Tweak asks for: the reference's text at the place of the edit. */
function tweakToken(step: Extract<SqlStep, { kind: "tweak" }>): string {
  return step.reference.slice(step.edit.start, step.reference.length - (step.scaffold.length - step.edit.end));
}

/** What a database task asks to be typed, for the row of code signs (lib/ui/signs.ts). */
function signTaskOf(step: SqlStep | null, challenge: SqlChallengeDef | null): SignTask {
  if (challenge !== null) return { start: challenge.starter, finished: challenge.reference };
  if (step === null) return { start: "", finished: null };
  if (step.kind === "fill") return { start: "", finished: null, blanks: step.blanks.map((blank) => blank.accepted[0] ?? "") };
  if (step.kind === "tweak") return { start: "", finished: null, blanks: [tweakToken(step)] };
  if (step.kind === "fix" || step.kind === "write") return { start: step.scaffold, finished: step.reference, fix: step.kind === "fix" };
  return { start: "", finished: null };
}

export function SqlTaskScreen(props: SqlTaskScreenProps): ReactElement {
  const { island, database, id, kind, goal, step, challenge, walk, afterTag, last, advance, onNextChallenge, onLesson, concept, autoCard, practice = null, offer = null } = props;
  const getKit = useRunKitGetter();
  const reduced = useMotionPolicy() === "reduce";
  const mode = (step ?? challenge)?.mode ?? "read";
  const board = useSqlBoard(database, mode, reduced);
  const [work, setWork] = useState<Work>(() => fresh(step));
  const patch = useCallback((change: Partial<Work>): void => setWork((w) => ({ ...w, ...change })), []);
  const [text, setTextState] = useState<string>(() => draftOf(id) ?? startText(step, challenge));
  const setText = useCallback(
    (next: string): void => {
      keepDraft(id, next);
      setTextState(next);
    },
    [id],
  );
  const [wrongs, setWrongs] = useState<number>(() => wrongRuns.get(id) ?? 0);
  const bump = useCallback((): void => {
    const next = (wrongRuns.get(id) ?? 0) + 1;
    wrongRuns.set(id, next);
    setWrongs(next);
  }, [id]);
  const [assists, setAssists] = useState<number>(() => stuckAssists.get(id) ?? 0);
  const lastNotPassed = useRef<string | null>(null);
  const out = useRef(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const root = useRef<HTMLDivElement>(null);
  const panels = usePanels();
  const sky = useSky(panels);
  const muted = useSettingsStore(selectMuted);
  const singleKeys = useSettingsStore(selectSingleKeys);
  const fold = useClipboardFold({ busy: work.resultsOpen, root });
  useSqlInsets(root, fold.folded);
  usePublishFieldView(id);
  const gate = saveGate(useSaveSnapshot());
  const bar = topBar(gate.kind === "ready" ? gate.save : null);
  // The topic's "Bossy explains" card: by itself before the first step while it is not done, and whenever the Lesson button is pressed.
  const card = useExplainCard(concept);
  const [cardWanted, setCardWanted] = useState(false);
  const [cardSeen, setCardSeen] = useState(() => card !== null && cardHandedOn(card.topic));
  const record = step !== null && gate.kind === "ready" ? gate.save.steps.records[step.id] : undefined;
  const stepOpen = record === undefined || (!record.done && record.skipped === null);
  const cardUp = practice === null && offer === null && card !== null && (cardWanted || (autoCard && gate.kind !== "reading" && stepOpen && !cardSeen));
  const closeCard = useCallback((): void => {
    setCardWanted(false);
    setCardSeen(true);
  }, []);
  const allSteps = useMemo(() => (challenge !== null && onLesson !== null && card !== null ? () => { handCardOn(card.topic); onLesson(); } : null), [challenge, onLesson, card]);
  const graded = kind === "tweak" || kind === "fix" || kind === "write" || kind === "challenge";
  const hints: readonly string[] = challenge !== null ? challenge.hints : step !== null && "hints" in step ? step.hints : [];
  const hintLevel = challenge !== null ? hints.length : kind === "tweak" || kind === "fix" || kind === "write" ? hintLevelFor(kind as ServerStepKind, wrongs + assists) : 0;
  const ladder = useHintLadder(id, hints.length);
  // A challenge's Show me (founder 2026-12-22): not passed, every hint open, 2 not-right runs, typos included (the save's solutionUnlocked); it writes the reference query, and the pass that follows pays 1 XP.
  const challengeRecord = challenge !== null && gate.kind === "ready" ? gate.save.progress.objectives[challenge.id] : undefined;
  const canShowMeChallenge = challenge !== null && challengeRecord?.solutionUnlocked === true && challengeRecord.status !== "passed" && ladder.open >= hints.length && !work.busy && !work.solved && !work.resultsOpen;
  const canShowMe = challenge === null && (kind === "tweak" || kind === "fix" || kind === "write") && wrongs + assists >= 2 && !work.solved;

  // Bossy helps by himself (owner pick 2026-12-23, lib/ui/stuck.ts): after 2 wrong runs or 2 quiet minutes the next hint opens on the note;
  // after the last one Show me opens and glows. A challenge writes the opening to the save; a step adds an assist to its own count.
  const wordsOpen = useWords((state) => state.open);
  const flySign = useFlyIn((state) => state.sign !== null);
  const [noteSeenFor, setNoteSeenFor] = useState<string | null>(null);
  if ((panels.hintOpen || ladder.open > 1) && noteSeenFor !== id) setNoteSeenFor(id);
  const stepKind: ServerStepKind | null = kind === "tweak" || kind === "fix" || kind === "write" ? kind : null;
  const hintMax: number = challenge !== null ? hints.length : stepKind === null ? 0 : Math.min(hints.length, maxHintFor(stepKind));
  const helpTick = useHelpTick(panels.hintOpen, ladder.open);
  const { openHint } = panels;
  const { next: nextHint } = ladder;
  /** Adds the assists a step needs for hint `level` (or for Show me, level 0): the count that earns it, less what is earned. */
  const assistTo = (level: number): void => {
    const needed = level === 0 ? 2 : kind === "tweak" ? level + 1 : level;
    const add = Math.max(0, needed - (wrongs + assists));
    if (add === 0) return;
    stuckAssists.set(id, assists + add);
    setAssists(assists + add);
  };
  const sameRuns = useSameRuns(id);
  const notRightNow = (challenge !== null ? (challengeRecord?.notRightRuns ?? 0) : wrongs) + sameRuns;
  // A Fill has no hints: the line of the first blank that is not right shows (no wrong try), then Show me opens and glows; a solved, done or
  // read-only step never offers it. The blanks are judged by the accepted words here, as the lines under a failed run do.
  const fillStep = step !== null && step.kind === "fill" ? step : null;
  const fillHelpable = fillStep !== null && fillStep.blanks.length > 0 && !work.solved && (practice !== null || record?.done !== true);
  const fillShowMeOpen = fillHelpable && !work.busy && (wrongs >= 2 || work.helps >= 2);
  const blankRight = (i: number): boolean => fillStep !== null && fillStep.blanks[i]?.accepted.some((form) => form.toLowerCase() === (work.values[i] ?? "").trim().toLowerCase()) === true;
  useStuck({
    taskKey: id,
    wrongRuns: notRightNow,
    quiet: (hintMax > 0 || fillHelpable) && gate.kind === "ready" && !work.busy && !work.solved && !work.resultsOpen && challengeRecord?.status !== "passed" && !cardUp && offer === null && !wordsOpen && !panels.skyOpen && !flySign,
    helpTick,
    onHelp: () => {
      if (fillStep !== null) {
        if (!fillHelpable) return;
        if (wrongs >= 1 || work.helps >= 1) return void patch({ helps: 2 });
        const at = fillStep.blanks.findIndex((_, i) => !blankRight(i));
        const blank = fillStep.blanks[at];
        if (blank === undefined) return void patch({ helps: 2 });
        patch({ helps: 1, lines: [{ kind: "bad", text: blankLine(at + 1, (work.values[at] ?? "").trim(), blank.otherwise) }] });
        return;
      }
      if (noteSeenFor !== id) {
        if (challenge === null && hintLevel < 1) assistTo(1);
        openHint();
      } else if (ladder.open < hintMax) {
        if (challenge === null && hintLevel <= ladder.open) assistTo(ladder.open + 1);
        nextHint();
        openHint();
      } else if (challenge === null) assistTo(0);
      else if (challengeRecord?.solutionUnlocked !== true) {
        const kit = getKit();
        saveAct(kit.saveStore, (save) => unlockSolution(save, kit.registry, challenge.id, Date.now()));
      }
    },
  });
  const showMeGlows = ladder.open >= hintMax;

  /** The query that runs: the typed text, or the step's text with the player's words in it. */
  const queryNow = useMemo((): string => {
    if (step === null) return text;
    if (step.kind === "watch" || step.kind === "predict") return step.query;
    if (step.kind === "fill") {
      let at = 0;
      return step.query.replace(/_{8}/g, () => (work.values[at++] ?? "").trim());
    }
    if (step.kind === "tweak") return step.scaffold.slice(0, step.edit.start) + (work.values[0] ?? "").trim() + step.scaffold.slice(step.edit.end);
    return text;
  }, [step, text, work.values]);

  const pay = useCallback(
    (tries: number, answerShown: boolean): number => {
      if (step === null) return 0;
      // A practice question pays the practice card (6 XP) and moves its topic on; it never touches the step's own record.
      if (practice !== null) return answerShown ? 0 : practice.onAnswered(tries === 1);
      let xp = 0;
      getKit().saveStore.update((save) => {
        const outcome = completeStep(save, { stepId: step.id, kind: step.kind, solvedOnTry: tries, answerShown }, Date.now(), -new Date().getTimezoneOffset());
        if (!outcome.ok) return save;
        xp = outcome.value.xp;
        return outcome.value.save;
      });
      return xp;
    },
    [getKit, practice, step],
  );

  /** Waits for the engine's answer; a stop or a dead engine ends here in words, never as a result. */
  const asked = useCallback(
    async (ask: () => Promise<Reply>): Promise<SqlResponse | null> => {
      out.current = true;
      patch({ busy: true, stopped: null, lines: [] });
      const reply = await ask();
      out.current = false;
      if (!live.current) return null;
      if (reply.kind !== "reply") {
        patch({ busy: false, stopped: reply.message, lines: [{ kind: "bad", text: reply.message }], runs: work.runs + 1 });
        return null;
      }
      return reply.response;
    },
    [patch, work.runs],
  );

  /** Run (or Check) on the kinds that run the query for its truth: Watch, Predict, Fill. */
  const showTruth = useCallback(
    async (win: "none" | "step"): Promise<boolean> => {
      const response = await asked(() => runOnVisible(database, mode, queryNow));
      if (response === null) return false;
      if (!response.ok) {
        patch({ busy: false, lines: [{ kind: "bad", text: response.error.message }], runs: work.runs + 1 });
        return false;
      }
      await board.present(response, win);
      return live.current;
    },
    [asked, board, database, mode, patch, queryNow, work.runs],
  );

  const grade = useCallback(async (): Promise<void> => {
    const def = challenge ?? (step !== null && (step.kind === "tweak" || step.kind === "fix" || step.kind === "write" || step.kind === "fill") ? step : null);
    if (def === null) return;
    if (step !== null && step.kind === "tweak") {
      const typed = (work.values[0] ?? "").trim();
      if (/\s/.test(typed) && !/^'.*'$/.test(typed)) {
        patch({ lines: [{ kind: "bad", text: KIT_COPY.oneToken }], runs: work.runs + 1 });
        return;
      }
    }
    if (lastNotPassed.current === queryNow) {
      bumpSameRun(id);
      patch({ lines: [{ kind: "bad", text: SAME_CODE_LINE }], runs: work.runs + 1 });
      return;
    }
    const seed = freshRunSeed();
    let ranQuery = queryNow;
    let response = await asked(() => gradeOnCopies(database, mode, def.reference, def.orderBy, queryNow, seed));
    // A small typo (autocorrect): when the text cannot run, Bossy repairs it, runs it, and says so. All or nothing: the repair stands only when the repaired text runs.
    let fixes: readonly Fix[] = [];
    let ask: Ask | null = null;
    let repairedValues: readonly string[] | null = null;
    if (response !== null && response.ok && "passed" in response && !response.passed && response.failure !== null && !COMPARED.has(response.failure.code) && response.failure.code !== "empty") {
      const gradeText = (query: string): Promise<SqlResponse | null> => asked(() => gradeOnCopies(database, mode, def.reference, def.orderBy, query, seed));
      const ran = (r: SqlResponse | null): r is SqlResponse => r !== null && r.ok && "passed" in r && (r.passed || r.failure === null || COMPARED.has(r.failure.code));
      const vocab = sqlVocab(database, [goal, challenge !== null ? challenge.starter : "", step !== null && "scaffold" in step ? step.scaffold : "", step !== null && step.kind === "fill" ? step.query.replace(/_{8}/g, " ") : ""]);
      if (step !== null && step.kind === "fill") {
        const repair = repairFill(step.blanks.map((blank) => ({ accepted: blank.accepted, wrong: [], otherwise: blank.otherwise })), work.values, step.query, "query.sql", true);
        if (repair !== null && repair.ask !== null) ask = repair.ask;
        else if (repair !== null) {
          let at = 0;
          const next = step.query.replace(/_{8}/g, () => (repair.values[at++] ?? "").trim());
          const again = await gradeText(next);
          if (ran(again)) {
            response = again;
            ranQuery = next;
            fixes = repair.fixes;
            repairedValues = repair.values;
          }
        }
      } else if (step !== null && step.kind === "tweak") {
        const typed = (work.values[0] ?? "").trim();
        const decision = repairWord(typed, vocab, step.scaffold.slice(step.edit.start, step.edit.end));
        if (decision.kind === "ask") ask = { file: "query.sql", line: 1, col: 1, endCol: typed.length + 1, from: typed, options: [decision.options[0], decision.options[1]] };
        else if (decision.kind === "fix") {
          const next = step.scaffold.slice(0, step.edit.start) + decision.to + step.scaffold.slice(step.edit.end);
          const again = await gradeText(next);
          if (ran(again)) {
            response = again;
            ranQuery = next;
            fixes = [{ file: "query.sql", line: 1, col: 1, endCol: decision.to.length + 1, from: typed, to: decision.to }];
            repairedValues = [decision.to];
          }
        }
      } else {
        const plan = planRepair(queryNow, mode, vocab, "query.sql");
        ask = plan.ask;
        for (const variant of plan.variants) {
          const again = await gradeText(variant.query);
          if (!ran(again)) continue;
          response = again;
          ranQuery = variant.query;
          fixes = variant.fixes;
          break;
        }
      }
      if (!live.current) return;
      if (fixes.length > 0) {
        if (repairedValues !== null) patch({ values: [...repairedValues] });
        else setText(ranQuery);
      }
    }
    // The repair and the question are said by the FixNote under the code (a paper box), never as graded lines.
    const notes: readonly ResultLine[] = [];
    if (response === null) {
      if (challenge !== null && live.current) getKit().saveStore.update((save) => applyRun(save, catalogRegistry, sqlRunRequest(challenge.id, queryNow), sqlCrashResponse(challenge.id, "time_limit"), Date.now(), -new Date().getTimezoneOffset()).save);
      return;
    }
    if (!response.ok || !("passed" in response)) throw new Error("the database engine answered a grade with something else");
    // A challenge may need a word: all tests match but the word is missing, so it is not a pass.
    const lacks = response.passed && challenge !== null ? missingWord(ranQuery, challenge.needs) : null;
    if (lacks !== null) {
      await board.present({ ...response, passed: false }, "none");
      if (!live.current) return;
      lastNotPassed.current = ranQuery;
      bump();
      const missing: readonly ResultLine[] = [{ kind: "bad", text: SQL_COPY.needsWord(lacks) }];
      patch({ busy: false, runs: work.runs + 1, fixes, ask, lines: missing, notRightLines: challenge !== null ? missing : null });
      return;
    }
    const stuck = response.failure !== null && !COMPARED.has(response.failure.code);
    await board.present(response, response.passed ? (challenge !== null ? "challenge" : "step") : "none");
    if (!live.current) return;
    if (response.passed) {
      lastNotPassed.current = null;
      if (challenge !== null) {
        let xp: number | null = null;
        getKit().saveStore.update((save) => {
          const result = applyRun(save, catalogRegistry, sqlRunRequest(challenge.id, ranQuery), sqlGradeResponse(challenge.id, ranQuery, seed, response), Date.now(), -new Date().getTimezoneOffset());
          if (result.change.kind === "pass") xp = result.change.xp;
          return result.save;
        });
        patch({ busy: false, solved: true, runs: work.runs + 1, fixes, ask, lines: notes, resultsOpen: true, passedXp: xp, passedCases: response.cases });
      } else {
        const xp = pay(wrongs + 1, false);
        patch({ busy: false, solved: true, runs: work.runs + 1, fixes, ask, lines: [...notes, { kind: "ok", text: step !== null && step.kind === "fill" ? FILL_RIGHT_LINE : allTestsMatch(response.cases.total), xp }], ...(step !== null && step.kind === "fill" ? { states: step.blanks.map((): BlankState => "ok") } : {}) });
      }
      return;
    }
    const failed = response.failure?.message ?? "";
    // A query typed behind the -- of a note never ran: said first, and in place of "The box is empty", which is not what the player sees.
    const inNote = codeInNoteLine(ranQuery, startText(step, challenge), SQL_NOTE);
    const message = inNote === null ? failed : response.failure?.code === "empty" ? inNote : `${inNote} ${failed}`;
    // A wrong run counts. So does a typo that could not be repaired, in a challenge (owner: "Typos count too"); an empty box never does.
    // Asking which of 2 words was meant is not a wrong try and not a typo run: nothing is counted and the text may run again.
    if (ask === null && (!stuck || (challenge !== null && response.failure?.code !== "empty"))) {
      lastNotPassed.current = ranQuery;
      bump();
      if (challenge !== null) getKit().saveStore.update((save) => applyRun(save, catalogRegistry, sqlRunRequest(challenge.id, ranQuery), stuck ? sqlNotStartedResponse(challenge.id) : sqlGradeResponse(challenge.id, ranQuery, seed, response), Date.now(), -new Date().getTimezoneOffset()).save);
    }
    if (step !== null && step.kind === "fill") {
      // The run decides; the accepted words and their "otherwise" lines only explain a run that failed.
      const values = repairedValues ?? work.values;
      const states = step.blanks.map((blank, i): BlankState => (blank.accepted.some((form) => form.toLowerCase() === (values[i] ?? "").trim().toLowerCase()) ? "ok" : "bad"));
      const wrong = states.flatMap((state, i) => (state === "ok" ? [] : [{ kind: "bad" as const, text: blankLine(i + 1, (values[i] ?? "").trim(), step.blanks[i]?.otherwise ?? "") }]));
      practice?.onWrong();
      patch({ busy: false, runs: work.runs + 1, states, fixes, ask, lines: [...notes, ...(wrong.length > 0 ? wrong : [{ kind: "bad" as const, text: message }])] });
      return;
    }
    const miss: readonly ResultLine[] = [{ kind: "bad", text: message }];
    patch({ busy: false, runs: work.runs + 1, fixes, ask, lines: miss, notRightLines: challenge !== null ? miss : null });
  }, [asked, goal, id, setText, board, bump, challenge, database, getKit, mode, patch, pay, practice, queryNow, step, work.runs, work.values, wrongs]);

  // A press on one of the 2 words puts it in (the blank, or the typed query) and grades at once; the text is in before the grade reads it.
  const blankKind = step !== null && (step.kind === "fill" || step.kind === "tweak");
  const runAfterPick = useRef(false);
  const pickWord = useCallback(
    (word: string): void => {
      const asking = work.ask;
      if (asking === null) return;
      runAfterPick.current = true;
      if (blankKind) patch({ values: work.values.map((value, k) => (k === asking.line - 1 ? word : value)), fixes: [], ask: null });
      else {
        setText(withWord(text, asking, word));
        patch({ fixes: [], ask: null });
      }
    },
    [blankKind, patch, setText, text, work.ask, work.values],
  );
  // Watch: each beat lights its part of the query, one after the other; when the last has been lit the query runs.
  const beats = step !== null && step.kind === "watch" ? step.beats : [];
  useEffect(() => {
    if (step === null || step.kind !== "watch" || !work.played || work.watched || work.busy) return undefined;
    if (work.beat >= beats.length) return undefined;
    const timer = window.setTimeout(() => setWork((w) => ({ ...w, beat: w.beat + 1 })), work.beat < 0 ? 0 : 1600);
    return () => window.clearTimeout(timer);
  }, [step, work.played, work.watched, work.busy, work.beat, beats.length]);
  const truthStarted = useRef(false);
  useEffect(() => {
    if (step === null || step.kind !== "watch" || work.beat < beats.length || work.watched || truthStarted.current || !board.ready) return;
    truthStarted.current = true;
    void showTruth("none").then((ok) => {
      if (ok && live.current) patch({ busy: false, watched: true, runs: work.runs + 1, lines: [{ kind: "info", text: KIT_COPY.allLinesRan }] });
    });
  }, [step, work.beat, work.watched, beats.length, board.ready, showTruth, patch, work.runs]);

  const onPlank = useCallback((): void => {
    if (out.current || !board.ready) return;
    if (work.resultsOpen) return;
    if (work.solved && challenge === null) return advance();
    if (step !== null && step.kind === "watch") {
      if (!work.played) return patch({ played: true, beat: -1 });
      if (work.watched) {
        pay(1, false);
        advance();
      }
      return;
    }
    if (step !== null && step.kind === "predict") {
      if (work.picked === null) return;
      const choice = step.question.choices[work.picked];
      if (choice === undefined) return;
      if (choice.value === step.answer) {
        void showTruth("step").then((ok) => {
          if (!ok || !live.current) return;
          const xp = pay(work.struck.length + 1, false);
          patch({ busy: false, solved: true, runs: work.runs + 1, lines: [{ kind: "ok", text: predictRightLine(choice.text), xp }] });
        });
      } else {
        practice?.onWrong();
        patch({ picked: null, struck: [...work.struck, work.picked], lines: [...work.lines, { kind: "bad", text: `${choice.text} ${choice.slip ?? ""}`.trim() }], runs: work.runs + 1 });
      }
      return;
    }
    if (step !== null && step.kind === "fill") return void grade();
    if (graded) void grade();
  }, [advance, board.ready, challenge, graded, grade, pay, patch, practice, showTruth, step, work]);

  const showMeChallenge = useCallback((): void => {
    if (challenge === null) return;
    const result = getKit().viewSolution(challenge.id);
    if (!result.ok) throw new Error(`Show me was refused for "${challenge.id}": ${result.reason}`);
    setText(challenge.reference);
  }, [challenge, getKit, setText]);

  const showMe = useCallback((): void => {
    if (step === null || step.kind === "watch" || step.kind === "predict" || step.kind === "fill") return;
    const reference = step.reference;
    if (step.kind === "tweak") {
      const token = tweakToken(step);
      patch({ values: [token], states: ["ok"] });
    } else setText(reference);
    pay(wrongs + 1, true);
    patch({ solved: true, answerShown: true, lines: [], stopped: null });
    void runOnVisible(database, mode, reference).then((reply) => {
      if (reply.kind === "reply" && live.current) void board.present(reply.response, "none");
    });
  }, [board, database, mode, patch, pay, setText, step, wrongs]);

  /**
   * Fill's Show me (owner order 2026-12-23): the first accepted word goes into every blank that is not right yet, a blank the player had
   * right stays as typed, and the step is solved as after Show me in a Tweak, Fix or Write: 1 XP, the walk goes on. A practice question
   * counts it as not known, exactly as a wrong try does.
   */
  const showMeFill = useCallback((): void => {
    if (step === null || step.kind !== "fill") return;
    const values = step.blanks.map((blank, i) => (blank.accepted.some((form) => form.toLowerCase() === (work.values[i] ?? "").trim().toLowerCase()) ? (work.values[i] ?? "") : (blank.accepted[0] ?? "")));
    pay(wrongs + 1, true);
    practice?.onWrong();
    patch({ values, states: values.map((): BlankState => "ok"), solved: true, answerShown: true, lines: [], fixes: [], ask: null, stopped: null, helps: 2 });
    void runOnVisible(database, mode, step.reference).then((reply) => {
      if (reply.kind === "reply" && live.current) void board.present(reply.response, "none");
    });
  }, [board, database, mode, patch, pay, practice, step, work.values, wrongs]);

  useSheetFocus(root, cardUp ? "card" : null);
  useEffect(() => {
    if (!cardUp) return undefined;
    fold.setByPlayer(false);
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || panels.hintOpen || panels.skyOpen) return;
      event.preventDefault();
      closeCard();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a card that opens unfolds the clipboard once
  }, [cardUp, closeCard, panels.hintOpen, panels.skyOpen]);

  useScreenKeys(
    { letters: singleKeys, blocked: false, hasHint: hintLevel > 0, popoverOpen: panels.skyOpen || panels.hintOpen, resultsOpen: work.resultsOpen, canRun: cardUp || !work.busy },
    { onRun: cardUp ? closeCard : onPlank, onClosePopover: panels.closePopovers, onCloseResults: () => patch({ resultsOpen: false }), onMute: toggleMuted, onToggleHint: panels.toggleHint, onFoldClipboard: fold.toggleByPlayer, onResetView: () => requestCamera("reset") },
  );
  useEffect(() => panels.closePopovers, [id]); // eslint-disable-line react-hooks/exhaustive-deps -- the hint note closes when the task changes

  const litLine = step !== null && step.kind === "watch" && work.played && work.beat >= 0 && work.beat < beats.length ? litLineAt(step.query, beats, work.beat) : null;
  const beatSay = step !== null && step.kind === "watch" && work.played && work.beat >= 0 && work.beat < beats.length ? (beats[work.beat]?.say ?? null) : null;
  const how =
    step === null
      ? null
      : step.kind === "watch"
        ? work.played
          ? null
          : SQL_COPY.watchHow
        : step.kind === "predict"
          ? KIT_COPY.predictHow
          : step.kind === "fill"
            ? KIT_COPY.fillHow
            : step.kind === "tweak"
              ? KIT_COPY.tweakHow
              : step.kind === "fix"
                ? KIT_COPY.fixHow
                : SQL_COPY.writeHow;
  const reason = work.runs > 0 || work.solved ? null : how;
  // After a run that was not right, a challenge's note ends with what to do next: true now, so read from the live hints and save.
  // After a run that was not right, a challenge's note ends with what to do next: true now, so read from the live hints and save.
  const hintsClosed = ladder.open < hints.length;
  const notRightRuns = challengeRecord?.notRightRuns ?? 0;
  const unlocked = challengeRecord?.solutionUnlocked === true && challengeRecord.status !== "passed";
  const lines = useMemo(
    () => linesShown(beatSay, work.lines, work.notRightLines, { hintsClosed, answerReady: true, notRightRuns, unlocked }),
    [beatSay, work.lines, work.notRightLines, hintsClosed, notRightRuns, unlocked],
  );
  useAnswerTone(answerToneOf(lines), work.runs + work.lines.length, id);
  const needsPick = step !== null && step.kind === "predict" && !work.solved && work.picked === null;
  const needsFill = step !== null && step.kind === "fill" && !work.solved && work.values.some((value) => value.trim() === "");
  const watching = step !== null && step.kind === "watch" && work.played && !work.watched;
  const done = challenge === null && (work.solved || work.watched);
  const label = challenge !== null ? (work.resultsOpen ? KIT_COPY.run : KIT_COPY.run) : work.solved ? (practice !== null ? (practice.last ? PRACTICE_COPY.done : PRACTICE_COPY.next) : last ? KIT_COPY.challenge : KIT_COPY.nextStep) : step !== null && step.kind === "watch" ? (work.watched ? KIT_COPY.gotIt : KIT_COPY.run) : step !== null && (step.kind === "predict" || step.kind === "fill") ? KIT_COPY.check : KIT_COPY.run;

  const editable = challenge !== null || (step !== null && (step.kind === "fix" || step.kind === "write"));
  const locked = work.busy || (work.solved && challenge === null);
  const codeText = step !== null && step.kind === "fill" ? step.query : step !== null && step.kind === "tweak" ? step.scaffold.slice(0, step.edit.start) + BLANK + step.scaffold.slice(step.edit.end) : step !== null && (step.kind === "watch" || step.kind === "predict") ? step.query : text;
  const blankDefs = step !== null && step.kind === "fill" ? step.blanks.map((b) => ({ accepted: b.accepted, wrong: [], otherwise: b.otherwise })) : step !== null && step.kind === "tweak" ? [{ accepted: [step.scaffold.slice(step.edit.start, step.edit.end)], wrong: [], otherwise: "" }] : null;
  const blankCount = blankDefs === null ? 0 : blankDefs.length;
  const symptom = step !== null && step.kind === "fix" && !work.solved && work.runs === 0 ? step.symptom : null;

  useEffect(() => {
    if (!runAfterPick.current) return;
    runAfterPick.current = false;
    onPlank();
  }, [queryNow, onPlank]);

  // The suggestion list: the SQL words met so far and this task's tables and columns.
  const diagram = step !== null ? step.diagram : (challenge?.diagram ?? null);
  const taskNames = useMemo(() => (diagram === null ? [] : diagram.tables.flatMap((table) => [table.name, ...table.columns.map((column) => column.name)])), [diagram]);
  const suggestSource = useSuggestSource({ taskId: id, language: "sql", given: [codeText], names: taskNames });
  const signsTask = useMemo(() => signTaskOf(step, challenge), [step, challenge]);
  const code: CodeClipboardProps = {
    fileName: SQL_COPY.fileName,
    tag: null,
    code: codeText,
    status: { text: KIT_ISLAND_COPY.statusReady, kind: "idle" },
    folded: fold.folded,
    onFoldChange: fold.setByPlayer,
    headNote: step !== null && step.kind === "fill" ? blanksNote(blankCount) : step !== null && (step.kind === "watch" || step.kind === "predict") ? KIT_COPY.readOnly : null,
    fileTabs: null,
    editor: editable ? (
      <KitEditor
        code={text}
        fileName={SQL_COPY.fileName}
        onChange={(next) => {
          setText(next);
          if (work.fixes.length > 0 || work.ask !== null) patch({ fixes: [], ask: null });
        }}
        diagnostics={[]}
        label={SQL_COPY.editorLabel}
        readOnly={locked}
        fontFamily={codeFontFamily}
        fallback={<CodeLines code={text} marked={[]} hanging={false} tokenize={tokenizeSql} label={SQL_COPY.codeLabel} fixMarks={work.fixes} />}
        className={CODE_AREA_CLASS}
        markedLine={null}
        fixMarks={work.fixes.map((fix) => ({ line: fix.line, col: fix.col, endCol: fix.endCol }))}
        documentKey={id}
        language="sql"
        caretAtEnd
        suggest={suggestSource}
      />
    ) : (
      <LessonCode
        fileName={SQL_COPY.fileName}
        code={codeText}
        litLine={litLine}
        tokenize={tokenizeSql}
        hangBy={2}
        blanks={
          blankDefs === null
            ? null
            : {
                base: 0,
                defs: blankDefs,
                values: work.values,
                states: work.states,
                locked: work.solved,
                attention: !work.solved,
                onChange: (i, value) => patch({ values: work.values.map((v, k) => (k === i ? value : v)), states: work.states.map((st, k) => (k === i ? "open" : st)), fixes: [], ask: null }),
                fixed: work.fixes.map((fix) => fix.line),
                onEnter: onPlank,
              }
        }
      />
    ),
    below:
      step !== null && step.kind === "predict" ? (
        <Choices question={step.question.text} choices={step.question.choices.map((c) => ({ text: c.text, slip: c.slip ?? null }))} picked={work.picked} struck={work.struck} right={work.solved ? step.question.choices.findIndex((c) => c.value === step.answer) : null} attention={!work.solved && work.picked === null} onPick={(i) => patch({ picked: i })} />
      ) : symptom !== null ? (
        <div className={s["lesson-below"]} data-kit-part="symptom">
          <p>
            <b>{KIT_COPY.whatHappensNow}</b> {symptom}
          </p>
        </div>
      ) : null,
    // The row of code signs (lib/ui/signs.ts): a challenge and Tweak, Fix, Write and Fill steps while open; never on a card, the results paper or a solved task.
    signs:
      (!editable && !blankKind) || work.solved || work.resultsOpen || cardUp || (challenge === null && (step === null || step.kind === "watch" || step.kind === "predict"))
        ? null
        : { task: signsTask, language: "sql", disabled: work.busy },
    foot: (
      <>
        <FixNote lines={fixLines(work.fixes, blankKind ? "blank" : "line")} ask={work.ask === null ? null : { text: askLine(work.ask, blankKind ? "blank" : "line"), options: work.ask.options }} onPick={pickWord} />
        <ResultLines lines={lines} reason={reason} />
        {board.line !== null && work.runs > 0 && !work.busy && (
          <p className={sql.line} data-kit-part="sqlLine">
            {board.line}
          </p>
        )}
        {!board.ready && board.sheet.kind !== "failed" && (
          <p className={sql.line} role="status">
            {SQL_COPY.waitEngine}
          </p>
        )}
        {work.stopped !== null && (
          <div className={s["show-me-row"]}>
            <button type="button" className={cx(s.mini)} onClick={onPlank}>
              <span>{SQL_COPY.tryAgain}</span>
            </button>
          </div>
        )}
        {challenge !== null && (
          <p className={s["sr-only"]} role="status" aria-live="polite" data-kit-part="showMeOpenAnnounce">
            {canShowMeChallenge ? KIT_COPY.showMeOpenChallenge : ""}
          </p>
        )}
        {canShowMeChallenge && (
          <div className={s["show-me-row"]}>
            <button type="button" className={cx(s.mini, s["show-me"])} data-attention="true" onClick={showMeChallenge}>
              <span>{KIT_COPY.showMe}</span>
            </button>
            <p className={s["step-note"]} aria-hidden="true" data-kit-part="showMeOpenNote">
              {KIT_COPY.showMeOpenChallenge}
            </p>
          </div>
        )}
        {fillHelpable && (
          <p className={s["sr-only"]} role="status" aria-live="polite" data-kit-part="showMeOpenAnnounce">
            {fillShowMeOpen ? KIT_COPY.showMeOpen : ""}
          </p>
        )}
        {fillShowMeOpen && (
          <div className={s["show-me-row"]}>
            <button type="button" className={cx(s.mini, s["show-me"])} data-attention="true" onClick={showMeFill}>
              <span>{KIT_COPY.showMe}</span>
            </button>
            <p className={s["step-note"]} aria-hidden="true" data-kit-part="showMeOpenNote">
              {KIT_COPY.showMeOpen}
            </p>
          </div>
        )}
        {canShowMe && (
          <div className={s["show-me-row"]}>
            <button type="button" className={cx(s.mini, s["show-me"])} data-attention={showMeGlows ? "true" : undefined} onClick={showMe}>
              <span>{KIT_COPY.showMe}</span>
            </button>
          </div>
        )}
      </>
    ),
    printout: board.slip === null ? null : { lines: [], truncated: false, detail: null, expanded: true, onToggle: () => undefined, slip: { title: SQL_COPY.result, count: slipCount(board.slip), body: <SqlSlipBody result={board.slip} /> } },
    onReach: editable ? requestMonaco : undefined,
    paperKey: id,
    resultTick: work.runs + work.lines.length,
    sheet:
      practice !== null && practice.closing
        ? { title: PRACTICE_COPY.title, tabs: false, body: <PracticeClosing /> }
        : offer !== null
          ? { title: PRACTICE_COPY.title, tabs: false, body: <PracticeOffer topics={offer.topics} onStart={offer.onStart} onLater={offer.onLater} /> }
          : cardUp && card !== null ? { title: card.title, tabs: cardHasTabs(card.topic, challenge?.id ?? null), body: <ExplainCardBody key={challenge?.id ?? step?.id} card={card} onAllSteps={allSteps} taskId={challenge?.id ?? null} /> } : null,
  };

  // "Go for gold" on a database challenge's paper: after a clean pass, the topic's 2 practice questions (the rule is lib/game/gold.ts, the same for every topic).
  const goldExtras = useMemo((): ResultsExtras | null => {
    if (challenge === null || gate.kind !== "ready") return null;
    const questions = practiceContentOf(catalogRegistry).practiceOf(concept);
    const state = goldState(gate.save, concept, todayKey());
    if (questions.length !== 2 || (state !== "ready" && state !== "tomorrow")) return null;
    return {
      best: null,
      rightRow: 0,
      bar: null,
      mastered: [],
      gold: {
        quiet: state === "tomorrow",
        onGo: (): void => {
          const cards = goldMissing(gate.save, concept).map((kind) => ({ concept, kind, step: kind === "predict-2" ? questions[0] : questions[1], filler: false, tries: 0 }));
          usePracticeStore.getState().start(cards, "lesson", concept);
        },
      },
    };
  }, [challenge, gate, concept]);

  const objective = {
    objective: goal,
    hints,
    hintsOpen: ladder.open,
    hintsUnlocked: challenge !== null ? undefined : hintLevel,
    onNextHint: ladder.next,
    hintOpen: panels.hintOpen,
    onHintToggle: panels.toggleHint,
    walk: walk === null ? undefined : { label: walk.label, pegs: walk.pegs, title: walk.title, onBack: walk.onBack, ibTag: ibTagOf(walk.code, walk.hl), onChallenge: walk.onChallenge, onLesson: card === null ? undefined : () => setCardWanted(true) },
    onLesson: walk !== null || card === null ? null : () => setCardWanted(true),
  };

  return (
    <div ref={root} className={sql.task} data-kit-island={island.id} data-sql-task={id}>
      <KitScreen
        island={{ id: island.id, kicker: islandKicker(island.order), name: island.name }}
        objective={objective}
        level={bar === null ? null : { level: bar.level, xp: bar.into, xpForNext: bar.needed }}
        coins={bar === null ? null : bar.coins}
        crops={null}
        sky={sky}
        sound={{ muted, onToggle: toggleMuted }}
        code={code}
        run={
          practice !== null && practice.closing
            ? { state: "idle", disabled: false, label: PRACTICE_COPY.back, phase: null, tagged: false, onRun: practice.onEnd }
            : offer !== null
              ? { state: "idle", disabled: false, label: PRACTICE_COPY.start, phase: null, tagged: false, onRun: offer.onStart }
              : cardUp
                ? { state: "idle", disabled: false, label: KIT_COPY.gotIt, phase: null, tagged: false, onRun: closeCard }
                : { state: work.busy ? "running" : "idle", disabled: !board.ready || needsPick || needsFill || watching || work.busy, label, phase: done && practice === null ? nextTag(afterTag) : null, tagged: done && practice === null, onRun: onPlank }
        }
        results={{
          open: work.resultsOpen,
          rows: work.passedCases === null ? [] : [{ label: KIT_ISLAND_COPY.hiddenTests, value: ofTotal(work.passedCases.passed, work.passedCases.total) }],
          xp: work.passedXp,
          extras: goldExtras,
          next: onNextChallenge === null ? null : { label: KIT_ISLAND_COPY.nextChallenge, onNext: onNextChallenge },
          againDisabled: work.busy,
          onAgain: () => {
            patch({ resultsOpen: false, solved: false });
            void grade();
          },
          onClose: () => patch({ resultsOpen: false }),
        }}
        view={{ onTour: () => requestCamera("tour"), onReset: () => requestCamera("reset") }}
        veil={null}
        board={null}
      >
        {/* The same way on as in a Java challenge (KitIslandScreen.tsx). */}
        {challenge !== null && challengeRecord?.status === "passed" && onNextChallenge !== null && offer === null && !cardUp && !work.busy && !work.resultsOpen && (
          <button type="button" className={cx(s["menu-tag"], s["side-plank"], s["next-plank"])} data-kit-part="nextPlank" onClick={onNextChallenge}>
            {KIT_ISLAND_COPY.nextChallenge}
          </button>
        )}
        <SqlSheet state={board.sheet} root={root} away={work.resultsOpen} diagram={(step ?? challenge)?.diagram ?? null} lead={step !== null && "query" in step ? step.query : (step ?? challenge)?.reference ?? ""} />
      </KitScreen>
    </div>
  );
}

/** Saves the step the player stopped on, as the Java lesson screen does. */
export function useStepMemory(getKit: ReturnType<typeof useRunKitGetter>) {
  return useCallback(
    (stepId: string | null): void => {
      getKit().saveStore.update((save) => {
        const result = setCurrentStep(save, stepId, Date.now());
        return result.ok ? result.value : save;
      });
    },
    [getKit],
  );
}
