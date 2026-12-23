"use client";
/**
 * The practice on the lesson step screens: up to 3 questions in a row, one after the other, on the island where the player is. Each
 * question is a one-step lesson built from the practice files, which load here, when a practice starts, and nowhere else. The ticket
 * says "Practice 1 of 3", a right answer pays the card (6 XP, lib/game/daily.ts recordReviewCard) and moves its topic to its next return
 * (lib/game/practice.ts answerCard), and after the last one a single closing line, then back to where the player came from (the map
 * when they came from its sign). Leaving in the middle keeps what is done: every answer is in the save already.
 */
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactElement } from "react";
import { LessonStepScreen } from "@/components/screens/lesson/LessonStepScreen";
import { applyPracticeAnswer } from "@/lib/game/practiceAnswer";
import { todayKey } from "@/lib/ui/practice/today";
import { handOver, useEndOnLeave } from "@/lib/ui/practice/useEndOnLeave";
import { usePracticeStore } from "@/lib/stores/practice";
import { islandOfConcept, practiceContentOf } from "@/lib/ui/practice/content";
import { loadPracticeLesson } from "@/lib/ui/practice/loadLesson";
import type { PracticeMode } from "@/lib/ui/practice/mode";
import type { Lesson } from "@/lib/ui/lessonSteps";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import { PRACTICE_COPY } from "./copy";
import type { IbCode } from "@/fixtures/engine/first-pass/types";
import { getConcept } from "@/lib/ui/concepts";
import { isDatabaseTopic } from "@/lib/ui/practice/content";

// The database screen is a chunk of its own: it loads only when a practice reaches a database question.
const SqlPracticeScreen = dynamic(() => import("@/components/screens/sql/SqlScreens").then((m) => m.SqlPracticeScreen), { ssr: false });

export interface PracticeScreenProps {
  readonly island: { readonly id: string; readonly name: string; readonly order: number };
}

/** The questions already answered in this page (practice id and place), so a question pays its card once. */
const ANSWERED = new Set<string>();
/** The questions whose first wrong try was written already (the same question is not marked twice). */
const WRONG = new Set<string>();

interface Loaded {
  readonly key: string;
  readonly lesson: Lesson;
}

export function PracticeScreen({ island }: PracticeScreenProps): ReactElement | null {
  const run = usePracticeStore((state) => state.run);
  const next = usePracticeStore((state) => state.next);
  const end = usePracticeStore((state) => state.end);
  const getKit = useRunKitGetter();
  useEndOnLeave();
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  const card = run === null ? undefined : run.cards[run.index];
  const key = run === null || card === undefined ? null : `${run.index}:${card.step}`;
  const cardIsland = card === undefined ? null : islandOfConcept(getKit().registry, card.concept);
  const database = card !== undefined && isDatabaseTopic(card.concept);
  useEffect(() => {
    if (card === undefined || key === null || cardIsland === null || database) return undefined;
    let current = true;
    loadPracticeLesson(card, cardIsland).then(
      (lesson) => {
        if (current) setLoaded({ key, lesson });
      },
      (error: unknown) => {
        if (current) setFailure(error instanceof Error ? error : new Error(String(error)));
      },
    );
    return () => {
      current = false;
    };
  }, [card, key, cardIsland, database]);
  const mode = useMemo((): PracticeMode | null => {
    if (run === null || card === undefined || key === null) return null;
    return {
      label: run.gold === undefined ? PRACTICE_COPY.ticket(run.index + 1, run.cards.length) : PRACTICE_COPY.goldTicket(run.index + 1, run.cards.length),
      index: run.index,
      total: run.cards.length,
      last: run.index === run.cards.length - 1,
      closing: run.closing,
      onAnswered: (rightFirstTry) => {
        const once = `${run.id}:${key}`;
        if (ANSWERED.has(once)) return 0;
        ANSWERED.add(once);
        const kit = getKit();
        const now = Date.now();
        const offset = -new Date(now).getTimezoneOffset();
        let xp = 0;
        kit.saveStore.update((save) => {
          const answered = applyPracticeAnswer(save, practiceContentOf(kit.registry), card, rightFirstTry, run.gold !== undefined, todayKey(now), now, offset);
          xp = answered.xp;
          return answered.save;
        });
        return xp;
      },
      onWrong: () => {
        const once = `${run.id}:${key}`;
        if (WRONG.has(once) || ANSWERED.has(once)) return;
        WRONG.add(once);
        const kit = getKit();
        const now = Date.now();
        kit.saveStore.update((save) => applyPracticeAnswer(save, practiceContentOf(kit.registry), card, false, run.gold !== undefined, todayKey(now), now, -new Date(now).getTimezoneOffset(), true).save);
      },
      onNext: next,
      onEnd: () => {
        const from = run.from;
        end();
        if (from === "map") router.push("/map");
      },
    };
  }, [run, card, key, getKit, next, end, router]);
  // A question of another island goes there by the normal way, so the sign and the island behind always agree, also in a mixed practice.
  const elsewhere = card !== undefined && cardIsland !== null && cardIsland !== island.id;
  useEffect(() => {
    if (!elsewhere || cardIsland === null) return;
    handOver();
    router.push(`/island/${cardIsland}`);
  }, [elsewhere, cardIsland, router]);
  if (elsewhere) return null;
  if (card !== undefined && cardIsland === null) throw new RangeError(`the topic ${card.concept} has no island`);
  if (failure !== null) throw failure;
  // A database topic's question plays on the database screen (its own chunk), on Archive Tower's own island facts, in the same practice run.
  if (database && run !== null && mode !== null && card !== undefined && cardIsland !== null) {
    return <SqlPracticeScreen island={island} card={card} practice={mode} hl={getConcept(card.concept as IbCode).hl} />;
  }
  if (run === null || mode === null || loaded === null) return null;
  const shown = run.closing ? loaded : loaded.key === key ? loaded : null;
  if (shown === null) return null;
  return <LessonStepScreen key={shown.key} island={island} lesson={shown.lesson} stepParam={null} onChallenge={() => undefined} challengeTitle="" practice={mode} />;
}
