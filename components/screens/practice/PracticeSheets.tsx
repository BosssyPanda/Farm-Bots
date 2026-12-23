"use client";
/**
 * The two papers of practice on the lesson screen's clipboard: the card after a finished lesson (title "Quick practice", the real number
 * of questions, one line per topic, Start and Later) and the closing line after the last question. They are the body of a clipboard
 * sheet, like the "Bossy explains" card, so they sit where it sits.
 */
import type { ReactElement } from "react";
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

export function PracticeClosing(): ReactElement {
  return (
    <div className={styles.paper} data-practice="closing" role="group" aria-label={PRACTICE_COPY.title}>
      <div className={styles.body}>
        <p className={styles.chip}>Bossy</p>
        <p className={styles.say} aria-live="polite">
          {PRACTICE_COPY.closing}
        </p>
      </div>
    </div>
  );
}
