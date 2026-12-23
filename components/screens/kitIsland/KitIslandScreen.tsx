"use client";
/**
 * The Foreman's kit over the island (brief-ui-w5-kitprep item 4; Update 5): the kit screen in place of the old
 * island bar and Concepts column, on the world the AppShell draws behind it. On /island/home-farm runs go to
 * /api/run on the live kit; on /dev/island/home-farm they answer from the FIXTURE kit, and only there does the
 * clipboard carry the "Fixture run" stamp. The page says which kit it expects (kitKind); a provider that hands
 * out the other kind throws RunKitKindMismatchError, so a FIXTURE run never shows unstamped. The sign shows
 * content's goal line (the page reads it on the server). The pieces are wired to the app:
 * Run and Run again to the page's loop (on a pass the results card opens after the celebration, and the plank
 * stays busy until then: useResultsDelay), Next challenge to the island's next challenge in place
 * (useNextChallenge; the island's last has none), Close and Escape to the end of the result, the Sky plate to the sky
 * store, the sound plate to the settings store's mute (the audio bus follows it), Tour and Reset view to
 * camera requests for [world]'s camera, the code to the session's editor files through the kit editor (a
 * challenge opens on its last submitted code from the save, else its starter), the level, XP and coins to the save,
 * what the clipboard covers to the world insets, and a method challenge's results board to the session's replies
 * (lib/ui/kit/board.ts). The single-letter keys stay on until the Settings
 * switch lands (cut until after the reset).
 */
import { useSuggestSource } from "@/lib/editor/useSuggestSource";
import type { SuggestSource } from "@/lib/editor/suggest";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from "react";
import { useFlyIn } from "@/lib/stores/flyIn";
import { useWords } from "@/lib/stores/words";
import { useSameRuns } from "@/lib/ui/sameRuns";
import { useHelpTick, useStuck } from "@/lib/ui/useStuck";
import { CODE_AREA_CLASS, CodeLines, type CodeClipboardProps } from "@/components/screens/kit/CodeClipboard";
import { islandKicker } from "@/components/screens/kit/copy";
import styles from "@/components/screens/kit/kit.module.css";
import { KitScreen, type KitScreenProps } from "@/components/screens/kit/KitScreen";
import type { SkyPlateProps } from "@/components/screens/kit/Plates";
import type { PlayerFile } from "@/fixtures/engine/first-pass/types";
import { KitEditor } from "@/lib/editor/KitEditor";
import { requestMonaco } from "@/lib/editor/monacoLoad";
import { requestCamera } from "@/lib/stores/cockpit";
import { openChallenge, selectEditorFiles, selectLastCall, selectLastRun, selectRunPhase, setEditorFile, useSessionStore } from "@/lib/stores/session";
import { selectMuted, selectSingleKeys, toggleMuted, useSettingsStore } from "@/lib/stores/settings";
import { selectSkyCycle, selectSkyTime, selectSkyWeather, setCycle, setTime, setWeather, useSkyStore, type SkyTime } from "@/lib/stores/sky";
import { cx } from "@/lib/ui/cx";
import { codeFontFamily } from "@/lib/ui/fonts";
import { kitBoard, type KitBoard } from "@/lib/ui/kit/board";
import type { KitChallenge } from "@/lib/ui/kit/challenge";
import { firstEditable, shownTab, tabsOf } from "@/lib/ui/kit/fileTabs";
import { useErrorTab } from "@/lib/ui/kit/useErrorTab";
import { useHintLadder, type HintLadder } from "@/lib/ui/kit/hintLadder";
import { openingFiles } from "@/lib/ui/kit/openingCode";
import { useClipboardFold, type ClipboardFold } from "@/lib/ui/kit/useClipboardFold";
import { useScreenKeys } from "@/lib/ui/kit/useScreenKeys";
import type { KitIsland, KitObjectiveSource, KitViewModel } from "@/lib/ui/kit/viewModel";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import { fireStepWin } from "@/lib/stores/stepWin";
import { useAnswerTone } from "@/components/ui/useAnswerTone";
import type { RunKitKind } from "@/lib/ui/run/runKit";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import { useSaveSnapshot } from "@/lib/ui/saveHooks";
import type { ResultsExtras } from "@/components/screens/kit/ResultsSheet";
import { listIslands } from "@/components/world/islands/registry";
import { MASTERY_XP } from "@/content/economy/params";
import { chainNeed, isIslandOpen } from "@/lib/game/islands";
import { levelProgress } from "@/lib/game/level";
import { closestBar } from "@/lib/ui/kit/closestBar";
import { getOpenHere } from "@/lib/ui/run/openHere";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import { saveGate } from "@/lib/ui/saveStatus";
import { farmIsOpen } from "@/lib/game/farmGate";
import { KIT_COPY } from "@/components/screens/kit/copy";
import { cardHasTabs, ExplainCardBody } from "@/components/screens/explain/ExplainCardBody";
import { useSheetFocus } from "@/components/screens/explain/useSheetFocus";
import { handCardOn, markOwnCardShown, ownCardShown, type ExplainCard } from "@/lib/ui/explainCards";
import { useExplainCard } from "@/lib/ui/explainCardsContext";
import { useAnswer } from "@/lib/ui/answersContext";
import { todayKey } from "@/lib/ui/practice/today";
import { goldMissing, goldState } from "@/lib/game/gold";
import { usePracticeStore } from "@/lib/stores/practice";
import { practiceContentOf } from "@/lib/ui/practice/content";
import dynamic from "next/dynamic";
import { ShowMeRow } from "./ShowMeRow";
import { recapShows } from "@/lib/ui/kit/recap";
import { fixesStanding, useFixStore } from "@/lib/ui/kit/fixState";
import { FixNote } from "@/components/screens/kit/FixNote";
import { conceptOf } from "@/lib/ui/kit/lessonChoice";
import { KIT_ISLAND_COPY } from "./copy";
import { useLastRun, useStepByStep } from "@/components/screens/kit/stepper/useStepByStep";
import { CELEBRATION_PLANK, markedLinesOf, plankOf, printoutOf, resultRows, statusOf } from "./kitProps";
import { useClipboardInsets } from "./useClipboardInsets";
import { usePublishFieldView } from "@/components/screens/useWorldInsets";
import { keepChallengeId } from "@/lib/ui/kit/place";
import { useKitRun, type KitRun } from "./useKitRun";
import { useNextChallenge } from "./useNextChallenge";
import { useOpenChallenge } from "./useOpenChallenge";
import { useResultsDelay } from "./useResultsDelay";

// The recap loads when the 3rd wrong run brings it, not with the island page.
const RecapPaper = dynamic(() => import("./RecapPaper").then((m) => m.RecapPaper), { ssr: false });

export interface KitIslandScreenProps {
  readonly island: KitIsland;
  /** The island's challenges in island order; the clipboard holds one (useOpenChallenge picks which). */
  readonly challenges: readonly KitChallenge[];
  /** The page's ?challenge= value, or null when there is none. */
  readonly challengeParam: string | null;
  /** The kit the page's provider must hand out: "live" on the player route, "fixture" on the dev page. */
  readonly kitKind: RunKitKind;
  /** Offered the next challenge when Next challenge is pressed; true means the caller took over (its lesson comes first). */
  readonly onBeforeNext?: ((next: KitChallenge) => boolean) | null;
  /** True when that challenge's lesson opens first: the results button then says Next lesson. */
  readonly lessonFirst?: ((next: KitChallenge) => boolean) | null;
  /** Gives the Lesson mini button's action for a challenge, or null when the island has no lesson for its concept. */
  readonly lessonFor?: ((challenge: KitChallenge) => (() => void) | null) | null;
}

/** The page expected one kit and its provider handed out the other. */
export class RunKitKindMismatchError extends Error {
  constructor(expected: RunKitKind, actual: RunKitKind) {
    super(`The island kit screen expected the ${expected} run kit, and the page's provider handed out the ${actual} kit.`);
    this.name = "RunKitKindMismatchError";
  }
}

/** The clipboard's stamp: "Fixture run" on the FIXTURE kit only, never on a player route. */
function stampOf(kind: RunKitKind): string | null {
  return kind === "fixture" ? KIT_ISLAND_COPY.fixtureTag : null;
}

/** The results board for the open challenge (lib/ui/kit/board.ts), or null on a drone challenge. */
function useBoard(challenge: KitChallenge): KitBoard | null {
const lastRun = useSessionStore(selectLastRun);
  const lastCall = useSessionStore(selectLastCall(challenge.id));
  // The board holds its verdict until Bossy has acted the run out (design.md change 7): it is "out" while the reply is awaited and while it replays.
  const phase = useSessionStore(selectRunPhase);
  const running = phase === "waiting" || phase === "replay";
  return kitBoard(challenge, { lastRun, lastCall, running });
}

/** The open tab's file, as the clipboard shows it. */
interface EditorFile {
  /** The challenge and file the editor shows: the editor starts a fresh history when either changes (Next challenge, another tab). */
  readonly document: string;
  readonly name: string;
  readonly code: string;
  readonly readOnly: boolean;
  readonly onChange: (code: string) => void;
}

/** Every file of the challenge, the open one, and how to open another tab. */
interface EditorFiles {
  readonly files: readonly PlayerFile[];
  readonly file: EditorFile;
  readonly choose: (name: string) => void;
}

export interface Panels {
  readonly hintOpen: boolean;
  readonly skyOpen: boolean;
  readonly printoutOpen: boolean;
  readonly toggleHint: () => void;
  /** Bossy opens the hint note by himself (lib/ui/stuck.ts); it takes no focus. */
  readonly openHint: () => void;
  readonly toggleSky: () => void;
  readonly togglePrintout: () => void;
  readonly closePopovers: () => void;
}

/**
 * Opens the challenge in the session once the save is read, on its last submitted code, else its starter
 * (openingFiles), and gives those files for the clipboard to show until the session holds them. A challenge
 * this session has edits for keeps them (openChallenge). While the save is read: null (the clipboard shows the
 * starter, and Run waits for the save anyway).
 */
function useOpenInSession(challenge: KitChallenge): readonly PlayerFile[] | null {
  const snapshot = useSaveSnapshot();
  const opening = useMemo(() => openingFiles(challenge, snapshot), [challenge, snapshot]);
  const { id } = challenge;
  useEffect(() => {
    if (opening !== null) openChallenge({ id, starter: opening });
  }, [id, opening]);
  return opening;
}

const NO_EDIT = (): void => undefined;

/**
 * The session's files for the challenge, or `opening` (what it opens on) until the session holds them. The file the player has to
 * change opens first (the first one that is not read only); a settled run whose error points at another file opens that file's tab.
 * Edits in every tab stay in the session (setEditorFile), so switching tabs loses nothing.
 */
function useEditorFiles(objectiveId: string, opening: readonly PlayerFile[], model: KitViewModel): EditorFiles {
  const files = useSessionStore(selectEditorFiles(objectiveId)) ?? opening;
  const [chosen, setChosen] = useState<{ readonly document: string; readonly name: string } | null>(null);
  const first = firstEditable(files, objectiveId).name;
  const name = shownTab(files, chosen !== null && chosen.document === objectiveId ? chosen.name : null, first);
  const file = files.find((candidate) => candidate.name === name);
  if (file === undefined) throw new Error(`objective "${objectiveId}" has no file "${name}"`);
  const markedFile = model.markedLine?.file ?? null;
  const markedAt = model.markedLine?.line ?? null;
  const { diagnostics } = model;
  const choose = useCallback((next: string): void => setChosen({ document: objectiveId, name: next }), [objectiveId]);
  useErrorTab(files, markedFile, markedAt, diagnostics, choose);
  // A repair in another file opens that file's tab, as an error does.
  const repaired = useFixStore((state) => (state.shown !== null && state.shown.scope === objectiveId ? state.shown : null));
  const [tabbedFor, setTabbedFor] = useState<unknown>(null);
  if (tabbedFor !== repaired) {
    setTabbedFor(repaired);
    const first = repaired?.fixes[0];
    if (first !== undefined) choose(first.file);
  }
  const readOnly = file.readOnly === true;
  const onChange = useCallback((code: string): void => setEditorFile(objectiveId, name, code), [objectiveId, name]);
  return { files, file: { document: `${objectiveId}/${name}`, name, code: file.content, readOnly, onChange: readOnly ? NO_EDIT : onChange }, choose };
}

export function usePanels(): Panels {
  const [hintOpen, setHintOpen] = useState(false);
  const [skyOpen, setSkyOpen] = useState(false);
  const [printoutOpen, setPrintoutOpen] = useState(true);
  const toggleHint = useCallback((): void => setHintOpen((open) => !open), []);
  const openHint = useCallback((): void => setHintOpen(true), []);
  const toggleSky = useCallback((): void => setSkyOpen((open) => !open), []);
  const togglePrintout = useCallback((): void => setPrintoutOpen((open) => !open), []);
  const closePopovers = useCallback((): void => {
    setHintOpen(false);
    setSkyOpen(false);
  }, []);
  return { hintOpen, skyOpen, printoutOpen, toggleHint, openHint, toggleSky, togglePrintout, closePopovers };
}

/**
 * Picking a time stops the day cycle first, as the approved sample's popover does (its ui:time handler turns
 * the cycle off, then sets the preset). Otherwise the Day cycle switch would still read "on" while the island,
 * which follows the same rule, has stopped cycling.
 */
function pickTime(time: SkyTime): void {
  setCycle(false);
  setTime(time);
}

export function useSky(panels: Panels): SkyPlateProps {
  const time = useSkyStore(selectSkyTime);
  const cycle = useSkyStore(selectSkyCycle);
  const weather = useSkyStore(selectSkyWeather);
  return { open: panels.skyOpen, onToggle: panels.toggleSky, time, onTime: pickTime, cycle, onCycle: setCycle, weather, onWeather: setWeather };
}

/** Where the results card is: none, a pass celebrating before its card opens, or the card open. */
interface ResultsState {
  readonly open: boolean;
  readonly celebrating: boolean;
}

/** The "Bossy explains" card over the challenge's code: which card, whether it is open, and its buttons. */
interface CardOver {
  readonly card: ExplainCard;
  /** The challenge's own "New code" card (its first tab), or null when it has none. */
  readonly own: ExplainCard | null;
  /** The challenge's objective id: its briefing is the card's "Full task" tab. */
  readonly taskId: string;
  readonly open: boolean;
  readonly show: () => void;
  readonly close: () => void;
  /** The card's "All steps" button; null when the island has no lesson for the concept. */
  readonly allSteps: (() => void) | null;
}

function useKitKeys(model: KitViewModel, run: KitRun, panels: Panels, fold: ClipboardFold, results: ResultsState, over: CardOver | null): void {
  const covered = over !== null && over.open;
  const singleKeys = useSettingsStore(selectSingleKeys);
  useScreenKeys(
    {
      letters: singleKeys,
      blocked: false,
      hasHint: model.objective !== null && model.objective.hints.length > 0,
      popoverOpen: panels.hintOpen || panels.skyOpen,
      resultsOpen: results.open,
      canRun: covered || (model.runBlock === null && !results.celebrating),
    },
    {
      onRun: covered ? over.close : run.run,
      onClosePopover: panels.closePopovers,
      onCloseResults: run.closeResults,
      onMute: toggleMuted,
      onToggleHint: panels.toggleHint,
      onFoldClipboard: fold.toggleByPlayer,
      onResetView: () => requestCamera("reset"),
    },
  );
}

function useClipboard(model: KitViewModel, editorFiles: EditorFiles, panels: Panels, fold: ClipboardFold, tag: string | null, over: CardOver | null, below: ReactNode, stepSheet: CodeClipboardProps["sheet"], suggestSource: SuggestSource | null): CodeClipboardProps {
  const { file, files, choose } = editorFiles;
  const marked = markedLinesOf(model.markedLine, file.name);
  const shownFix = useFixStore((state) => state.shown);
  const fixMarks = fixesStanding(shownFix, file.document.split("/")[0], file.name, file.code);
  const printout = printoutOf(model.printout);
  const editor = (
    <KitEditor
      code={file.code}
      fileName={file.name}
      onChange={file.onChange}
      diagnostics={model.diagnostics}
      label={`${file.name} ${KIT_ISLAND_COPY.editorLabel}`}
      readOnly={file.readOnly}
      fontFamily={codeFontFamily}
      fallback={<CodeLines code={file.code} marked={marked} hanging={false} fixMarks={fixMarks} />}
      className={CODE_AREA_CLASS}
      markedLine={marked[0] ?? null}
      fixMarks={fixMarks}
      documentKey={file.document}
      suggest={suggestSource}
    />
  );
  return {
    fileName: file.name,
    tag,
    code: file.code,
    status: statusOf(model.run),
    markedLines: marked,
    // While Step by step is open its paper has the clipboard to itself: the printout strip waits (it comes back on close).
    printout: printout === null || stepSheet !== null ? null : { ...printout, expanded: panels.printoutOpen, onToggle: panels.togglePrintout },
    folded: fold.folded,
    onFoldChange: fold.setByPlayer,
    editor,
    onReach: requestMonaco,
    paperKey: file.document,
    headNote: file.readOnly ? KIT_COPY.readOnly : null,
    below,
    fileTabs: files.length > 1 ? { tabs: tabsOf(files), active: file.name, onSelect: choose } : null,
    sheet: stepSheet ?? (over !== null && over.open ? { title: over.own !== null ? over.own.title : over.card.title, tabs: cardHasTabs(over.card.topic, over.taskId, over.own !== null), body: <ExplainCardBody key={over.taskId} card={over.card} own={over.own} onAllSteps={over.allSteps} taskId={over.taskId} /> } : null),
  };
}

interface ScreenParts {
  /** Home Farm's menu gets its "My farm" line. */
  readonly farmMenu: boolean;
  readonly model: KitViewModel;
  readonly run: KitRun;
  readonly panels: Panels;
  readonly code: CodeClipboardProps;
  readonly sky: SkyPlateProps;
  readonly muted: boolean;
  readonly results: ResultsState;
  /** Next challenge on the results sheet; null on the island's last challenge. */
  readonly onNext: (() => void) | null;
  readonly board: KitBoard | null;
  /** The hint note's open hints for this challenge (lib/ui/kit/hintLadder.ts). */
  readonly ladder: HintLadder;
  /** The Lesson mini button's action; null when there is no lesson for the challenge. */
  readonly onLesson: (() => void) | null;
  /** The card over the code, when the challenge's topic has one. */
  readonly over: CardOver | null;
  /** The results paper's extras: best, row, the closest bar, the gold stamp. */
  readonly extras: ResultsExtras | null;
  /** The words on the results paper's main button. */
  readonly nextLabel: string;
}

function screenProps({ farmMenu, model, run, panels, code, sky, muted, results, onNext, nextLabel, board, ladder, onLesson, over, extras }: ScreenParts): KitScreenProps {
  const ticket = model.objective;
  if (ticket === null) throw new Error("the island kit screen has no objective to show");
  const plank = results.celebrating ? CELEBRATION_PLANK : plankOf(model);
  return {
    island: { id: model.island.id, kicker: islandKicker(model.island.order), name: model.island.name },
    farmMenu,
    objective: { objective: ticket.sign, hints: ticket.hints, hintsOpen: ladder.open, onNextHint: ladder.next, hintOpen: panels.hintOpen, onHintToggle: panels.toggleHint, onLesson },
    level: model.level,
    coins: model.coins,
    crops: model.run.kind === "running" ? (model.cropsThisRun ?? 0) : model.lifetimeCrops,
    cropsMode: model.run.kind === "running" ? "run" : "all",
    sky,
    sound: { muted, onToggle: toggleMuted },
    code,
    run: over !== null && over.open ? { state: "idle", disabled: false, label: KIT_COPY.gotIt, phase: null, tagged: false, onRun: over.close } : { ...plank, onRun: run.run },
    results: {
      open: results.open,
      rows: resultRows(model.results),
      xp: model.results?.xp ?? null,
      extras,
      next: onNext === null ? null : { label: nextLabel, onNext },
      againDisabled: plank.disabled,
      onAgain: run.run,
      onClose: run.closeResults,
    },
    view: { onTour: () => requestCamera("tour"), onReset: () => requestCamera("reset") },
    veil: null,
    board,
  };
}

/** The results paper's extras for a passed run: from the run's reward (best, row, mastery) and the save (the closest bar). null before a pass. */
function useResultsExtras(model: KitViewModel, islandId: string, objective: KitObjectiveSource): ResultsExtras | null {
  const getKit = useRunKitGetter();
  const progress = useSaveProgress();
  const pass = model.results === null ? null : model.results.extras;
  const masteredTitle = useExplainCard(pass?.mastered[0] ?? "")?.title ?? pass?.mastered[0] ?? null;
  return useMemo(() => {
    if (pass === null || model.results === null) return null;
    let bar = null;
    if (progress !== null) {
      const { level, into, needed } = levelProgress(progress.save.xp.total);
      const order = listIslands();
      const after = order[order.findIndex((entry) => entry.id === islandId) + 1];
      const need = getOpenHere().length === 0 && after !== undefined && !isIslandOpen(progress.save, after.id) ? chainNeed(progress.save, progress.registry, after.id) : null;
      bar = closestBar({ level, into, needed }, need === null || after === undefined ? null : { have: need.have, required: need.required, next: after.name });
    }
    const concept = conceptOf(objective);
    const kit = getKit();
    const content = practiceContentOf(kit.registry);
    const questions = content.practiceOf(concept);
    const today = todayKey();
    const goldState_ = progress === null ? "not-yet" : goldState(progress.save, concept, today);
    const gold =
      progress !== null && questions.length === 2 && (goldState_ === "ready" || goldState_ === "tomorrow")
        ? {
            quiet: goldState_ === "tomorrow",
            onGo: (): void => {
              const missing = goldMissing(progress.save, concept);
              const cards = missing.map((kind) => ({ concept, kind, step: kind === "predict-2" ? questions[0] : questions[1], filler: false, tries: 0 }));
              usePracticeStore.getState().start(cards, "lesson", concept);
            },
          }
        : null;
    return {
      gold,
      best: pass.best,
      rightRow: pass.rightRow,
      bar,
      mastered: pass.mastered.map((code, index) => ({ title: index === 0 && masteredTitle !== null ? masteredTitle : code, xp: MASTERY_XP })),
    };
  }, [pass, model.results, progress, islandId, masteredTitle, objective, getKit]);
}

export function KitIslandScreen({ island, challenges, challengeParam, kitKind, onBeforeNext = null, lessonFirst = null, lessonFor = null }: KitIslandScreenProps): ReactElement {
  const getKit = useRunKitGetter();
  const opened = useOpenChallenge(challenges, challengeParam);
  const objective = opened.challenge;
  useEffect(() => {
    const actual = getKit().kind;
    if (actual !== kitKind) throw new RunKitKindMismatchError(kitKind, actual);
  }, [getKit, kitKind]);
  const opening = useOpenInSession(objective);
  // The open challenge is kept, so Back to the game, the Map and the Title screen bring the player back to it (lib/ui/kit/place.ts).
  const { id: openId } = objective;
  useEffect(() => keepChallengeId(island.id, openId), [island.id, openId]);
  const root = useRef<HTMLDivElement>(null);
  const onNext = useNextChallenge(opened, getKit, root, onBeforeNext);
  const nextLabel = opened.next !== null && lessonFirst !== null && lessonFirst(opened.next) ? KIT_ISLAND_COPY.nextLesson : KIT_ISLAND_COPY.nextChallenge;
  const run = useKitRun(island, objective);
  const { model } = run;
  // The soft tone lands with Right or Not yet on the clipboard: the run state turns passed or not-yet only once Bossy has acted it out.
  // A pass that is the 2nd or more in a row also throws a ring of sparkles, more for each (lib/stores/rightRow.ts): effects only, never XP.
  const rowNow = model.results === null ? 0 : model.results.extras.rightRow;
  const sparkedFor = useRef<unknown>(null);
  useEffect(() => {
    if (model.run.kind !== "passed" || model.results === null || rowNow < 2 || sparkedFor.current === model.results) return;
    sparkedFor.current = model.results;
    fireStepWin(null, rowNow);
  }, [model.run.kind, model.results, rowNow]);
  useAnswerTone(model.run.kind === "passed" ? "right" : model.run.kind === "not-yet" ? "wrong" : null, model.run.kind, objective.id);
  const open = useResultsDelay(run.passedRun, useMotionPolicy() === "reduce");
  const results: ResultsState = { open, celebrating: model.results !== null && !open };
  const resultsExtras = useResultsExtras(model, island.id, objective);
  const panels = usePanels();
  // A pass keeps the fold it had while running through the celebration, and while its card is open.
  const fold = useClipboardFold({ busy: model.run.kind === "running" || model.results !== null, root });
  useClipboardInsets(root, fold.folded);
  usePublishFieldView(objective.id, objective.startField);
  const card = useExplainCard(conceptOf(objective));
  const own = useExplainCard(objective.id);
  const [cardFor, setCardFor] = useState<string | null>(null);
  // A challenge's own "New code" card opens by itself once per page load: when the challenge is not passed, its code is still the starter, and the card was not shown yet.
  const gate = saveGate(useSaveSnapshot());
  const passedHere = gate.kind === "ready" && gate.save.progress.objectives[objective.id]?.status === "passed";
  const codeNow = useSessionStore(selectEditorFiles(objective.id)) ?? opening ?? objective.starter;
  const starterKept = codeNow.every((file) => objective.starter.find((start) => start.name === file.name)?.content === file.content);
  const saveRead = gate.kind === "ready" && opening !== null;
  const autoWanted = own !== null && card !== null && saveRead && !passedHere && starterKept && !ownCardShown(objective.id);
  const [, rerender] = useState(0);
  const cardOpen = card !== null && (cardFor === objective.id || autoWanted);
  const closeCard = useCallback((): void => {
    markOwnCardShown(objective.id);
    setCardFor(null);
    rerender((n) => n + 1);
  }, [objective.id]);
  const allSteps = lessonFor === null ? null : lessonFor(objective);
  const over: CardOver | null = useMemo(
    () => (card === null ? null : { card, own, taskId: objective.id, open: cardOpen, show: () => setCardFor(objective.id), close: closeCard, allSteps: allSteps === null ? null : () => { handCardOn(card.topic); allSteps(); } }),
    [card, own, cardOpen, objective.id, allSteps, closeCard],
  );
  useSheetFocus(root, cardOpen ? "card" : null);
  const { setByPlayer: setFolded } = fold;
  useEffect(() => {
    if (cardOpen) setFolded(false);
  }, [cardOpen, setFolded]);
  useEffect(() => {
    if (!cardOpen) return undefined;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || panels.hintOpen || panels.skyOpen) return;
      event.preventDefault();
      closeCard();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cardOpen, panels.hintOpen, panels.skyOpen, closeCard]);
  useKitKeys(model, run, panels, fold, results, over);
  const editorFiles = useEditorFiles(objective.id, opening ?? objective.starter, model);
  const ladder = useHintLadder(objective.id, objective.hints.length);
  // Show me (founder 2026-12-22): the challenge is not passed, every hint is open and 2 counted wrong runs unlocked the answer; never while a run goes or Bossy still acts.
  const answer = useAnswer(objective.id);
  const phase = useSessionStore(selectRunPhase);
  const unlocked = gate.kind === "ready" && gate.save.progress.objectives[objective.id]?.solutionUnlocked === true;
  const acting = phase === "waiting" || phase === "replay" || model.run.kind === "running" || results.celebrating || results.open;
  const showMeOpen = answer !== null && unlocked && !passedHere && ladder.open >= objective.hints.length && !acting && !cardOpen;
  const recapOn = gate.kind === "ready" && !acting && !cardOpen && recapShows(gate.save.progress.objectives[objective.id]);
  const showMe = (): void => {
    if (answer === null) return;
    const result = getKit().viewSolution(objective.id);
    if (!result.ok) throw new Error(`Show me was refused for "${objective.id}": ${result.reason}`);
    for (const file of answer) setEditorFile(objective.id, file.name, file.content);
  };
  // The suggestion list: names met in the lessons up to this challenge's concept and in the starter code (lib/editor/suggest.ts).
  const suggestSource = useSuggestSource({ taskId: objective.id, given: objective.starter.map((file) => file.content) });
  // Step by step (owner pick "On the clipboard", look 1): after a run, right or wrong, a button beside Run; its paper takes the clipboard's place.
  // The button waits while a run is on or the pass is still celebrating; the open results paper does not stop it (it steps aside while Step by step is open).
  const stepper = useStepByStep(useLastRun(objective.id), phase === "waiting" || phase === "replay" || model.run.kind === "running" || results.celebrating || cardOpen);
  useEffect(() => {
    if (stepper.open) setFolded(false);
  }, [stepper.open, setFolded]);
  // "Bossy flies in" waits until Bossy has acted the run out and the results card is gone (lib/stores/flyIn.ts): what the run opened is
  // saved the moment its answer arrives, seconds before the card comes up.
  const signWaits = acting || stepper.open;
  useEffect(() => {
    useFlyIn.getState().setResultsBusy(signWaits);
    return () => useFlyIn.getState().setResultsBusy(false);
  }, [signWaits]);
  // Bossy helps by himself (owner pick 2026-12-23, lib/ui/stuck.ts): after 2 wrong runs or 2 quiet minutes the next hint opens; after the last one
  // Show me opens too and glows. The note opened once (by a click or by Bossy) counts as seen; a reload starts the hints again.
  const wordsOpen = useWords((state) => state.open);
  const flySign = useFlyIn((state) => state.sign !== null);
  const [noteSeenFor, setNoteSeenFor] = useState<string | null>(null);
  if ((panels.hintOpen || ladder.open > 1) && noteSeenFor !== objective.id) setNoteSeenFor(objective.id);
  const hintTotal: number = objective.hints.length;
  const quiet = gate.kind === "ready" && !passedHere && !acting && !cardOpen && !stepper.open && !wordsOpen && !panels.skyOpen && !flySign;
  const helpTick = useHelpTick(panels.hintOpen, ladder.open);
  const { openHint } = panels;
  const { next: nextHint } = ladder;
  const unlockQuietly = (): void => {
    if (unlocked) return;
    const kit = getKit();
    void import("@/lib/ui/run/unlockNow").then(({ unlockNow }) => unlockNow(kit, objective.id));
  };
  const sameRuns = useSameRuns(objective.id);
  useStuck({
    taskKey: objective.id,
    wrongRuns: (gate.kind === "ready" ? (gate.save.progress.objectives[objective.id]?.notRightRuns ?? 0) : 0) + sameRuns,
    quiet,
    helpTick,
    onHelp: () => {
      if (hintTotal === 0) return;
      if (noteSeenFor !== objective.id) openHint();
      else if (ladder.open < hintTotal) {
        nextHint();
        openHint();
      } else unlockQuietly();
    },
  });
  const paper = useClipboard(model, editorFiles, panels, fold, stampOf(kitKind), over, <><FixNote lines={run.fix.lines} ask={run.fix.ask} onPick={run.fix.pick} /><ShowMeRow open={showMeOpen} glow onShow={showMe} />{recapOn && card !== null && <RecapPaper card={card} onFullLesson={() => over?.show()} />}</>, stepper.sheet, suggestSource);
  // The row of code signs (lib/ui/signs.ts) reads the goal, the hints and the code on the paper; never on a card, the results paper, step by step or a read-only file. A passed challenge keeps it: its code can be changed and run again.
  const signsShown = !cardOpen && !stepper.open && !results.open && !results.celebrating && editorFiles.file.readOnly !== true;
  const signsTask = useMemo(() => {
    const files = answer ?? [];
    const start = files.map((file) => objective.starter.find((own) => own.name === file.name)?.content ?? "").join("\n");
    return { start, finished: answer === null ? null : files.map((file) => file.content).join("\n"), hints: objective.hints };
  }, [answer, objective]);
  const code = { ...paper, resultTick: stepper.closes, signs: signsShown ? { task: signsTask, language: "java" as const, disabled: acting } : null };
  const sky = useSky(panels);
  const muted = useSettingsStore(selectMuted);
  const board = useBoard(objective);
  return (
    <div ref={root} data-kit-island={island.id}>
      <KitScreen {...screenProps({ farmMenu: island.id === "home-farm" && gate.kind === "ready" && farmIsOpen(gate.save), model, run, panels, code, sky, muted, results: stepper.open ? { ...results, open: false } : results, onNext, nextLabel, board, ladder, onLesson: over !== null ? over.show : allSteps, over, extras: resultsExtras })}>
        {stepper.button}
        {stepper.reads}
        {/* A passed challenge always has a way on, also after its results are closed (owner pick "Next lesson, left of Run", 2026-12-24). */}
        {passedHere && onNext !== null && !cardOpen && !stepper.open && !acting && (
          <button type="button" className={cx(styles["menu-tag"], styles["side-plank"], styles["next-plank"])} data-kit-part="nextPlank" onClick={onNext}>
            {nextLabel}
          </button>
        )}
      </KitScreen>
    </div>
  );
}
