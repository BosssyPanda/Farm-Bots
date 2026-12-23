"use client";
/**
 * The sign "Practice" with a yellow number in the map's top row, next to Basics: only while questions wait. A press starts the practice on
 * the island of the first question. It is a real button after Basics in the page order, so the keyboard reaches it there and a screen reader
 * reads "Practice, 3 questions waiting".
 */
import { useRouter } from "next/navigation";
import type { ReactElement } from "react";
import plain from "@/components/screens/plain/plain.module.css";
import { kitFontVariable } from "@/lib/ui/kitFont";
import { usePracticeStore } from "@/lib/stores/practice";
import { islandOfConcept } from "@/lib/ui/practice/content";
import { usePracticeDue } from "@/lib/ui/practice/usePracticeDue";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import { PRACTICE_COPY } from "./copy";
import styles from "./practice.module.css";

export function PracticeSign(): ReactElement | null {
  const router = useRouter();
  const progress = useSaveProgress();
  const { cards } = usePracticeDue();
  const start = usePracticeStore((state) => state.start);
  const first = cards[0];
  if (progress === null || first === undefined) return null;
  const island = islandOfConcept(progress.registry, first.concept);
  if (island === null) return null;
  return (
    <span className={`${kitFontVariable} ${styles.signWrap}`}>
      <button
        type="button"
        className={`${plain.sign} ${styles.sign}`}
        style={{ marginTop: 0 }}
        aria-label={PRACTICE_COPY.signLabel(cards.length)}
        onClick={() => {
          start(cards, "map");
          router.push(`/island/${island}`);
        }}
      >
        {PRACTICE_COPY.sign}
      </button>
      <span className={styles.badge} aria-hidden="true" data-practice="count">
        {cards.length}
      </span>
    </span>
  );
}
