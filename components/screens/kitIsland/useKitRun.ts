"use client";
/**
 * The island kit screen's run: the kit view model from the page's run controller (the FIXTURE kit until
 * /api/run), the session phase, the save, [world]'s playback and the FIXTURE run note, plus the actions.
 * Run and Run again go through the page's loop; Close and Escape on the results end the result. Nobody else
 * ends a replay, so this hook calls the loop's finishReplay when the replay clock stops on its last frame.
 * A loop that rejects (a bug, never a run outcome) is thrown in render, for the error page.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { PlaybackSnapshot } from "@/lib/sim/playbackController";
import { selectFrameCount, selectFrameIndex, useCropsThisRun, usePlaybackPage, usePlaybackStore, useRunPhase } from "@/lib/stores/playback";
import { selectSessionPhase, useSessionStore } from "@/lib/stores/session";
import { fixtureRunNote } from "@/lib/ui/kit/fixtureRunNote";
import { buildKitViewModel, type KitIsland, type KitObjectiveSource, type KitViewModel } from "@/lib/ui/kit/viewModel";
import { pageLoop, usePageRunState } from "@/lib/ui/loop";
import { useSaveSnapshot } from "@/lib/ui/saveHooks";

export interface KitRun {
  readonly model: KitViewModel;
  /** Run, Run again and Mod+Enter. */
  readonly run: () => void;
  /** Close and Escape on the results sheet. */
  readonly closeResults: () => void;
}

/** The replay clock stopped by itself on the last frame (a player's pause or seek is not the end). */
export function endedOnLastFrame(state: PlaybackSnapshot, previous: PlaybackSnapshot): boolean {
  const last = state.frameCount - 1;
  return previous.playing && !state.playing && state.cause === "clock" && state.frameCount > 0 && state.frameIndex === last;
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

export function useKitRun(island: KitIsland, objective: KitObjectiveSource): KitRun {
  const controller = usePageRunState();
  const sessionPhase = useSessionStore(selectSessionPhase);
  const save = useSaveSnapshot();
  const runPhase = useRunPhase();
  const cropsThisRun = useCropsThisRun();
  const frameIndex = usePlaybackPage(selectFrameIndex);
  const frameCount = usePlaybackPage(selectFrameCount);
  const [failure, setFailure] = useState<Error | null>(null);
  const model = useMemo(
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
        note: fixtureRunNote,
      }),
    [island, objective, controller, sessionPhase, save, runPhase, cropsThisRun, frameIndex, frameCount],
  );
  useEffect(
    () =>
      usePlaybackStore.subscribe((state, previous) => {
        if (endedOnLastFrame(state, previous)) pageLoop().finishReplay();
      }),
    [],
  );
  const run = useCallback((): void => {
    pageLoop()
      .run(objective.id)
      .catch((error: unknown) => setFailure(asError(error)));
  }, [objective.id]);
  const closeResults = useCallback((): void => pageLoop().dismissResult(), []);
  if (failure !== null) throw failure;
  return { model, run, closeResults };
}
