"use client";
/**
 * The two papers of practice on the lesson screen's clipboard: the card after a finished lesson (title "Quick practice", the real number
 * of questions, one line per topic, Start and Later) and the closing line after the last question. They are the body of a clipboard
 * sheet, like the "Bossy explains" card, so they sit where it sits.
 */
import { xpGain } from "@/components/screens/kit/copy";
import { MASTERY_XP } from "@/content/economy/params";
import { usePracticeStore } from "@/lib/stores/practice";
import { useExplainCard } from "@/lib/ui/explainCardsContext";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import { useEffect, useState, type CSSProperties, type ReactElement } from "react";
import { useAnswerTone } from "@/components/ui/useAnswerTone";
import titles from "@/lib/content/practice/titles.generated.json";
import { getConcept } from "@/lib/ui/concepts";
import type { IbCode } from "@/fixtures/engine/first-pass/types";
import { PRACTICE_COPY } from "./copy";
import styles from "./practice.module.css";

export interface PracticeOfferProps {
  /** The topics of the questions due, in the order they come: one line each. */
  readonly topics: readonly string[];
  readonly onStart: () => void;
  readonly onLater: () => void;
}

/** A topic's lesson name: the title of its own "New code" card; the concept's working title when the topic has no card. */
function nameOf(code: string): string {
  return (titles as Readonly<Record<string, string>>)[code] ?? getConcept(code as IbCode).title;
}

export function PracticeOffer({ topics, onStart, onLater }: PracticeOfferProps): ReactElement {
  return (
    <div className={styles.paper} data-practice="offer" role="group" aria-label={PRACTICE_COPY.title}>
      <div className={styles.body}>
        <p className={styles.chip}>Bossy</p>
        <p className={styles.say}>{PRACTICE_COPY.offer(topics.length)}</p>
        <ol className={styles.list}>
          {topics.map((code, i) => (
            <li key={`${code}-${i}`} className={styles.item}>
              <span className={styles.num} aria-hidden="true">
                {i + 1}
              </span>
              <span>{nameOf(code)}</span>
            </li>
          ))}
        </ol>
        <div className={styles.foot}>
          <button type="button" className={styles.later} onClick={onLater}>
            {PRACTICE_COPY.later}
          </button>
          <button type="button" className={styles.start} onClick={onStart}>
            {PRACTICE_COPY.start}
          </button>
        </div>
      </div>
    </div>
  );
}

type GoldClosing = { readonly kind: "mastered"; readonly topic: string } | { readonly kind: "partly"; readonly line: string } | null;

/** After the 2 questions for gold: the stamp when the topic is mastered, else 1 kind line (the rule is lib/game/gold.ts). */
function useGoldClosing(): GoldClosing {
  const concept = usePracticeStore((state) => state.run?.gold);
  const progress = useSaveProgress();
  const card = useExplainCard(concept ?? "");
  if (concept === undefined || progress === null) return null;
  if (progress.save.progress.concepts[concept]?.mastered === true) return { kind: "mastered", topic: card?.title ?? concept };
  const note = progress.save.review.gold[concept];
  const right = (note?.predict === true ? 1 : 0) + (note?.fill === true ? 1 : 0);
  return { kind: "partly", line: PRACTICE_COPY.goldPartly(right, 2) };
}

const BURST = Array.from({ length: 14 }, (_, i) => i);

/** The big gold stamp MASTERED lands on the paper like CHALLENGE PASSED does, with a short burst of gold sparks and a tone one step higher; reduced motion: it is simply there. */
function GoldStamp({ topic }: { readonly topic: string }): ReactElement {
  const [heard, setHeard] = useState(0);
  // The tone sounds once the stamp is on the paper (the hook ignores a verdict that stands when the screen opens).
  useEffect(() => {
    const timer = window.setTimeout(() => setHeard(1), 650);
    return () => window.clearTimeout(timer);
  }, []);
  useAnswerTone(heard === 1 ? "right6" : null, heard, "gold-stamp");
  return (
    <div className={styles.paper} data-practice="mastered" role="group" aria-label={PRACTICE_COPY.title}>
      <div className={styles.goldBody}>
        <div className={styles.stampWrap}>
          <p className={styles.bigStamp} aria-live="polite">{PRACTICE_COPY.goldStamp}</p>
          <span className={styles.burst} aria-hidden="true">
            {BURST.map((i) => (
              <i key={i} style={{ "--a": `${(i / BURST.length) * 360}deg` } as CSSProperties} />
            ))}
          </span>
        </div>
        <p className={styles.goldTopic}>{topic}</p>
        <p className={styles.goldXp}>{xpGain(MASTERY_XP)}</p>
      </div>
    </div>
  );
}

export function PracticeClosing(): ReactElement {
  const gold = useGoldClosing();
  if (gold !== null && gold.kind === "mastered") return <GoldStamp topic={gold.topic} />;
  return (
    <div className={styles.paper} data-practice="closing" role="group" aria-label={PRACTICE_COPY.title}>
      <div className={styles.body}>
        <p className={styles.chip}>Bossy</p>
        <p className={styles.say} aria-live="polite">
          {gold !== null ? gold.line : PRACTICE_COPY.closing}
        </p>
      </div>
    </div>
  );
}
