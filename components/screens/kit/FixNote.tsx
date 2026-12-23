import { useEffect, useRef, type ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import styles from "./kit.module.css";

/**
 * What autocorrect says, above the run's own note (owner pick "Bossy fixes it", 2026-12-23): one sentence per repaired word, or the
 * question with the 2 words as wooden buttons. The live region stays mounted, so a screen reader reads the words once, politely, when
 * they arrive. The yellow mark in the code is never the only sign: this note says the same.
 */
export interface FixNoteProps {
  /** One sentence per repair ("Small typo fixed in line 2: movEast is now moveEast."); empty for none. */
  readonly lines: readonly string[];
  /** The question and its 2 words, or null. */
  readonly ask: { readonly text: string; readonly options: readonly [string, string] } | null;
  /** A press puts the word in and runs. */
  readonly onPick: (word: string) => void;
}

export function FixNote({ lines, ask, onPick }: FixNoteProps): ReactElement {
  const text = ask !== null ? ask.text : lines.join(" ");
  const buttons = useRef<HTMLDivElement>(null);
  // The question takes the focus to its first word, so Tab and Enter answer it.
  const question = ask === null ? null : ask.text;
  useEffect(() => {
    if (question === null) return undefined;
    // After the run's own focus moves (the plank, the editor) have settled.
    const timer = window.setTimeout(() => buttons.current?.querySelector<HTMLButtonElement>("button")?.focus(), 150);
    return () => window.clearTimeout(timer);
  }, [question]);
  return (
    <div className={cx(styles["fix-note"], text === "" && styles["fix-note-empty"])} data-kit-part="fixNote">
      <p aria-live="polite" className={styles["fix-text"]}>
        {text}
      </p>
      {ask !== null && (
        <div ref={buttons} role="group" aria-label={ask.text} className={styles["fix-buttons"]}>
          {ask.options.map((word) => (
            <button key={word} type="button" className={styles["fix-word"]} onClick={() => onPick(word)}>
              {word}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
