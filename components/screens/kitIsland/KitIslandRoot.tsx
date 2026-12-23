"use client";
/**
 * What the island kit shows on an island with lessons (founder answer line 176): before a challenge, the lesson of the concept it
 * teaches, while that concept's browser steps (Watch, Predict, Fill) are not all done. At the start that is the concept of
 * the next challenge the player has not passed (lib/ui/kit/lessonChoice.ts); a finished concept opens on its challenge. The
 * lesson's last plank, Challenge, opens the island's challenges. After a passed challenge, Next challenge hands over to the
 * next one's lesson when it has unfinished steps (onBeforeNext), else opens it in place as before. A ?challenge= opens that
 * challenge directly, and ?step= opens that step's lesson. An island with no lessons, and the dev page, shows the challenges
 * at once. Once a lesson screen is up it stays until Challenge, so finishing the last step does not swap the
 * screen away from under the player.
 */
import { useCallback, useEffect, useState, type ReactElement } from "react";
import dynamic from "next/dynamic";
import { LessonStepScreen } from "@/components/screens/lesson/LessonStepScreen";
import { usePracticeStore } from "@/lib/stores/practice";
import { isSqlLesson, type SqlLesson } from "@/lib/ui/sqlTypes";
import { CHALLENGE_PARAM, type KitChallenge } from "@/lib/ui/kit/challenge";
import { challengeAfterLesson, conceptOf, lessonBefore, openingLesson } from "@/lib/ui/kit/lessonChoice";
import { hasIslandProgress } from "@/lib/ui/islandIntro";
import type { Lesson } from "@/lib/ui/lessonSteps";
import { useSaveProgress, useSaveSnapshot } from "@/lib/ui/saveHooks";
import { saveGate } from "@/lib/ui/saveStatus";
import { challengeIdOf, keepView, viewOf, type IslandView } from "@/lib/ui/kit/place";
import { preloadIslandWorld } from "@/components/world/stage/preloadIslandWorld";
import type { ExplainCard } from "@/lib/ui/explainCards";
import { ExplainCardsProvider } from "@/lib/ui/explainCardsContext";
import { AnswersProvider } from "@/lib/ui/answersContext";
import type { ChallengeAnswer } from "@/lib/ui/islandAnswers";
import { useIslandIntro } from "./IslandIntro";
import { FlyInGate } from "./FlyInGate";
import { WordsHost } from "./WordsHost";
import { KitIslandScreen, type KitIslandScreenProps } from "./KitIslandScreen";
import { passedChallenges } from "./useOpenChallenge";

// The island page's code is running: start fetching the world's chunks now, all at once (preloadIslandWorld.ts).
preloadIslandWorld();

// The database screens and practice are chunks of their own: only Archive Tower and a practice need them, and the page's first load stays under 300 KB.
const loadPractice = (): Promise<typeof import("@/components/screens/practice/PracticeScreen")> => import("@/components/screens/practice/PracticeScreen");
const SqlLessonScreen = dynamic(() => import("@/components/screens/sql/SqlScreens").then((screens) => screens.SqlLessonScreen));
const SqlChallengeScreen = dynamic(() => import("@/components/screens/sql/SqlScreens").then((screens) => screens.SqlChallengeScreen));
const PracticeScreen = dynamic(() => loadPractice().then((screens) => screens.PracticeScreen));
/** The practice chunk is fetched this long after the page opens, so Start shows the first question at once. */
const PRACTICE_PRELOAD_MS = 6000;

export interface KitIslandRootProps extends KitIslandScreenProps {
  /** The island's lessons by concept code; empty when the island has none. */
  readonly lessons: Readonly<Record<string, Lesson | SqlLesson>>;
  readonly stepParam: string | null;
  /** The island's "Bossy explains" cards by concept code (lib/ui/islandCards.ts); empty when the page hands over none. */
  readonly cards?: Readonly<Record<string, ExplainCard>>;
  /** The island's answers for the Show me button by challenge id (lib/ui/islandAnswers.ts); empty when the page hands over none. */
  readonly answers?: Readonly<Record<string, ChallengeAnswer>>;
}

type View = IslandView;

/** The concept code of a step id such as "B2.3.1/tweak". */
function conceptOfStep(stepId: string): string {
  return stepId.split("/")[0] ?? stepId;
}

function dropParams(...names: readonly string[]): void {
  const url = new URL(window.location.href);
  for (const name of names) url.searchParams.delete(name);
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

/** The view this island was left in, when it still fits the island's lessons and challenges; the challenge open then is its target. */
function returnView(islandId: string, lessons: Readonly<Record<string, Lesson | SqlLesson>>, challenges: readonly KitChallenge[]): View | null {
  const kept = viewOf(islandId);
  if (kept === null) return null;
  if (kept.kind === "lesson") return lessons[kept.concept] === undefined ? null : kept;
  return { kind: "challenges", target: challengeIdOf(islandId, challenges.map((challenge) => challenge.id)) ?? kept.target };
}

export function KitIslandRoot({ cards = {}, answers = {}, ...rest }: KitIslandRootProps): ReactElement {
  return (
    <ExplainCardsProvider cards={cards}>
      <AnswersProvider answers={answers}>
        <KitIslandView {...rest} />
        <FlyInGate />
        <WordsHost />
      </AnswersProvider>
    </ExplainCardsProvider>
  );
}

function KitIslandView({ lessons, stepParam, ...screen }: Omit<KitIslandRootProps, "cards" | "answers">): ReactElement {
  const snapshot = useSaveSnapshot();
  const gate = saveGate(snapshot);
  const progress = useSaveProgress();
  const returning = progress === null ? gate.kind === "reading" : hasIslandProgress(progress, screen.island.id);
  // The first greeting sits on the clipboard of the lesson screen (design.md change 3); a Watch only starts when the player presses Run.
  const intro = useIslandIntro(screen.island.id, returning);
  // A player who left by Map, Menu, Settings or the Title screen finds the view they left (lib/ui/kit/place.ts); a named ?step= or
  // ?challenge= in the address wins over it.
  const [view, setView] = useState<View | null>(() => (stepParam === null && screen.challengeParam === null ? returnView(screen.island.id, lessons, screen.challenges) : null));
  useEffect(() => {
    if (view !== null) keepView(screen.island.id, view);
  }, [screen.island.id, view]);
  const hasLessons = Object.keys(lessons).length > 0;
  const hasSql = Object.values(lessons).some((lesson) => isSqlLesson(lesson));
  /** The id of the challenge a database topic leads to: the one that teaches it. */
  const ownChallenge = (concept: string): string | null => screen.challenges.find((challenge) => conceptOf(challenge) === concept)?.id ?? null;
  const isSqlChallenge = (challenge: KitChallenge): boolean => {
    const lesson = lessons[conceptOf(challenge)];
    return lesson !== undefined && isSqlLesson(lesson);
  };
  const named = stepParam === null && screen.challengeParam !== null;
  const stepConcept = stepParam !== null && lessons[conceptOfStep(stepParam)] !== undefined ? conceptOfStep(stepParam) : null;
  if (hasLessons && view === null && (stepConcept !== null || named || gate.kind !== "reading")) {
    if (stepConcept !== null) setView({ kind: "lesson", concept: stepConcept, then: null, back: false });
    else if (named) setView({ kind: "challenges", target: null });
    else {
      const records = gate.kind === "ready" ? gate.save.steps.records : {};
      const concept = openingLesson(screen.challenges, lessons, passedChallenges(snapshot) ?? new Set(), records);
      setView(concept === null ? { kind: "challenges", target: null } : { kind: "lesson", concept, then: null, back: false });
    }
  }
  const records = gate.kind === "ready" ? gate.save.steps.records : null;
  const beforeNext = useCallback(
    (next: KitChallenge): boolean => {
      const concept = lessonBefore(next, lessons, records ?? {});
      dropParams(CHALLENGE_PARAM, "step");
      if (concept !== null) {
        setView({ kind: "lesson", concept, then: next.id, back: false });
        return true;
      }
      // A database challenge opens on the database screen, not in the Java kit.
      const nextLesson = lessons[conceptOf(next)];
      if (nextLesson === undefined || !isSqlLesson(nextLesson)) return false;
      setView({ kind: "challenges", target: next.id });
      return true;
    },
    [lessons, records, setView],
  );
  const lessonFirst = useCallback((next: KitChallenge): boolean => lessonBefore(next, lessons, records ?? {}) !== null, [lessons, records]);
  /** The Lesson button's action for a challenge: its concept's lesson, remembering the challenge; null when the island has none. */
  const lessonFor = useCallback(
    (challenge: KitChallenge): (() => void) | null => {
      const concept = conceptOf(challenge);
      if (lessons[concept] === undefined) return null;
      return () => {
        dropParams("step");
        setView({ kind: "lesson", concept, then: challenge.id, back: true });
      };
    },
    [lessons, setView],
  );
  const toChallenges = useCallback(
    (then: string | null): void => {
      dropParams("step");
      setView({ kind: "challenges", target: then });
    },
    [setView],
  );
  useEffect(() => {
    const timer = window.setTimeout(() => void loadPractice(), PRACTICE_PRELOAD_MS);
    return () => window.clearTimeout(timer);
  }, []);
  // A practice that is on (the card after a lesson, or the map's sign) takes the screen until its closing line; the view under it stays as it was.
  const practiceOn = usePracticeStore((state) => state.run !== null);
  if (practiceOn) return <PracticeScreen island={screen.island} />;
  // Until the save is read the screen draws the first challenge's lesson, as the server did.
  const first = screen.challenges[0];
  const fallback = first === undefined ? null : conceptOf(first);
  const current: View | null = view ?? (hasLessons && fallback !== null && lessons[fallback] !== undefined ? { kind: "lesson", concept: fallback, then: null, back: false } : null);
  if (current !== null && current.kind === "lesson") {
    const lesson = lessons[current.concept];
    if (lesson === undefined) throw new RangeError(`no lesson for concept "${current.concept}"`);
    if (isSqlLesson(lesson)) {
      return (
        <SqlLessonScreen
          key={lesson.concept}
          island={screen.island}
          lesson={lesson}
          stepParam={!current.back && stepParam !== null && conceptOfStep(stepParam) === lesson.concept ? stepParam : null}
          cameFromChallenge={current.back}
          onChallenge={() => toChallenges(current.then ?? ownChallenge(lesson.concept))}
          challengeTitle={challengeAfterLesson(screen.challenges, current.then ?? ownChallenge(lesson.concept), screen.challengeParam, passedChallenges(snapshot) ?? new Set()).title}
        />
      );
    }
    return (
      <LessonStepScreen
        key={lesson.concept}
        island={screen.island}
        lesson={lesson}
        stepParam={!current.back && stepParam !== null && conceptOfStep(stepParam) === lesson.concept ? stepParam : null}
        cameFromChallenge={current.back}
        intro={intro}
        onChallenge={() => toChallenges(current.then)}
        challengeTitle={challengeAfterLesson(screen.challenges, current.then, screen.challengeParam, passedChallenges(snapshot) ?? new Set()).title}
      />
    );
  }
  const target = current !== null && current.kind === "challenges" ? current.target : null;
  // With database challenges on the island, the challenge to open is chosen here, over the whole list: the Java kit is only
  // ever given a Java one (the database ones open on the database screen).
  const chosen = hasSql ? challengeAfterLesson(screen.challenges, target, screen.challengeParam, passedChallenges(snapshot) ?? new Set()) : null;
  if (chosen !== null && isSqlChallenge(chosen)) {
    const after = screen.challenges[screen.challenges.findIndex((challenge) => challenge.id === chosen.id) + 1];
    return (
      <SqlChallengeScreen
        key={chosen.id}
        island={screen.island}
        challenge={chosen}
        onNext={
          after === undefined
            ? null
            : () => {
                if (!beforeNext(after)) {
                  dropParams("step");
                  setView({ kind: "challenges", target: after.id });
                }
              }
        }
        onLesson={lessonFor(chosen)}
        concept={conceptOf(chosen)}
      />
    );
  }
  return <KitIslandScreen {...screen} challengeParam={chosen === null ? (target ?? screen.challengeParam) : chosen.id} onBeforeNext={hasLessons ? beforeNext : null} lessonFirst={hasLessons ? lessonFirst : null} lessonFor={hasLessons ? lessonFor : null} />;
}
