"use client";
/**
 * What the island kit shows first on Home Farm: while the lesson's browser steps are not done, or when ?step= names one, the
 * lesson step screen; its last plank, Challenge, opens the island's challenges (the kit as before). Every other island, and
 * the dev page, has no lesson and shows the challenges at once. A ?challenge= names a challenge, so it opens that one. Once the lesson screen is up it stays until Challenge, so
 * finishing the last step does not swap the screen away from under the player.
 */
import { useCallback, useState, type ReactElement } from "react";
import { LessonStepScreen } from "@/components/screens/lesson/LessonStepScreen";
import { hasIslandProgress } from "@/lib/ui/islandIntro";
import type { Lesson } from "@/lib/ui/lessonSteps";
import { useSaveProgress, useSaveSnapshot } from "@/lib/ui/saveHooks";
import { saveGate } from "@/lib/ui/saveStatus";
import { IslandIntro } from "./IslandIntro";
import { KitIslandScreen, type KitIslandScreenProps } from "./KitIslandScreen";

export interface KitIslandRootProps extends KitIslandScreenProps {
  readonly lesson: Lesson | null;
  readonly stepParam: string | null;
}

type Showing = "lesson" | "challenges";

export function KitIslandRoot({ lesson, stepParam, ...screen }: KitIslandRootProps): ReactElement {
  const gate = saveGate(useSaveSnapshot());
  const progress = useSaveProgress();
  const [showing, setShowing] = useState<Showing | null>(null);
  const named = stepParam === null && screen.challengeParam !== null;
  if (lesson !== null && showing === null && (stepParam !== null || named || gate.kind !== "reading")) {
    const done =
      gate.kind === "ready" &&
      lesson.steps.every((step) => {
        const record = gate.save.steps.records[step.id];
        return record !== undefined && (record.done || record.skipped !== null);
      });
    setShowing(named || (stepParam === null && done) ? "challenges" : "lesson");
  }
  const toChallenges = useCallback((): void => {
    const url = new URL(window.location.href);
    url.searchParams.delete("step");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    setShowing("challenges");
    // The React Compiler infers setShowing as a dependency (react-hooks/preserve-manual-memoization); it never changes.
  }, [setShowing]);
  if (lesson !== null && (showing ?? "lesson") === "lesson") {
    return (
      <>
        <LessonStepScreen island={screen.island} lesson={lesson} stepParam={stepParam} onChallenge={toChallenges} />
        <IslandIntro
          islandId={screen.island.id}
          returning={progress === null ? gate.kind === "reading" : hasIslandProgress(progress, screen.island.id)}
        />
      </>
    );
  }
  return <KitIslandScreen {...screen} />;
}
