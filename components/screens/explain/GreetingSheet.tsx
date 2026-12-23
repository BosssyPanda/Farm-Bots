"use client";
/**
 * The island's first greeting on the clipboard's top sheet (design.md change 3): the same lines in the same order as the old
 * speech sign, the yellow Bossy tab, the dots and a small Skip. Next and Start are the Run plank's words (INTRO_COPY), so the
 * sheet carries no button of its own but Skip.
 */
import { useEffect, type ReactElement } from "react";
import { playBossyVoice } from "@/lib/audio/bossyVoice";
import { INTRO_COPY } from "@/lib/ui/islandIntro";
import styles from "./explain.module.css";

export interface GreetingSheetProps {
  readonly lines: readonly string[];
  /** The line shown now, 0-based. */
  readonly index: number;
  readonly onSkip: () => void;
}

export function GreetingSheet({ lines, index, onSkip }: GreetingSheetProps): ReactElement {
  // Bossy says hello in his own voice when the greeting opens (silent until the player's first press or key, and while muted).
  useEffect(() => {
    playBossyVoice("hello");
  }, []);
  return (
    <div className={styles.greet} data-explain="greeting" role="group" aria-label={INTRO_COPY.speaker}>
      <p className={styles.speaker}>{INTRO_COPY.speaker}</p>
      <p className={styles.say} aria-live="polite">
        {lines[index]}
      </p>
      <div className={styles.greetFoot}>
        <div className={styles.dots} aria-hidden="true">
          {lines.map((line, n) => (
            <span key={line} className={styles.pip} data-on={n === index} />
          ))}
        </div>
        <button type="button" className={styles.skip} onClick={onSkip}>
          {INTRO_COPY.skip}
        </button>
      </div>
    </div>
  );
}
