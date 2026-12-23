"use client";
/**
 * The island kit screen's run: the kit view model from the page's run controller (the live kit on
 * /island/home-farm, the FIXTURE kit on the dev page), the session phase, the save, [world]'s playback and
 * backend's run note (lib/client/runNote.ts), plus the actions.
 * Run and Run again go through the page's loop; Close and Escape on the results end the result. Nobody else
 * ends a replay, so this hook calls the loop's finishReplay when the replay clock stops on its last frame.
 * A loop that rejects (a bug, never a run outcome) is thrown in render, for the error page.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePublishWrongTiles } from "@/components/screens/useWorldInsets";
import { judgedTheCode, runNote, sameCodeNote, type ShowMeProgress } from "@/lib/client/runNote";
import type { PlaybackSnapshot } from "@/lib/sim/playbackController";
import { selectFrameCount, selectFrameIndex, useCropsThisRun, usePlaybackPage, usePlaybackStore, useRunPhase } from "@/lib/stores/playback";
import { selectEditorFiles, selectSessionPhase, setEditorFile, sourceFiles, useSessionStore } from "@/lib/stores/session";
import type { FixNoteProps } from "@/components/screens/kit/FixNote";
import { askStanding, clearFix, fixSentences, showAsk, showFixes, useFixStore, withWord } from "@/lib/ui/kit/fixState";
import { wrongTilesShown } from "@/lib/ui/wrongTilesShown";
import { buildKitViewModel, type KitIsland, type KitObjectiveSource, type KitViewModel } from "@/lib/ui/kit/viewModel";
import { pageLoop, usePageRunState } from "@/lib/ui/loop";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import type { RunDone } from "@/lib/ui/runTypes";
import { bumpSameRun } from "@/lib/ui/sameRuns";
import { useAnswer } from "@/lib/ui/answersContext";
import { useHintLadder } from "@/lib/ui/kit/hintLadder";
import { useSaveSnapshot } from "@/lib/ui/saveHooks";
import { saveGate } from "@/lib/ui/saveStatus";
import { isRunShown, SHOWN_MAX_SECONDS, useRunShownStore } from "@/lib/stores/runShown";
import { passedChallenges } from "./useOpenChallenge";

/** Extra seconds the page waits beyond the host's own bound, so the host's moment comes first. */
const HOST_GRACE_SECONDS = 0.5;

export interface KitRun {
  readonly model: KitViewModel;
  /**
   * The passed run whose results the card shows: the controller's settled run, one object for the whole result
   * (the model's results are rebuilt whenever the model is), so the card's delay keys on it. Null otherwise.
   */
  readonly passedRun: RunDone | null;
  /** Run, Run again and Mod+Enter. */
  readonly run: () => void;
  /** Close and Escape on the results sheet. */
  readonly closeResults: () => void;
  /** Autocorrect's words under the code: the repairs, or the question with its 2 words. */
  readonly fix: { readonly lines: readonly string[]; readonly ask: FixNoteProps["ask"]; readonly pick: (word: string) => void };
}

/** The run's files with autocorrect's repaired text put in: what the screen holds after a repair, and what "the same code" compares. */
function withRepaired(files: ReadonlyArray<{ readonly name: string; readonly content: string }>, repaired: ReadonlyArray<{ readonly name: string; readonly content: string }> | undefined): ReadonlyArray<{ readonly name: string; readonly content: string }> {
  if (repaired === undefined) return files;
  return files.map((file) => repaired.find((fixed) => fixed.name === file.name) ?? file);
}

/** The replay clock stopped by itself on the last frame (a player's pause or seek is not the end). */
export function endedOnLastFrame(state: PlaybackSnapshot, previous: PlaybackSnapshot): boolean {
  const last = state.frameCount - 1;
  return previous.playing && !state.playing && state.cause === "clock" && state.frameCount > 0 && state.frameIndex === last;
}

/**
 * The replay's end is not the run's end: the verdict, "Not yet", the missed tiles and the results wait until the island
 * has shown what the code did (lib/stores/runShown.ts; design.md change 7). Without WebGL the 2D board says so. With nobody
 * to say so (the map), the wait ends SHOWN_MAX_SECONDS after the clock stopped, plus a little for the host's own bound to come first.
 */
export function waitForShownRun(finish: () => void): () => void {
  let waiting: { readonly target: object; readonly timer: ReturnType<typeof setTimeout> } | null = null;
  const stop = (): void => {
    if (waiting !== null) clearTimeout(waiting.timer);
    waiting = null;
  };
  const done = (): void => {
    stop();
    finish();
  };
  const offPlayback = usePlaybackStore.subscribe((state, previous) => {
    if (endedOnLastFrame(state, previous)) {
      stop();
      if (isRunShown(state.target)) finish();
      else waiting = { target: state.target, timer: setTimeout(done, (SHOWN_MAX_SECONDS + HOST_GRACE_SECONDS) * 1000) };
    } else if (waiting !== null && (state.playing || state.target !== waiting.target)) stop();
  });
  const offShown = useRunShownStore.subscribe((state) => {
    if (waiting !== null && state.shown === waiting.target) done();
  });
  return () => {
    stop();
    offPlayback();
    offShown();
  };
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

/** The code a run would send, as one string: two runs of equal text have equal keys. */
function codeKey(files: ReturnType<ReturnType<typeof selectEditorFiles>>): string | null {
  return files === null ? null : JSON.stringify(sourceFiles(files));
}

/**
 * The level, the XP and the coins on the signs move with the verdict: the save has them as soon as the reply is in, so while
 * a run is out or Bossy still acts, the signs keep the numbers from before it (design.md change 7).
 */
function useWaitingSigns(model: KitViewModel): KitViewModel {
  const running = model.run.kind === "running";
  const { level, coins, lifetimeCrops } = model;
  const [kept, setKept] = useState({ level, coins, lifetimeCrops });
  if (!running && (kept.level !== level || kept.coins !== coins || kept.lifetimeCrops !== lifetimeCrops)) setKept({ level, coins, lifetimeCrops });
  return useMemo(() => (running ? { ...model, level: kept.level, coins: kept.coins, lifetimeCrops: kept.lifetimeCrops } : model), [running, model, kept]);
}

export function useKitRun(island: KitIsland, objective: KitObjectiveSource): KitRun {
  const getKit = useRunKitGetter();
  const controller = usePageRunState();
  const sessionPhase = useSessionStore(selectSessionPhase);
  const save = useSaveSnapshot();
  const runPhase = useRunPhase();
  const cropsThisRun = useCropsThisRun();
  const frameIndex = usePlaybackPage(selectFrameIndex);
  const frameCount = usePlaybackPage(selectFrameCount);
  const [failure, setFailure] = useState<Error | null>(null);
  // The first failed run says what the hidden tests are, and so does each one after it until a challenge has been passed.
  const passed = passedChallenges(save);
  const explainHiddenTests = passed !== null && passed.size === 0;
  const files = useSessionStore(selectEditorFiles(objective.id));
  const key = codeKey(files);
  // What the note says to do next must be true now: it reads the hints that are open, the save's count of runs that were not right, and the answer.
  const ladder = useHintLadder(objective.id, objective.hints.length);
  const hasAnswer = useAnswer(objective.id) !== null;
  const gate = saveGate(save);
  const record = gate.kind === "ready" ? gate.save.progress.objectives[objective.id] : undefined;
  const hintsClosed = ladder.open < objective.hints.length;
  const notRightRuns = record?.notRightRuns ?? 0;
  const unlocked = record?.solutionUnlocked === true && record.status !== "passed";
  const showMe: ShowMeProgress = useMemo(() => ({ hintsClosed, answerReady: hasAnswer, notRightRuns, unlocked }), [hintsClosed, hasAnswer, notRightRuns, unlocked]);
  // The last run that did not pass, by challenge and code (a reply that never judged the code does not count), and the
  // code a Run was refused on because it matched: the note shows until the code changes.
  const lastNotPassed = useRef<{ readonly objectiveId: string; readonly key: string } | null>(null);
  const [repeated, setRepeated] = useState<{ readonly objectiveId: string; readonly key: string } | null>(null);
  const built = useMemo(
    () =>
      buildKitViewModel({
        island,
        objective,
        controller,
        sessionPhase,
        save,
        runPhase,
        cropsThisRun,
        playback: { frameIndex, frameCount },
        note: (response) => runNote(response, { explainHiddenTests, files: files ?? undefined, start: objective.starter, showMe }),
      }),
    [island, objective, controller, sessionPhase, save, runPhase, cropsThisRun, frameIndex, frameCount, explainHiddenTests, files, showMe],
  );
  useEffect(() => {
    if (controller.phase !== "done" || !judgedTheCode(controller.response)) return;
    const { response, submission } = controller;
    if (response.status === "ok" && response.verdict === null) return;
    const cleared = response.status === "ok" && response.verdict !== null && response.verdict.passed;
    // After a repair the code that ran is the repaired text: Run on it again is "the same code".
    lastNotPassed.current = cleared ? null : { objectiveId: submission.objectiveId, key: JSON.stringify(withRepaired(submission.files, response.repaired)) };
  }, [controller]);
  // Autocorrect (owner pick "Bossy fixes it"): the repaired text goes into the editor (an edit Undo can take back), the changed words are
  // marked, and the note says so. Two words that fit equally well ask instead and change nothing. Once per reply.
  const shownFor = useRef<unknown>(null);
  useEffect(() => {
    if (controller.phase !== "done" || controller.submission.objectiveId !== objective.id || shownFor.current === controller.response) return;
    shownFor.current = controller.response;
    const { response, submission } = controller;
    if (response.fixes !== undefined && response.repaired !== undefined) {
      const texts: Record<string, string> = {};
      for (const file of response.repaired) {
        setEditorFile(objective.id, file.name, file.content);
        texts[file.name] = file.content;
      }
      showFixes(objective.id, response.fixes, texts);
    } else if (response.ask !== undefined) {
      const typed = submission.files.find((file) => file.name === response.ask?.file);
      if (typed !== undefined) showAsk(objective.id, response.ask, typed.content);
    }
  }, [controller, objective.id]);
  const sameCode = repeated !== null && repeated.objectiveId === objective.id && repeated.key === key && controller.phase !== "running";
  const model = useWaitingSigns(useMemo(() => (sameCode ? { ...built, run: sameCodeNote(), markedLine: null } : built), [built, sameCode]));
  useEffect(() => waitForShownRun(() => pageLoop(getKit).finishReplay()), [getKit]);
  const run = useCallback((): void => {
    const last = lastNotPassed.current;
    if (key !== null && last !== null && last.objectiveId === objective.id && last.key === key && controller.phase !== "running") {
      bumpSameRun(objective.id);
      setRepeated({ objectiveId: objective.id, key });
      return;
    }
    setRepeated(null);
    clearFix();
    pageLoop(getKit)
      .run(objective)
      .catch((error: unknown) => setFailure(asError(error)));
  }, [getKit, objective, key, controller.phase]);
  const shown = useFixStore((state) => state.shown);
  const standing = files === null ? [] : sourceFiles(files);
  const fixSay = fixSentences(shown, objective.id, standing);
  const asked = askStanding(shown, objective.id, standing);
  // A press puts the word in and runs: not a wrong run, not a typo run (progress.ts leaves an asked reply out).
  const pick = useCallback(
    (word: string): void => {
      if (asked === null) return;
      const typed = standing.find((file) => file.name === asked.ask.file);
      if (typed === undefined) return;
      setEditorFile(objective.id, typed.name, withWord(typed.content, asked.ask, word));
      clearFix();
      setRepeated(null);
      pageLoop(getKit)
        .run(objective)
        .catch((error: unknown) => setFailure(asError(error)));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `asked` and `standing` are rebuilt from the store and the files each render
    [getKit, objective, shown, files],
  );
  const closeResults = useCallback((): void => pageLoop(getKit).dismissResult(), [getKit]);
  // The tiles the failed run got wrong go to the world once the replay has ended and the note shows (design.md change 6).
  // They stay while the code is the code that ran: the results card and the hints open and close without taking them off.
  const settled = controller.phase === "done" && controller.submission.objectiveId === objective.id && sessionPhase !== "playing" && sessionPhase !== "submitting";
  usePublishWrongTiles(
    wrongTilesShown({
      tiles: settled && judgedTheCode(controller.response) && controller.response.verdict?.passed !== true ? (controller.response.run?.wrongTiles ?? null) : null,
      replayEnded: settled,
      ranCode: controller.phase === "done" ? JSON.stringify(controller.submission.files) : null,
      nowCode: key,
    }),
  );
  if (failure !== null) throw failure;
  const passedRun = model.results !== null && controller.phase === "done" ? controller : null;
  return { model, passedRun, run, closeResults, fix: { lines: fixSay, ask: asked === null ? null : { text: asked.text, options: asked.ask.options }, pick } };
}
