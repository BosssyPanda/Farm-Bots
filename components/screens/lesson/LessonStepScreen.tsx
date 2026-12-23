"use client";
/**
 * The lesson step on the island (founder answer line 155, Option A): the Foreman's kit with the walk on the work ticket under
 * the island sign, the code (with the lit line or the blanks) and the Predict choices and result lines on the clipboard, and the
 * Run plank reading Check, Got it, Next step or Challenge. Every step of one concept's walk, in order. A right answer pays XP through
 * completeStep on the page's save store (as stepSession does); Next step also saves the step the player stopped on.
 * Tweak, Fix and Write are run by the server (useServerStep.ts, LessonEdit.tsx): the player edits only their own part, Run sends
 * the whole program through the kit's step session, and Bossy acts out the reply's case 0 on the island. Left out: the reward animation.
 */
import { isIslandId } from "@/components/world/islands/registry";
import { pausePlayback, playPlayback, useCropsThisRun, usePlaybackStore } from "@/lib/stores/playback";
import { beatMs, holdBeat, lastLitFrame, replayTaken, walkBetween, watchFallback } from "@/lib/ui/watchPace";
import { clearRun, useSessionStore } from "@/lib/stores/session";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { watchesAtFrame } from "@/lib/sim/watchAt";
import { cx } from "@/lib/ui/cx";
import styles from "@/components/screens/kit/kit.module.css";
import type { CodeClipboardProps } from "@/components/screens/kit/CodeClipboard";
import { FILL_RIGHT_LINE, KIT_COPY, blankLine, islandKicker, blanksNote, ibTag, lineRunning, linesAreYours, nextTag, predictRightLine, stepOfTotal } from "@/components/screens/kit/copy";
import { KitScreen } from "@/components/screens/kit/KitScreen";
import type { SignsRowProps } from "@/components/screens/kit/SignsRow";
import type { SignTask } from "@/lib/ui/signs";
import { cardHasTabs, ExplainCardBody } from "@/components/screens/explain/ExplainCardBody";
import { ExplainSheet } from "@/components/screens/explain/ExplainSheet";
import { FixNote } from "@/components/screens/kit/FixNote";
import { GreetingSheet } from "@/components/screens/explain/GreetingSheet";
import { useSheetFocus } from "@/components/screens/explain/useSheetFocus";
import type { IslandIntroState } from "@/components/screens/kitIsland/IslandIntro";
import { cardHandedOn, markOwnCardShown, ownCardShown } from "@/lib/ui/explainCards";
import { useExplainCard } from "@/lib/ui/explainCardsContext";
import { INTRO_COPY } from "@/lib/ui/islandIntro";
import { usePanels, useSky } from "@/components/screens/kitIsland/KitIslandScreen";
import { useClipboardInsets } from "@/components/screens/kitIsland/useClipboardInsets";
import { usePublishAskedTiles, usePublishFieldView } from "@/components/screens/useWorldInsets";
import { completeStep, setCurrentStep } from "@/lib/game/steps";
import { topBar } from "@/lib/client/saveReadouts";
import { requestCamera } from "@/lib/stores/cockpit";
import { selectMuted, selectSingleKeys, toggleMuted, useSettingsStore } from "@/lib/stores/settings";
import { shownTab } from "@/lib/ui/kit/fileTabs";
import { firstUnsettled } from "@/lib/ui/kit/lessonChoice";
import { useErrorTab } from "@/lib/ui/kit/useErrorTab";
import { useHintLadder } from "@/lib/ui/kit/hintLadder";
import { useSameRuns } from "@/lib/ui/sameRuns";
import { useHelpTick, useStuck } from "@/lib/ui/useStuck";
import { useWords } from "@/lib/stores/words";
import { useFlyIn } from "@/lib/stores/flyIn";
import { maxHintFor } from "@/lib/client/hintLevels";
import { useClipboardFold } from "@/lib/ui/kit/useClipboardFold";
import { keepStepId, placeMemory, stepIdOf } from "@/lib/ui/kit/place";
import { useScreenKeys } from "@/lib/ui/kit/useScreenKeys";
import type { Lesson, LessonStep } from "@/lib/ui/lessonSteps";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import { useSaveSnapshot } from "@/lib/ui/saveHooks";
import { saveGate } from "@/lib/ui/saveStatus";
import { firstTypedNoteShown, tilePairNoteShown } from "@/lib/ui/lessonNotes";
import { KIT_ISLAND_COPY } from "@/components/screens/kitIsland/copy";
import { askedTilesOf, tileOfAnswer, type NamedTile } from "@/lib/ui/askedTiles";
import { breakRow, currentRow, rightFirstTry, rightLate } from "@/lib/stores/rightRow";
import { clearStepWin, fireStepWin, motionIsReduced } from "@/lib/stores/stepWin";
import { PracticeClosing, PracticeOffer } from "@/components/screens/practice/PracticeSheets";
import { PRACTICE_COPY } from "@/components/screens/practice/copy";
import { markOffered, mayOfferToday } from "@/lib/game/practice";
import { usePracticeStore } from "@/lib/stores/practice";
import type { PracticeMode } from "@/lib/ui/practice/mode";
import { usePracticeDue } from "@/lib/ui/practice/usePracticeDue";
import { checkFill, checkPredict, repairFill, solvedOnTry, splitBlanks } from "./lessonCheck";
import { askLine, fixLines, type Ask, type Fix } from "@/lib/client/fixNote";
import { LessonCode, type BlankState } from "./LessonCode";
import { LessonEdit } from "./LessonEdit";
import { showOnceActedOut, useServerStep } from "./useServerStep";
import { Choices, ResultLines, answerToneOf, type ResultLine } from "./LessonSheet";
import { useAnswerTone } from "@/components/ui/useAnswerTone";

const s = styles;

export interface LessonStepScreenProps {
  readonly island: { readonly id: string; readonly name: string; readonly order: number };
  readonly lesson: Lesson;
  /** ?step=, a browser step id of the lesson; null opens the first one not done. */
  readonly stepParam: string | null;
  /** The plank after the last browser step: the island's challenges. */
  readonly onChallenge: () => void;
  /** The Lesson button on a challenge's ticket brought the player here: the ticket shows a Challenge button that goes straight back (the last plank returns there too). */
  readonly cameFromChallenge?: boolean;
  /** The title of the challenge the last plank opens, for the tag "Next: Challenge {title}". */
  readonly challengeTitle: string;
  /** The island's first greeting while it is up (it sits on the clipboard before the first step); null or omitted: none. */
  readonly intro?: IslandIntroState | null;
  /** The step is a practice question (lib/ui/practice/mode.ts): no step XP, no place kept, the ticket and the plank say so. Omitted: a lesson. */
  readonly practice?: PracticeMode | null;
}

interface Work {
  readonly stepId: string;
  readonly picked: number | null;
  readonly struck: readonly number[];
  readonly values: readonly string[];
  readonly states: readonly BlankState[];
  readonly wrongChecks: number;
  /** Fill: how far Bossy's own help has gone (lib/ui/stuck.ts): 1 the first open blank's line shown, 2 Show me open. */
  readonly helps: number;
  readonly lines: readonly ResultLine[];
  readonly solved: boolean;
  readonly lit: number;
  /** Watch: true once the player pressed Run (founder answer line 180). */
  readonly played: boolean;
  /** Watch replay: the last frame whose beat has passed (-1 before the first). */
  readonly beat: number;
  /** Watch: the island did not take the replay in time, so the lines light on the timer for this run. */
  readonly timed: boolean;
  /** Watch: the place in `between` of the line that is lit between 2 frames; null when a frame's own line is lit. */
  readonly mid: number | null;
  /** Watch: Run was pressed and the lines before Bossy's first action are lighting; the replay starts after them. */
  readonly lead: boolean;
  /** Fill: the small typos Bossy repaired on the last Check (shared form, `line` is the blank's number); empty when none. Cleared by the next key press. */
  readonly fixes: readonly Fix[];
  /** Fill: 2 words fit a typo about equally, Bossy asks; null when not. */
  readonly ask: Ask | null;
}

/** The stage keys of the answer replays on this page, never reused. */
let answerReplays = 0;
/** What a step asks to be typed: a Fill its blanks, a Tweak 1 word or sign, a Write its lines, a Fix the repaired file. */
function signTaskOf(step: LessonStep, server: LessonStep["server"]): SignTask {
  if (step.blanks !== null) return { start: "", finished: null, blanks: step.blanks.map((blank) => blank.accepted[0] ?? "") };
  if (server === null) return { start: "", finished: null };
  if (step.kind === "tweak") return { start: "", finished: null, blanks: [server.shown] };
  return step.kind === "fix" ? { start: server.source, finished: server.shown, fix: true } : { start: "", finished: server.shown };
}

/** The row of code signs for a step: Tweak, Fix, Write and Fill only, while it is open (lib/ui/signs.ts); a step done before that is opened again, as in practice, is open too. */
function rowFor(step: LessonStep, server: LessonStep["server"], finished: boolean, covered: boolean, blanksHere: number, busy: boolean): SignsRowProps | null {
  if (finished || covered || (step.kind !== "tweak" && step.kind !== "fix" && step.kind !== "write" && step.kind !== "fill")) return null;
  if (step.kind === "fill" && blanksHere === 0) return null;
  return { task: signTaskOf(step, server), language: "java", disabled: busy };
}

const NOTHING = (): void => undefined;

/** What the player typed or picked on each Predict and Fill step, for as long as the page is open (memory only, like lib/ui/kit/stepDrafts.ts). */
const keptWork = placeMemory<Work>();

function fresh(step: LessonStep): Work {
  const count = step.blanks?.length ?? 0;
  return { stepId: step.id, picked: null, struck: [], values: Array.from({ length: count }, () => ""), states: Array.from({ length: count }, (): BlankState => "open"), wrongChecks: 0, helps: 0, lines: [], solved: false, lit: 0, played: false, beat: -1, timed: false, mid: null, lead: false, fixes: [], ask: null };
}

/** What the step index needs of a lesson: its steps' ids in order (a Java lesson or a database one). */
export interface WalkOf {
  readonly steps: readonly { readonly id: string }[];
}

/** The first browser step the save has not finished (done or skipped); the first one while the save is read or when all are done. */
function firstOpen(lesson: WalkOf, records: Readonly<Record<string, { readonly done: boolean; readonly skipped: string | null } | undefined>> | null): number {
  if (records === null) return 0;
  const index = firstUnsettled(lesson.steps, records);
  return index < 0 ? 0 : index;
}

/** The step the save says the player stopped on, if it is one of the lesson's browser steps. */
function resumeIndex(lesson: WalkOf, current: string | null | undefined): number {
  return current === null || current === undefined ? -1 : lesson.steps.findIndex((step) => step.id === current);
}

export function useStepIndex(islandId: string, lesson: WalkOf, stepParam: string | null): readonly [number, (index: number) => void] {
  const snapshot = useSaveSnapshot();
  const gate = saveGate(snapshot);
  const named = stepParam === null ? -1 : lesson.steps.findIndex((step) => step.id === stepParam);
  // The step the player was on when they left by Map, Menu, Settings or the Title screen (lib/ui/kit/place.ts); an address that names a step wins.
  const left = lesson.steps.findIndex((step) => step.id === stepIdOf(islandId, lesson.steps.map((candidate) => candidate.id)));
  const start = named >= 0 ? named : left;
  const [state, setState] = useState<{ readonly index: number; readonly settled: boolean }>({ index: Math.max(start, 0), settled: start >= 0 });
  if (!state.settled && gate.kind !== "reading") {
    const saved = gate.kind === "ready" ? resumeIndex(lesson, gate.save.steps.current) : -1;
    setState({ index: saved >= 0 ? saved : firstOpen(lesson, gate.kind === "ready" ? gate.save.steps.records : null), settled: true });
  }
  const go = useCallback((index: number): void => setState({ index, settled: true }), [setState]);
  return [state.index, go];
}

/** The line lit at a replay frame: the frame's own, or the last one before it (the end frame lights none). */
function lineAt(frameLines: readonly (number | null)[], index: number): number | null {
  for (let i = Math.min(index, frameLines.length - 1); i >= 0; i -= 1) {
    const line = frameLines[i];
    if (line !== null && line !== undefined) return line;
  }
  return null;
}

/** The file of the line lit at a replay frame, found the way `lineAt` finds the line. */
function fileAt(frameLines: readonly (number | null)[], frameFiles: readonly (string | null)[], index: number): string | null {
  for (let i = Math.min(index, frameLines.length - 1); i >= 0; i -= 1) {
    if (frameLines[i] !== null && frameLines[i] !== undefined) return frameFiles[i] ?? null;
  }
  return null;
}

/** How many Fill blanks a file holds. */
function blanksIn(code: string): number {
  return splitBlanks(code).reduce((sum, row) => sum + row.filter((piece) => piece.kind === "blank").length, 0);
}

/** The file that holds blank number `index` (0-based, counted over the files in order). */
function fileOfBlank(files: LessonStep["files"], index: number): string | null {
  let seen = 0;
  for (const file of files) {
    seen += blanksIn(file.code);
    if (index < seen) return file.name;
  }
  return null;
}

export function LessonStepScreen({ island, lesson, stepParam, onChallenge, challengeTitle, cameFromChallenge = false, intro = null, practice = null }: LessonStepScreenProps): ReactElement {
  const getKit = useRunKitGetter();
  const [index, go] = useStepIndex(island.id, lesson, stepParam);
  const step = lesson.steps[index];
  if (step === undefined) throw new Error("the lesson has no step to show");
  const last = practice === null ? index === lesson.steps.length - 1 : practice.last;
  const [work, setWork] = useState<Work>(() => (practice === null ? keptWork.get(step.id) : undefined) ?? fresh(step));
  // What the player typed and picked on a Predict or Fill step stays, so a move to Map, Settings or the Title screen and back finds it.
  useEffect(() => {
    if (practice === null && work.stepId === step.id && (step.kind === "predict" || step.kind === "fill")) keptWork.set(step.id, work);
  }, [work, step.id, step.kind, practice]);
  const { id: stepId } = step;
  useEffect(() => (practice === null ? keepStepId(island.id, stepId) : undefined), [island.id, stepId, practice]);
  const active = work.stepId === step.id ? work : fresh(step);
  if (work.stepId !== step.id) setWork(active);
  const [chosenTab, setChosenTab] = useState<{ readonly stepId: string; readonly name: string } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const panels = usePanels();
  const sky = useSky(panels);
  const muted = useSettingsStore(selectMuted);
  const singleKeys = useSettingsStore(selectSingleKeys);
  const fold = useClipboardFold({ busy: false, root });
  useClipboardInsets(root, fold.folded);
  usePublishFieldView(step.id, step.plot);
  const gate = saveGate(useSaveSnapshot());
  // The sheet on the clipboard: the island's first greeting, else the topic's "Bossy explains" card (design.md change 3). The card
  // opens by itself before the first step of the topic while that step is not done, and again whenever the Lesson button is pressed.
  const card = useExplainCard(lesson.concept);
  const [introIndex, setIntroIndex] = useState(0);
  const [cardWanted, setCardWanted] = useState(false);
  const [cardSeen, setCardSeen] = useState(() => card !== null && cardHandedOn(card.topic));
  const firstRecord = gate.kind === "ready" ? gate.save.steps.records[lesson.steps[0]?.id ?? ""] : undefined;
  const firstStepOpen = firstRecord === undefined || (!firstRecord.done && firstRecord.skipped === null);
  const autoCard = practice === null && card !== null && gate.kind !== "reading" && index === 0 && firstStepOpen && !cardSeen;
  // A step's own "New code" card (B2.3.2/tweak) opens by itself when the step opens, once per page load, while the step is not done.
  const stepCard = useExplainCard(step.id);
  const [, rerender] = useState(0);
  const stepCardGone = ownCardShown(step.id);
  const stepRecord = gate.kind === "ready" ? gate.save.steps.records[step.id] : undefined;
  const stepCardOpen = stepCard !== null && gate.kind === "ready" && !stepCardGone && (stepRecord === undefined || (!stepRecord.done && stepRecord.skipped === null));
  // After a finished lesson: the "Quick practice" card, once a day and only while questions are due (it comes after the lesson's own ending).
  const [offering, setOffering] = useState(false);
  const offered = usePracticeDue([lesson.concept]);
  const startPractice = usePracticeStore((state) => state.start);
  const closing = practice !== null && practice.closing;
  const goldRun = usePracticeStore((state) => state.run?.gold !== undefined);
  const sheet: "greeting" | "card" | "own" | "offer" | "closing" | null = closing ? "closing" : offering ? "offer" : intro !== null ? "greeting" : practice === null && stepCardOpen ? "own" : card !== null && (cardWanted || autoCard) ? "card" : null;
  const suspended = sheet !== null;
  const server = step.server;
  const serverStep = useServerStep(step, island.id, gate.kind === "ready", practice !== null);
  const { run: runServer, solved: serverSolved } = serverStep;
  // A practice question the server runs (the missed Tweak, Fix or Write): the first right run pays the card and moves the topic on.
  const reported = useRef<string | null>(null);
  useEffect(() => {
    if (practice === null || server === null || !serverSolved || serverStep.answerShown || reported.current === step.id) return;
    reported.current = step.id;
    practice.onAnswered(serverStep.runs === 1);
  }, [practice, server, serverSolved, serverStep.answerShown, serverStep.runs, step.id]);
  // The first wrong run of that question is written at once too (a gold question waits for tomorrow, a schedule card comes back later).
  const wrongRuns = serverStep.view.wrongRuns;
  useEffect(() => {
    if (practice !== null && server !== null && wrongRuns >= 1 && !serverSolved) practice.onWrong();
  }, [practice, server, wrongRuns, serverSolved]);
  // A right Predict or Fill answer whose run has moves: Bossy acts the run out first, then RIGHT, the XP and the small win come together.
  const [answering, setAnswering] = useState<string | null>(null);
  const dropAnswer = useRef<() => void>(NOTHING);
  const answeringNow = answering === step.id;
  const pending = serverStep.running || answeringNow;
  // The XP and coins on the signs move with the answer: while a run is out they keep the save from before it (design.md change 7).
  const liveSave = gate.kind === "ready" ? gate.save : null;
  const [signSave, setSignSave] = useState(liveSave);
  if (!pending && signSave !== liveSave) setSignSave(liveSave);
  const bar = topBar(pending ? signSave : liveSave);
  const cropsThisRun = useCropsThisRun();
  // Leaving the step (Next, Back, Map, any screen) stops the acting-out and the small win: Bossy never stays in the air.
  useEffect(
    () => () => {
      dropAnswer.current();
      dropAnswer.current = NOTHING;
      setAnswering(null);
      clearStepWin();
      if (useSessionStore.getState().stageReplay.key.startsWith(`answer:${step.id}:`)) clearRun();
    },
    [step.id],
  );
  // A compile error opens the tab of the file it is in.
  useErrorTab(step.files, null, null, serverStep.diagnostics, (name) => setChosenTab({ stepId: step.id, name }));
  // A repair (or a question) sits in the file the player types in: open its tab, as an error opens its own.
  const fixShown = serverStep.fix.lines.length > 0 || serverStep.fix.ask !== null;
  const [tabbedFor, setTabbedFor] = useState(false);
  if (tabbedFor !== fixShown) {
    setTabbedFor(fixShown);
    if (fixShown) setChosenTab({ stepId: step.id, name: step.fileName });
  }
  // The short notes (founder sprint 2026-12-22): they wait while the save is read, and show until the player has done the thing once.
  const records = gate.kind === "ready" ? gate.save.steps.records : null;
  const tilePair = tilePairNoteShown(step, lesson.steps, records) ? KIT_COPY.tilePair : null;
  const firstTyped = firstTypedNoteShown(step, records) ? KIT_COPY.firstTyped : null;
  const ladder = useHintLadder(step.id, server?.hints.length ?? 0);
  // The hint note closes when the step changes; the Hint button wears the attention mark from a hint unlocking until the note opens.
  const [seen, setSeen] = useState<{ readonly stepId: string; readonly level: number }>({ stepId: step.id, level: 0 });
  const hintLevel = serverStep.view.hintLevel;
  const seenLevel = seen.stepId === step.id ? seen.level : 0;
  if (panels.hintOpen && hintLevel > seenLevel) setSeen({ stepId: step.id, level: hintLevel });
  const { closePopovers } = panels;
  useEffect(() => closePopovers, [step.id, closePopovers]);
  // Show me moves the focus to the plank: the button that was pressed is gone.
  useEffect(() => {
    if (serverStep.answerShown) root.current?.querySelector<HTMLElement>('[data-kit-part="run"] button')?.focus();
  }, [serverStep.answerShown]);

  const litLines = step.lines ?? [];
  // Founder answer line 183 ("needs more interactiveness"): a Watch with a replayable reference run plays it on the
  // island, so Bossy acts the lines out, and the lit line follows the replay's frame. Without one, the lines light
  // on a timer as before.
  const replayKey = `watch:${step.id}`;
  const stageIsland = isIslandId(island.id) ? island.id : null;
  const acting = step.kind === "watch" && step.run !== null && step.frameLines !== null && stageIsland !== null;
  const onStage = useSessionStore((state) => state.stageReplay.key === replayKey);
  const frame = usePlaybackStore((state) => (state.frameCount === (step.run?.frames.length ?? -1) ? state : null));
  const replayIndex = acting && active.played && onStage && frame !== null ? frame.frameIndex : null;
  // The watched values at the line that runs (design.md change 6b): data for the screen, offered on the step's root as
  // data-watch-now, a JSON object by name; nothing draws it yet.
  const watchNow = useMemo(() => (step.run === null || replayIndex === null ? [] : watchesAtFrame(step.run.frames, replayIndex)), [step.run, replayIndex]);
  // The watched values of this moment as a paper tag at the end of the lit line, only when the program really calls drone.watch.
  const watchTag = watchNow.length === 0 ? null : watchNow.map(([name, value]) => `${name} = ${String(value)}`).join(", ");
  const taken = replayTaken(step.frameLines ?? [], replayIndex);
  /** The replay paces the lines, unless the island did not take it in time (then the timer does, to the end). */
  const paced = acting && !active.timed;
  useEffect(() => {
    if (!acting || !active.played || active.lead || active.timed || taken || suspended) return undefined;
    return watchFallback(
      () => false,
      () => setWork((w) => (w.stepId === step.id ? { ...w, timed: true, lit: 0 } : w)),
    );
  }, [acting, active.played, active.lead, active.timed, taken, step.id, suspended]);
  /** A Watch run has ended once Run was pressed and the last line has lit (at once when no line lights). */
  const watchEnded =
    step.kind === "watch" &&
    active.played &&
    (paced
      ? replayIndex !== null && frame !== null && !frame.playing && replayIndex >= frame.frameCount - 1 && active.beat >= lastLitFrame(step.frameLines ?? [])
      : active.lit >= litLines.length - 1);
  // Each lit line of the replay gets its beat: the replay holds on that frame, lights the lines that run before the next action, then plays on.
  const lightMid = useCallback((mid: number | null): void => setWork((w) => (w.stepId === step.id && w.mid !== mid ? { ...w, mid } : w)), [step.id]);
  useEffect(() => {
    if (!paced || suspended || replayIndex === null || step.frameLines === null) return undefined;
    return holdBeat(
      step.frameLines,
      replayIndex,
      { pause: pausePlayback, play: playPlayback },
      (index) => setWork((w) => (w.stepId === step.id ? { ...w, beat: Math.max(w.beat, index) } : w)),
      undefined,
      { lines: step.between ?? [], onLine: lightMid },
    );
  }, [paced, suspended, replayIndex, step.frameLines, step.between, step.id, lightMid]);
  // The lines before Bossy's first action light before the replay starts.
  useEffect(() => {
    if (!active.lead || suspended || step.run === null) return undefined;
    const { run } = step;
    return walkBetween(step.between ?? [], -1, lightMid, () => {
      useSessionStore.setState({ stageReplay: { run, islandId: stageIsland, key: replayKey, autoplay: true } });
      setWork((w) => (w.stepId === step.id ? { ...w, lead: false } : w));
    });
  }, [active.lead, suspended, step, stageIsland, replayKey, lightMid]);
  // While a sheet is on the clipboard a running Watch stands still, and goes on where it was when the sheet is gone.
  const watchRunning = step.kind === "watch" && active.played && paced && !watchEnded;
  useEffect(() => {
    if (!suspended || !watchRunning) return undefined;
    pausePlayback();
    return () => playPlayback();
  }, [suspended, watchRunning]);
  // Leaving a Watch (next step, Back, another concept) takes its replay off the island.
  useEffect(() => {
    if (!acting) return undefined;
    return () => {
      if (useSessionStore.getState().stageReplay.key === replayKey) clearRun();
    };
  }, [acting, replayKey]);
  useEffect(() => {
    if (step.kind !== "watch" || paced || suspended || !active.played || active.lit >= litLines.length - 1) return;
    const timer = window.setTimeout(() => setWork((w) => (w.stepId === step.id ? { ...w, lit: w.lit + 1 } : w)), beatMs(active.lit + 1));
    return () => window.clearTimeout(timer);
  }, [step.kind, step.id, paced, suspended, active.played, active.lit, litLines.length]);

  const patch = useCallback((change: Partial<Work>): void => setWork((w) => ({ ...w, ...change })), [setWork]);

  /** Pays the step through the save store; the XP it paid (0 on a replay or with no save). */
  const complete = useCallback(
    (tries: number): number => {
      if (tries === 1) rightFirstTry();
      else rightLate();
      // A practice question pays the card (6 XP) and moves its topic on; it never touches the step's own record.
      if (practice !== null) return practice.onAnswered(tries === 1);
      let xp = 0;
      getKit().saveStore.update((save) => {
        const outcome = completeStep(save, { stepId: step.id, kind: step.kind, solvedOnTry: tries, answerShown: false }, Date.now(), -new Date().getTimezoneOffset());
        if (!outcome.ok) return save;
        xp = outcome.value.xp;
        return outcome.value.save;
      });
      return xp;
    },
    [getKit, practice, step.id, step.kind],
  );

  /** The test-out button on the lesson's first card: straight to the challenge. Passing it marks the lesson done by test (lib/game/progress.ts, 0 XP for the steps). */
  const onKnowIt = useCallback((): void => {
    getKit().saveStore.update((save) => {
      const result = setCurrentStep(save, null, Date.now());
      return result.ok ? result.value : save;
    });
    onChallenge();
  }, [getKit, onChallenge]);

  const advance = useCallback((): void => {
    if (practice !== null) return practice.onNext();
    if (last) {
      // The lesson is over: the card of questions that wait comes first, once a day; the plank's Challenge follows from the card.
      if (!offering && offered.cards.length > 0 && gate.kind === "ready" && mayOfferToday(gate.save, offered.today)) {
        getKit().saveStore.update((save) => markOffered(save, offered.today));
        setOffering(true);
        return;
      }
      getKit().saveStore.update((save) => {
        const result = setCurrentStep(save, null, Date.now());
        return result.ok ? result.value : save;
      });
      onChallenge();
      return;
    }
    const next = lesson.steps[index + 1];
    if (next === undefined) throw new Error("no next step");
    getKit().saveStore.update((save) => {
      const result = setCurrentStep(save, next.id, Date.now());
      return result.ok ? result.value : save;
    });
    go(index + 1);
  }, [gate, getKit, go, index, last, lesson.steps, offered, offering, onChallenge, practice, setOffering]);

  /**
   * A right Predict or Fill answer: the step is paid at once. Without moves to act out (or with motion turned down, or no island) RIGHT
   * and the small win come now; with moves Bossy acts the run out first and they come when he is done. A win names the tile the answer
   * is, if it is one, else it rises round Bossy.
   */
  const rightAnswer = useCallback(
    (tries: number, finish: (xp: number) => void, tile: NamedTile | null): void => {
      const moves = step.answerRun;
      const acts = moves !== null && stageIsland !== null && !motionIsReduced();
      if (!acts) {
        finish(complete(tries));
        fireStepWin(tile, currentRow());
        return;
      }
      setAnswering(step.id);
      const xp = complete(tries);
      answerReplays += 1;
      const stageReplay = { run: moves, islandId: stageIsland, key: `answer:${step.id}:${answerReplays}`, autoplay: true };
      dropAnswer.current = showOnceActedOut(
        () => useSessionStore.setState({ stageReplay }),
        () => {
          dropAnswer.current = NOTHING;
          setAnswering(null);
          finish(xp);
          fireStepWin(tile, currentRow());
        },
      );
    },
    [complete, setAnswering, stageIsland, step.answerRun, step.id],
  );

  const onPlank = useCallback((): void => {
    if (answeringNow) return;
    if (server !== null) return serverSolved ? advance() : runServer();
    if (active.solved) return advance();
    if (step.kind === "watch") {
      // Founder answer line 180: the player starts the Watch with Run; Got it comes once the last line has run.
      if (!active.played) {
        return patch({ played: true, lit: 0, lead: acting && step.run !== null });
      }
      if (!watchEnded) return;
      complete(1);
      return advance();
    }
    if (step.kind === "predict" && step.question !== null) {
      const { picked } = active;
      if (picked === null) return;
      const choice = step.question.choices[picked];
      if (choice === undefined) return;
      if (checkPredict(picked, step.question.right).right) {
        rightAnswer(solvedOnTry(active.wrongChecks), (xp) => patch({ solved: true, lines: [{ kind: "ok", text: predictRightLine(choice.text), xp }] }), tileOfAnswer(step, choice.text));
      } else {
        breakRow();
        practice?.onWrong();
        patch({ picked: null, struck: [...active.struck, picked], wrongChecks: active.wrongChecks + 1, lines: [...active.lines, { kind: "bad", lead: choice.text, text: choice.slip ?? "" }] });
      }
      return;
    }
    if (step.kind === "fill" && step.blanks !== null) {
      let result = checkFill(step.blanks, active.values);
      if (!result.right) {
        // A small typo (autocorrect): repaired in the blank, said in a line, and the answer then counts like any other.
        const repair = repairFill(step.blanks, active.values, step.files.map((file) => file.code).join("\n"), step.fileName);
        if (repair !== null && repair.ask !== null) {
          // Asking is not a wrong try: nothing is counted, and the blank stays as typed.
          patch({ ask: repair.ask, fixes: [], lines: [] });
          return;
        }
        if (repair !== null) {
          patch({ values: [...repair.values], fixes: repair.fixes, ask: null });
          result = checkFill(step.blanks, repair.values);
          const states = result.blanks.map((blank): BlankState => (blank.right ? "ok" : "bad"));
          rightAnswer(solvedOnTry(active.wrongChecks), (xp) => patch({ solved: true, states, lines: [{ kind: "ok", text: FILL_RIGHT_LINE, xp }] }), null);
          return;
        }
      }
      const states = result.blanks.map((blank): BlankState => (blank.right ? "ok" : "bad"));
      if (result.right) {
        rightAnswer(solvedOnTry(active.wrongChecks), (xp) => patch({ solved: true, states, lines: [{ kind: "ok", text: FILL_RIGHT_LINE, xp }] }), null);
      } else {
        const wrong = result.blanks.flatMap((blank, i) => (blank.right || blank.line === null ? [] : [{ kind: "bad" as const, text: blankLine(i + 1, blank.typed, blank.line) }]));
        breakRow();
        practice?.onWrong();
        patch({ states, wrongChecks: active.wrongChecks + 1, lines: wrong });
        const badFile = fileOfBlank(step.files, result.blanks.findIndex((blank) => !blank.right));
        if (badFile !== null) setChosenTab({ stepId: step.id, name: badFile });
      }
    }
  }, [acting, active, advance, answeringNow, complete, patch, practice, rightAnswer, server, serverSolved, runServer, step, watchEnded]);

  /**
   * Fill's Show me (owner order 2026-12-23): the first accepted form goes into every blank that is not right yet, a blank the player
   * had right stays as typed, and the step is solved as after Show me in a Tweak, Fix or Write: 1 XP, the walk goes on. A practice
   * question counts it as not known, exactly as a wrong try does (the card comes back, a gold question waits for tomorrow).
   */
  const showMeFill = useCallback((): void => {
    if (step.kind !== "fill" || step.blanks === null) return;
    const checked = checkFill(step.blanks, active.values);
    const values = step.blanks.map((blank, i) => (checked.blanks[i]?.right === true ? (active.values[i] ?? "") : (blank.accepted[0] ?? "")));
    breakRow();
    if (practice !== null) practice.onWrong();
    else {
      getKit().saveStore.update((save) => {
        const outcome = completeStep(save, { stepId: step.id, kind: step.kind, solvedOnTry: active.wrongChecks + 1, answerShown: true }, Date.now(), -new Date().getTimezoneOffset());
        return outcome.ok ? outcome.value.save : save;
      });
    }
    patch({ values, states: values.map((): BlankState => "ok"), solved: true, lines: [], fixes: [], ask: null, helps: 2 });
  }, [active.values, active.wrongChecks, getKit, patch, practice, step]);

  // A press on one of the 2 words puts it in the blank and checks at once; the values are in before the check reads them.
  const runAfterPick = useRef(false);
  const pickBlankWord = useCallback(
    (word: string): void => {
      const ask = active.ask;
      if (ask === null) return;
      runAfterPick.current = true;
      patch({ values: active.values.map((value, k) => (k === ask.line - 1 ? word : value)), fixes: [], ask: null });
    },
    [active.ask, active.values, patch],
  );
  useEffect(() => {
    if (!runAfterPick.current) return;
    runAfterPick.current = false;
    onPlank();
  }, [active.values, onPlank]);

  /** The plank while a sheet is up: Next or Start on the greeting, Got it on the card. */
  const onSheet = useCallback((): void => {
    if (sheet === "closing" && practice !== null) return practice.onEnd();
    if (sheet === "offer") {
      // Start: on to the challenge first (where the lesson was going), then the practice on top; Later: just on to the challenge.
      setOffering(false);
      onChallenge();
      startPractice(offered.cards, "lesson");
      return;
    }
    if (sheet === "greeting" && intro !== null) {
      if (introIndex < intro.lines.length - 1) setIntroIndex(introIndex + 1);
      else intro.done();
      return;
    }
    if (sheet === "own") {
      markOwnCardShown(stepId);
      rerender((n) => n + 1);
      return;
    }
    setCardWanted(false);
    setCardSeen(true);
  }, [sheet, intro, introIndex, setIntroIndex, setCardWanted, setCardSeen, stepId, rerender, practice, onChallenge, startPractice, offered.cards, setOffering]);
  const skipGreeting = intro === null ? null : intro.done;
  // A sheet takes the focus to the plank when it opens and when it closes: the step is exactly as it was and Enter carries on.
  useSheetFocus(root, sheet);
  useEffect(() => {
    if (sheet !== null) fold.setByPlayer(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a sheet that opens unfolds the clipboard once; it does not fight a later fold
  }, [sheet]);
  useEffect(() => {
    if (sheet === null) return undefined;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || panels.hintOpen || panels.skyOpen) return;
      event.preventDefault();
      if (sheet === "greeting") skipGreeting?.();
      else onSheet();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet, skipGreeting, onSheet, panels.hintOpen, panels.skyOpen]);

  useScreenKeys(
    { letters: singleKeys, blocked: false, hasHint: hintLevel > 0, popoverOpen: panels.skyOpen || panels.hintOpen, resultsOpen: false, canRun: sheet !== null || !pending },
    { onRun: sheet !== null ? onSheet : onPlank, onClosePopover: panels.closePopovers, onCloseResults: () => undefined, onMute: toggleMuted, onToggleHint: panels.toggleHint, onFoldClipboard: fold.toggleByPlayer, onResetView: () => requestCamera("reset") },
  );

  const mid = step.kind === "watch" && active.played && paced && active.mid !== null ? (step.between?.[active.mid] ?? null) : null;
  const litLine =
    step.kind !== "watch" || !active.played
      ? null
      : mid !== null
        ? mid.line
        : paced
        ? replayIndex === null
          ? null
          : lineAt(step.frameLines ?? [], replayIndex)
        : (litLines[Math.min(active.lit, litLines.length - 1)] ?? null);
  const litFile: string | null =
    step.kind !== "watch" || !active.played
      ? null
      : mid !== null
        ? mid.file
        : paced
        ? replayIndex === null || step.frameLines === null || step.frameFiles === null
          ? null
          : fileAt(step.frameLines, step.frameFiles, replayIndex)
        : (step.lineFiles?.[Math.min(active.lit, litLines.length - 1)] ?? null);
  const ownTab = chosenTab !== null && chosenTab.stepId === step.id ? chosenTab.name : null;
  // While a Watch plays, the tab follows the line that is lit; otherwise the player's own tab (the file to change opens first).
  const openName = shownTab(step.files, step.kind === "watch" && active.played && !watchEnded && litFile !== null ? litFile : ownTab, step.fileName);
  const openFile = step.files.find((file) => file.name === openName);
  if (openFile === undefined) throw new Error(`step "${step.id}" has no file "${openName}"`);
  const onMain = openName === step.fileName;
  const blanksBefore = step.files.slice(0, step.files.indexOf(openFile)).reduce((sum, file) => sum + blanksIn(file.code), 0);
  const blanksHere = step.kind === "fill" ? blanksIn(openFile.code) : 0;
  /** A file the player cannot change on this step: another file of a Tweak, Fix or Write; a file of a Fill with no blank. */
  const lockedFile = (name: string): boolean => {
    if (server !== null) return name !== step.fileName;
    if (step.kind === "fill") return blanksIn(step.files.find((file) => file.name === name)?.code ?? "") === 0;
    return false;
  };
  const watchLines: readonly ResultLine[] = step.kind === "watch" && active.played ? [{ kind: "info", text: watchEnded ? KIT_COPY.allLinesRan : litLine === null ? step.goal : lineRunning(litLine) }] : [];
  const lines = server !== null ? serverStep.lines : step.kind === "watch" ? watchLines : active.lines;
  // The soft tone lands with the Right or Not yet line (serverStep.runs only counts once Bossy has acted the run out).
  useAnswerTone(answerToneOf(lines), server !== null ? serverStep.runs : active.lines, step.id);
  const needsPick = step.kind === "predict" && !active.solved && active.picked === null;
  const needsFill = step.kind === "fill" && !active.solved && active.values.some((value) => value.trim() === "");
  // Founder answer line 180: the line beside the plank says what to do until the step is solved.
  const how =
    step.kind === "watch" ? (active.played ? null : KIT_COPY.watchHow) : step.kind === "predict" ? KIT_COPY.predictHow : step.kind === "fill" ? KIT_COPY.fillHow : step.kind === "tweak" ? KIT_COPY.tweakHow : step.kind === "fix" ? KIT_COPY.fixHow : KIT_COPY.writeHow;
  const reason =
    server !== null
      ? serverStep.ran || serverStep.solved
        ? null
        : how
      : active.solved || active.lines.length > 0
        ? // No "pick an answer" line once an answer was checked: the wrong line says what happened (design.md change 4).
          needsFill
            ? KIT_COPY.fillFirst
            : null
        : how;
  const watching = step.kind === "watch" && active.played && !watchEnded;
  /** The step is finished: solved, or a Watch that has run to its last line. The tag above the plank names what comes next. */
  const solved = server !== null ? serverStep.solved : active.solved;
  const done = solved || watchEnded;
  // The tiles the open question names get the orange frame on the island until the step is solved (founder pick 2026-12-22).
  const asked = useMemo(() => askedTilesOf(step, solved), [step, solved]);
  usePublishAskedTiles(asked);
  const label = solved ? (practice !== null ? (last ? PRACTICE_COPY.done : PRACTICE_COPY.next) : last ? KIT_COPY.challenge : KIT_COPY.nextStep) : step.kind === "watch" ? (watchEnded ? KIT_COPY.gotIt : KIT_COPY.run) : server !== null ? KIT_COPY.run : KIT_COPY.check;

  const goBack = useCallback((): void => {
    const previous = lesson.steps[index - 1];
    if (previous === undefined) return;
    getKit().saveStore.update((save) => {
      const result = setCurrentStep(save, previous.id, Date.now());
      return result.ok ? result.value : save;
    });
    go(index - 1);
  }, [getKit, go, index, lesson.steps]);

  // The pegs and "Step n of m" count the whole walk (founder answer line 174).
  const pegs = practice === null ? lesson.steps.map((_, i) => (i < index ? ("done" as const) : i === index ? ("now" as const) : ("todo" as const))) : Array.from({ length: practice.total }, (_, i) => (i < practice.index ? ("done" as const) : i === practice.index ? ("now" as const) : ("todo" as const)));

  const symptom = server !== null && step.kind === "fix" && server.symptom !== null && !serverStep.ran && !serverStep.solved ? server.symptom : null;
  // The first-typed-line note goes while the step is unsolved: once the line is in, it has done its work.
  const typedNote = firstTyped !== null && !serverStep.solved ? firstTyped : null;
  const showMeOpen = server !== null && serverStep.view.canShowMe && !serverStep.solved;
  // Bossy helps by himself (owner pick 2026-12-23, lib/ui/stuck.ts; a practice question follows the same rule): after 2 wrong runs or 2 quiet
  // minutes the next hint opens on the note; after the last one Show me opens and glows. Watch, Predict and Fill have no hints and no Show me.
  const wordsOpen = useWords((state) => state.open);
  const flySign = useFlyIn((state) => state.sign !== null);
  const [noteSeenFor, setNoteSeenFor] = useState<string | null>(null);
  if ((panels.hintOpen || ladder.open > 1) && noteSeenFor !== step.id) setNoteSeenFor(step.id);
  const hintMax = server === null || (step.kind !== "tweak" && step.kind !== "fix" && step.kind !== "write") ? 0 : Math.min(server.hints.length, maxHintFor(step.kind));
  const helpTick = useHelpTick(panels.hintOpen, ladder.open);
  const { openHint } = panels;
  const { next: nextHint } = ladder;
  const { help } = serverStep;
  // A Fill has no hints: the line of the first blank that is not right shows (no wrong try), then Show me opens and glows. A solved, done or
  // read-only step (no blank on the page) never offers it.
  const fillHelpable = step.kind === "fill" && step.blanks !== null && step.blanks.length > 0 && !active.solved && (practice !== null || stepRecord?.done !== true);
  const fillShowMeOpen = fillHelpable && blanksHere > 0 && (active.wrongChecks >= 2 || active.helps >= 2);
  const sameRuns = useSameRuns(step.id);
  useStuck({
    taskKey: step.id,
    wrongRuns: step.kind === "fill" ? active.wrongChecks : serverStep.view.wrongRuns + sameRuns,
    quiet: (hintMax > 0 || fillHelpable) && gate.kind === "ready" && !serverStep.solved && !active.solved && stepRecord?.done !== true && !pending && !suspended && !wordsOpen && !panels.skyOpen && !flySign,
    helpTick,
    onHelp: () => {
      if (step.kind === "fill") {
        if (!fillHelpable || step.blanks === null || blanksHere === 0) return;
        if (active.wrongChecks >= 1 || active.helps >= 1) return void patch({ helps: 2 });
        const checked = checkFill(step.blanks, active.values);
        const at = checked.blanks.findIndex((blank) => !blank.right);
        const first = checked.blanks[at];
        if (first === undefined || first.line === null) return void patch({ helps: 2 });
        patch({ helps: 1, lines: [{ kind: "bad", text: blankLine(at + 1, first.typed, first.line) }] });
        return;
      }
      if (noteSeenFor !== step.id) {
        if (hintLevel < 1) help("hint");
        openHint();
      } else if (ladder.open < hintMax) {
        if (hintLevel <= ladder.open) help("hint");
        nextHint();
        openHint();
      } else help("showMe");
    },
  });
  const showMeGlows = showMeOpen && ladder.open >= hintMax;

  const code: CodeClipboardProps = {
    fileName: openName,
    tag: null,
    code: openFile.code,
    status: { text: KIT_ISLAND_COPY.statusReady, kind: "idle" },
    folded: fold.folded,
    onFoldChange: fold.setByPlayer,
    headNote:
      step.kind === "fill"
        ? blanksHere === 0
          ? KIT_COPY.readOnly
          : blanksNote(blanksHere)
        : step.kind === "watch" || step.kind === "predict" || !onMain
          ? KIT_COPY.readOnly
          : server !== null && server.region.kind === "lines"
            ? linesAreYours(server.region.firstLine, server.region.firstLine + serverStep.text.split("\n").length - 1)
            : null,
    fileTabs: step.files.length > 1 ? { tabs: step.files.map((file) => ({ name: file.name, readOnly: lockedFile(file.name) })), active: openName, onSelect: (name) => setChosenTab({ stepId: step.id, name }) } : null,
    editor:
      server !== null && onMain ? (
        <LessonEdit step={step} text={serverStep.text} onText={serverStep.setText} locked={serverStep.running || serverStep.solved} markedLine={serverStep.markedLine} diagnostics={serverStep.diagnostics} attention={!serverStep.ran && !serverStep.solved} onEnter={onPlank} />
      ) : (
      <LessonCode
        key={openName}
        fileName={openName}
        code={openFile.code}
        litLine={litFile === null || litFile === openName ? litLine : null}
        watchTag={litFile === null || litFile === openName ? (mid === null ? watchTag : mid.tag) : null}
        blanks={
          step.kind === "fill" && step.blanks !== null && blanksHere > 0
            ? {
                base: blanksBefore,
                defs: step.blanks,
                values: active.values,
                states: active.states,
                locked: active.solved || answeringNow,
                attention: !active.solved,
                onChange: (i, value) => patch({ values: active.values.map((v, k) => (k === i ? value : v)), states: active.states.map((s, k) => (k === i ? "open" : s)), fixes: [], ask: null }),
                fixed: active.fixes.map((fix) => fix.line),
                onEnter: onPlank,
                onElsewhere: (at) => {
                  let left = at;
                  const holds = step.files.find((file) => {
                    const own = blanksIn(file.code);
                    left -= own;
                    return left < 0;
                  });
                  if (holds !== undefined) setChosenTab({ stepId: step.id, name: holds.name });
                },
              }
            : null
        }
      />
      ),
    below: step.kind === "predict" && step.question !== null ? (
      <Choices
        question={step.question.text}
        choices={step.question.choices}
        picked={active.picked}
        struck={active.struck}
        right={active.solved ? step.question.right : null}
        attention={!active.solved && active.picked === null}
        onPick={(i) => (answeringNow ? undefined : patch({ picked: i }))}
        note={tilePair}
      />
    ) : symptom !== null || tilePair !== null || typedNote !== null ? (
      <div className={s["lesson-below"]} data-kit-part={symptom !== null ? "symptom" : "stepNotes"}>
        {symptom !== null && server !== null && (
          <p>
            <b>{KIT_COPY.whatHappensNow}</b> {server.symptom}
          </p>
        )}
        {tilePair !== null && (
          <p className={s["step-note"]} data-kit-part="tilePairNote">
            {tilePair}
          </p>
        )}
        {typedNote !== null && (
          <p className={s["step-note"]} data-kit-part="firstTypedNote">
            {typedNote}
          </p>
        )}
      </div>
    ) : null,
    signs: rowFor(step, server, active.solved || serverStep.solved, sheet !== null, blanksHere, pending),
    foot: (
      <>
        {server !== null && <FixNote lines={serverStep.fix.lines} ask={serverStep.fix.ask} onPick={serverStep.fix.pick} />}
        {step.kind === "fill" && <FixNote lines={fixLines(active.fixes, "blank")} ask={active.ask === null ? null : { text: askLine(active.ask, "blank"), options: active.ask.options }} onPick={pickBlankWord} />}
        <ResultLines lines={lines} reason={reason} />
        {fillHelpable && (
          <>
            <p className={styles["sr-only"]} role="status" aria-live="polite" data-kit-part="showMeOpenAnnounce">
              {fillShowMeOpen ? KIT_COPY.showMeOpen : ""}
            </p>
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
          </>
        )}
        {server !== null && !serverStep.solved && (
          <>
            {/* The live region stays mounted so a screen reader announces the words when the button opens (design.md change 2). */}
            <p className={styles["sr-only"]} role="status" aria-live="polite" data-kit-part="showMeOpenAnnounce">
              {showMeOpen ? KIT_COPY.showMeOpen : ""}
            </p>
            {showMeOpen && (
              <div className={s["show-me-row"]}>
                <button type="button" className={cx(s.mini, s["show-me"])} data-attention={showMeGlows ? "true" : undefined} onClick={serverStep.showMe}>
                  <span>{KIT_COPY.showMe}</span>
                </button>
                <p className={s["step-note"]} aria-hidden="true" data-kit-part="showMeOpenNote">
                  {KIT_COPY.showMeOpen}
                </p>
              </div>
            )}
          </>
        )}
      </>
    ),
    onReach: undefined,
    paperKey: step.id,
    resultTick: server !== null ? serverStep.runs : active.wrongChecks + active.lines.length,
    sheet:
      sheet === "closing"
        ? { title: PRACTICE_COPY.title, tabs: false, body: <PracticeClosing /> }
        : sheet === "offer"
          ? {
              title: PRACTICE_COPY.title,
              tabs: false,
              body: (
                <PracticeOffer
                  topics={offered.cards.map((offer) => offer.concept)}
                  onStart={onSheet}
                  onLater={() => {
                    setOffering(false);
                    onChallenge();
                  }}
                />
              ),
            }
          : sheet === "greeting" && intro !== null
        ? { title: island.name, body: <GreetingSheet lines={intro.lines} index={introIndex} onSkip={intro.done} /> }
        : sheet === "own" && stepCard !== null
          ? { title: stepCard.title, tabs: false, body: <ExplainSheet card={stepCard} /> }
          : sheet === "card" && card !== null
          ? { title: card.title, tabs: cardHasTabs(card.topic, null), body: <ExplainCardBody card={card} onKnowIt={index === 0 ? onKnowIt : null} /> }
          : null,
  };

  return (
    <div ref={root} data-kit-island={island.id} data-lesson-step={step.id} data-watch-now={watchNow.length === 0 ? undefined : JSON.stringify(Object.fromEntries(watchNow))}>
      <KitScreen
        island={{ id: island.id, kicker: islandKicker(island.order), name: island.name }}
        objective={{
          objective: step.goal,
          hints: server?.hints ?? [],
          hintsOpen: ladder.open,
          hintsUnlocked: hintLevel,
          hintAttention: hintLevel > seenLevel,
          onNextHint: ladder.next,
          hintOpen: panels.hintOpen,
          onHintToggle: panels.toggleHint,
          walk: { label: practice === null ? stepOfTotal(index + 1, lesson.steps.length) : practice.label, pegs, title: step.title, onBack: practice === null && index > 0 ? goBack : null, ibTag: ibTag(lesson.concept, lesson.hl), onChallenge: cameFromChallenge ? onChallenge : null, onLesson: card === null ? null : () => setCardWanted(true) },
        }}
        level={bar === null ? null : { level: bar.level, xp: bar.into, xpForNext: bar.needed }}
        coins={bar === null ? null : bar.coins}
        crops={pending ? (cropsThisRun ?? 0) : bar === null ? null : bar.crops}
        cropsMode={pending ? "run" : "all"}
        sky={sky}
        sound={{ muted, onToggle: toggleMuted }}
        code={code}
        run={
          sheet !== null
            ? { state: "idle", disabled: false, away: sheet === "offer", label: sheet === "closing" ? (goldRun ? PRACTICE_COPY.goldNext : PRACTICE_COPY.back) : sheet === "offer" ? PRACTICE_COPY.start : sheet === "greeting" ? (intro !== null && introIndex === intro.lines.length - 1 ? INTRO_COPY.start : INTRO_COPY.next) : KIT_COPY.gotIt, phase: null, tagged: false, onRun: onSheet }
            : { state: pending ? "running" : "idle", disabled: needsPick || needsFill || watching || (server !== null && gate.kind !== "ready"), label, phase: done && practice === null ? nextTag(last ? `${KIT_COPY.challenge} ${challengeTitle}` : stepOfTotal(index + 2, lesson.steps.length)) : null, tagged: done && practice === null, onRun: onPlank }
        }
        results={{ open: false, rows: [], xp: null, onAgain: () => undefined, onClose: () => undefined }}
        view={{ onTour: () => requestCamera("tour"), onReset: () => requestCamera("reset") }}
        veil={null}
        board={null}
      />
    </div>
  );
}
