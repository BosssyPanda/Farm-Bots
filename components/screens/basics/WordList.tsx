"use client";
/**
 * The Word list: a paper sheet with the approved groups of words. "See it" on a word jumps to the step that
 * teaches it (words the islands teach have no step, so no button). A modal dialog: focus moves in, Tab stays
 * inside, Escape and Close shut it, and the screen gives the focus back to the Word list button.
 */
import { useEffect, useRef, type ReactElement } from "react";
import { BASICS_WORDS } from "@/lib/ui/basics/words";
import { CodeLine } from "./CodeLine";
import styles from "./basics.module.css";

const BUTTONS = BASICS_WORDS.buttons;

export interface WordListProps {
  readonly onClose: () => void;
  readonly onSeeIt: (step: number) => void;
}

const FOCUSABLE = "button:not([disabled]), [href], input, [tabindex]:not([tabindex='-1'])";

export function WordList({ onClose, onSeeIt }: WordListProps): ReactElement {
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    close.current?.focus();
  }, []);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab" || dialog.current === null) return;
    const items = [...dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = items[0];
    const last = items[items.length - 1];
    if (first === undefined || last === undefined) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className={styles.listBackdrop}>
      <div ref={dialog} className={styles.listSheet} role="dialog" aria-modal="true" aria-labelledby="basics-list-title" onKeyDown={onKeyDown}>
        <div className={styles.listHead}>
          <h2 id="basics-list-title" className={styles.listTitle}>
            {BUTTONS.glossary}
          </h2>
          <button ref={close} type="button" className={styles.btn} onClick={onClose}>
            {BUTTONS.closeGlossary}
          </button>
        </div>
        <div className={styles.listBody}>
          {BASICS_WORDS.glossary.map((group, index) => (
            <section key={group.group} className={styles.group} aria-labelledby={`basics-group-${index}`}>
              <h3 id={`basics-group-${index}`} className={styles.groupTitle}>
                {group.group}
              </h3>
              <ul className={styles.terms}>
                {group.terms.map((entry) => (
                  <li key={entry.term} className={styles.term}>
                    <span className={styles.termName}>{entry.term}</span>
                    <span className={styles.termMeans}>{entry.means}</span>
                    {entry.example !== null && (
                      <span className={styles.termExample}>
                        <CodeLine code={entry.example} />
                      </span>
                    )}
                    {entry.step !== null && (
                      <button type="button" className={styles.seeIt} aria-label={`${BUTTONS.showStep}: ${entry.term}`} onClick={() => onSeeIt(entry.step as number)}>
                        {BUTTONS.showStep}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
