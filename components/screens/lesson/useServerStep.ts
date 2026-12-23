"use client";
/**
 * The run of a server-run lesson step on the screen (Tweak, Fix, Write): the text of the player's part (kept per step while
 * the page is open), Run through the kit's step session, the newest result, Show me, and the session's view (hints). The
 * session counts the wrong runs, pays the XP and holds the hints (lib/client/stepSession.ts); this hook only keeps what
 * the screen shows:
 * - a second press while a run is out is ignored (the plank also shows its running face and takes no press);
 * - a reply that arrives after the player left the step changes nothing on the screen (an epoch, bumped on leaving);
 * - Bossy acts out the reply's case 0 on the island, through the session store's stageReplay as Watch does. The engine's
 *   frames carry no source lines, so no line is lit. The answer (verdict, hints, the plank) waits until he is done (design.md
 *   change 7), as a challenge's does. A right answer gets its small win (a hop and sparkles, lib/stores/stepWin.ts) with it.
 * A reply the screen cannot show is thrown in render, for the error page, never hidden.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isIslandId } from "@/components/world/islands/registry";
import { bumpSameRun } from "@/lib/ui/sameRuns";
import { SAME_CODE_LINE, judgedTheCode } from "@/lib/client/runNote";
import type { StepRef, StepView } from "@/lib/client/stepSession";
import { waitForShownRun } from "@/components/screens/kitIsland/useKitRun";
import { usePublishWrongTiles } from "@/components/screens/useWorldInsets";
import type { WrongTile } from "@/lib/runner/contract";
import { FarmModel } from "@/lib/sim/farmModel";
import { usePlaybackStore } from "@/lib/stores/playback";
import { clearRun, useSessionStore } from "@/lib/stores/session";
import { clearStepWin, fireStepWin } from "@/lib/stores/stepWin";
import { draftOf, keepDraft } from "@/lib/ui/kit/stepDrafts";
import { partFrom, partOf, programWith, type LessonStep, type ServerPart } from "@/lib/ui/lessonSteps";
import { askStanding, clearFix, fixSentences, showAsk, showFixes, useFixStore, withWord } from "@/lib/ui/kit/fixState";
import type { FixNoteProps } from "@/components/screens/kit/FixNote";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import { watchFallback } from "@/lib/ui/watchPace";
import { wrongTilesShown } from "@/lib/ui/wrongTilesShown";
import { hasReplayStart, type Diagnostic } from "@/lib/ui/runTypes";
import type { ResultLine } from "./LessonSheet";
import { stepResultView } from "./stepResult";

const NO_VIEW: StepView = { wrongRuns: 0, hintLevel: 0, canShowMe: false, answerShown: false, done: false };
let replays = 0;

export interface ServerStep {
  /** The player's part: the token, the block's lines or the file. Empty for a browser step. */
  readonly text: string;
  readonly setText: (text: string) => void;
  readonly running: boolean;
  /** The newest result's lines (empty before the first run, or once Show me ran). */
  readonly lines: readonly ResultLine[];
  /** Whether a run has answered since the step opened. */
  readonly ran: boolean;
  /** How many runs have answered since the step opened (the clipboard scrolls a new result into view, even a repeated one). */
  readonly runs: number;
  readonly markedLine: number | null;
  readonly diagnostics: readonly Diagnostic[];
  /** The step is finished here: passed, or the answer shown. */
  readonly solved: boolean;
  /** Show me put the answer in. */
  readonly answerShown: boolean;
  readonly view: StepView;
  readonly run: () => void;
  readonly showMe: () => void;
  /** Bossy helps by himself: unlocks the next hint, or Show me (lib/client/stepSession.ts). */
  readonly help: (want: "hint" | "showMe") => void;
  /** Autocorrect's words under the code: the repairs, or the question with its 2 words (a press puts the word in and runs). */
  readonly fix: { readonly lines: readonly string[]; readonly ask: FixNoteProps["ask"]; readonly pick: (word: string) => void };
}

interface Work {
  readonly stepId: string;
  readonly running: boolean;
  readonly lines: readonly ResultLine[];
  readonly ran: boolean;
  readonly runs: number;
  readonly markedLine: number | null;
  readonly diagnostics: readonly Diagnostic[];
  readonly solved: boolean;
  readonly answerShown: boolean;
  /** The newest failed run's wrong tiles (engine run.wrongTiles), null for none; they go to the world once its replay has ended. */
  readonly wrongTiles: ReadonlyArray<WrongTile> | null;
  /** The code the run that got those tiles wrong was sent with: the tiles stay while the editor still holds it. */
  readonly wrongFor: string | null;
  /** How many frames that run's replay has: the playback is over when it holds that many and stands on the last. */
  readonly replayFrames: number;
  /** While a run is out: the session's view from before it, so a hint that opens never tells the answer early. */
  readonly heldView: StepView | null;
}

/**
 * Stages a reply's replay, then calls `show` once the island has shown it: at once when no island is on the screen, and after
 * the Watch's own wait when the island does not take the replay. Returns the way to drop it.
 */
export function showOnceActedOut(stage: () => void, show: () => void): () => void {
  const { target } = usePlaybackStore.getState();
  if (!(target instanceof FarmModel)) {
    stage();
    show();
    return () => undefined;
  }
  const drops: (() => void)[] = [];
  const drop = (): void => drops.forEach((off) => off());
  const finish = (): void => {
    drop();
    show();
  };
  drops.push(
    waitForShownRun(finish),
    watchFallback(() => usePlaybackStore.getState().target !== target, finish),
  );
  stage();
  return drop;
}

function fresh(stepId: string): Work {
  return { stepId, running: false, lines: [], ran: false, runs: 0, markedLine: null, diagnostics: [], solved: false, answerShown: false, wrongTiles: null, wrongFor: null, replayFrames: 0, heldView: null };
}

function initialText(step: LessonStep, restart: boolean): string {
  if (step.server === null) return "";
  return (restart ? undefined : draftOf(step.id)) ?? partOf(step.server.source, step.server.region);
}

function refOf(step: LessonStep, server: ServerPart): StepRef {
  if (step.kind !== "tweak" && step.kind !== "fix" && step.kind !== "write") throw new RangeError(`step "${step.id}" has no server kind`);
  return { id: step.id, kind: step.kind, wrapper: server.wrapper };
}

/** `restart`: a practice question starts from the lesson's original code, never from what the player typed in the lesson. */
export function useServerStep(step: LessonStep, islandId: string, saveReady: boolean, restart = false): ServerStep {
  const getKit = useRunKitGetter();
  const server = step.server;
  const [work, setWork] = useState<Work>(() => fresh(step.id));
  const [typed, setTyped] = useState<{ readonly stepId: string; readonly text: string }>(() => ({ stepId: step.id, text: initialText(step, restart) }));
  const [failure, setFailure] = useState<Error | null>(null);
  const active = work.stepId === step.id ? work : fresh(step.id);
  if (work.stepId !== step.id) setWork(active);
  const text = typed.stepId === step.id ? typed.text : initialText(step, restart);
  if (typed.stepId !== step.id) setTyped({ stepId: step.id, text });
  /** Bumped when the player leaves the step: a reply that was out for the old one is dropped. */
  const epoch = useRef(0);
  const out = useRef(false);
  /** Drops an answer that is waiting for Bossy. */
  const dropWaiting = useRef<() => void>(() => undefined);
  /** The program of the step's last run that did not pass (a reply that never judged the code does not count): Run on it again sends nothing. */
  const lastNotPassed = useRef<{ readonly stepId: string; readonly program: string } | null>(null);

  // The session's view of this step (wrong runs, hints, Show me), re-read on every change the session reports. The kit
  // exists only in the browser, so the server render reads the empty view.
  const seenView = useRef<StepView>(NO_VIEW);
  const subscribe = useCallback((listener: () => void): (() => void) => (server === null ? () => undefined : getKit().stepSession.subscribe(listener)), [getKit, server]);
  const read = useCallback((): StepView => {
    if (server === null) return NO_VIEW;
    const next = getKit().stepSession.view(refOf(step, server));
    const known = seenView.current;
    const same = known.wrongRuns === next.wrongRuns && known.hintLevel === next.hintLevel && known.canShowMe === next.canShowMe && known.answerShown === next.answerShown && known.done === next.done;
    if (!same) seenView.current = next;
    return seenView.current;
  }, [getKit, server, step]);
  const view = useSyncExternalStore(subscribe, read, () => NO_VIEW);

  // Leaving the step (or the screen) drops a reply still out and takes the step's replay off the island.
  useEffect(() => {
    epoch.current += 1;
    out.current = false;
    const key = `step:${step.id}`;
    return () => {
      epoch.current += 1;
      dropWaiting.current();
      clearStepWin();
      if (useSessionStore.getState().stageReplay.key.startsWith(key)) clearRun();
    };
  }, [step.id]);

  const setText = useCallback(
    (next: string): void => {
      keepDraft(step.id, next);
      setTyped({ stepId: step.id, text: next });
    },
    [step.id],
  );

  const run = useCallback((override?: string): void => {
    if (server === null || out.current || !saveReady) return;
    const body = override ?? text;
    const program = programWith(server.source, server.region, body);
    const stepId = step.id;
    const last = lastNotPassed.current;
    if (last !== null && last.stepId === stepId && last.program === program) {
      bumpSameRun(stepId);
      setWork((w) => (w.stepId === stepId ? { ...w, lines: [{ kind: "bad", text: SAME_CODE_LINE }], ran: true } : w));
      return;
    }
    out.current = true;
    clearStepWin();
    clearFix();
    const mine = epoch.current;
    setWork((w) => (w.stepId === stepId ? { ...w, running: true, heldView: seenView.current, wrongTiles: null, wrongFor: null, replayFrames: 0 } : w));
    getKit()
      .stepSession.run(
        refOf(step, server),
        step.files.map((file) => ({ name: file.name, content: file.name === step.fileName ? program : file.content })),
      )
      .then((result) => {
        if (epoch.current !== mine) return;
        if (result.kind !== "done") {
          out.current = false;
          setWork((w) => (w.stepId === stepId ? { ...w, running: false, heldView: null } : w));
          return;
        }
        // Autocorrect (owner pick "Bossy fixes it"): the repaired program replaces the player's part; the marks, the note and "the same code" follow it.
        const repairedProgram = result.response.fixes !== undefined ? result.response.repaired?.find((file) => file.name === step.fileName)?.content : undefined;
        const sent = repairedProgram ?? program;
        if (repairedProgram !== undefined && result.response.fixes !== undefined) {
          const part = partFrom(server.source, server.region, repairedProgram);
          setText(part);
          showFixes(stepId, result.response.fixes, { [step.fileName]: part });
        } else if (result.response.ask !== undefined) {
          showAsk(stepId, result.response.ask, body);
        }
        const shown = stepResultView(
          result,
          step.files.map((file) => ({ name: file.name, content: file.name === step.fileName ? sent : file.content, readOnly: file.name !== step.fileName })),
          step.files,
        );
        if (shown.passed) lastNotPassed.current = null;
        else if (judgedTheCode(result.response)) lastNotPassed.current = { stepId, program: sent };
        const replay = result.response.run;
        const diagnostics = result.response.status === "compile_error" ? result.response.diagnostics : [];
        const answer = (replayFrames: number): void => {
          out.current = false;
          // A right answer: RIGHT, the XP and the small win come together, once Bossy has acted the run out.
          if (shown.passed) fireStepWin(null);
          setWork((w) => (w.stepId === stepId ? { ...w, running: false, heldView: null, ran: true, runs: w.runs + 1, lines: shown.lines, markedLine: shown.markedLine, diagnostics, solved: w.solved || shown.passed, wrongTiles: shown.passed ? null : (replay?.wrongTiles ?? null), wrongFor: repairedProgram === undefined ? body : partFrom(server.source, server.region, repairedProgram), replayFrames } : w));
        };
        if (replay === null || !hasReplayStart(replay) || replay.frames.length === 0 || !isIslandId(islandId)) {
          answer(0);
          return;
        }
        replays += 1;
        const stageReplay = { run: replay, islandId, key: `step:${stepId}:${replays}`, autoplay: true };
        dropWaiting.current = showOnceActedOut(
          () => useSessionStore.setState({ stageReplay }),
          () => answer(replay.frames.length),
        );
      })
      .catch((error: unknown) => setFailure(error instanceof Error ? error : new Error(String(error))));
  }, [getKit, islandId, saveReady, server, setText, step, text]);

  const showMe = useCallback((): void => {
    if (server === null) return;
    const result = getKit().stepSession.showMe(refOf(step, server));
    if (result.kind !== "shown") return;
    // An answer still out, or waiting for Bossy, has nothing left to say.
    epoch.current += 1;
    dropWaiting.current();
    out.current = false;
    setText(server.shown);
    setWork((w) => (w.stepId === step.id ? { ...w, running: false, heldView: null, lines: [], markedLine: null, diagnostics: [], solved: true, answerShown: true, wrongTiles: null, wrongFor: null, replayFrames: 0 } : w));
  }, [getKit, server, setText, step]);

  const help = useCallback(
    (want: "hint" | "showMe"): void => {
      if (server !== null) getKit().stepSession.help(refOf(step, server), want);
    },
    [getKit, server, step],
  );

  const shownFix = useFixStore((state) => state.shown);
  const standing = [{ name: step.fileName, content: text }];
  const fixSay = fixSentences(shownFix, step.id, standing);
  const asked = askStanding(shownFix, step.id, standing);
  const pick = useCallback(
    (word: string): void => {
      if (server === null || asked === null) return;
      // The question's positions are in the whole program: put the word in there, then take the player's part back out.
      const next = partFrom(server.source, server.region, withWord(programWith(server.source, server.region, text), asked.ask, word));
      setText(next);
      run(next);
    },
    [asked, run, server, setText, text],
  );
  // The wrong tiles reach the world when Bossy has finished acting the run out (no replay to wait for: at once).
  const replayEnded = usePlaybackStore((state) => active.replayFrames === 0 || (state.frameCount === active.replayFrames && !state.playing && state.frameIndex >= state.frameCount - 1));
  // They stay until the player changes the code or presses Run; the hint and the card open and close without taking them off.
  usePublishWrongTiles(wrongTilesShown({ tiles: active.wrongTiles, replayEnded, ranCode: active.wrongFor, nowCode: text }));
  if (failure !== null) throw failure;
  return { text, setText, running: active.running, lines: active.lines, ran: active.ran, runs: active.runs, markedLine: active.markedLine, diagnostics: active.diagnostics, solved: active.solved, answerShown: active.answerShown, view: active.heldView ?? view, run: () => run(), showMe, help, fix: { lines: fixSay, ask: asked === null ? null : { text: asked.text, options: asked.ask.options }, pick } };
}
