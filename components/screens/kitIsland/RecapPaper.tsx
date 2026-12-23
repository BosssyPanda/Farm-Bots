import type { ReactElement } from "react";
import { KIT_COPY } from "@/components/screens/kit/copy";
import styles from "@/components/screens/kit/kit.module.css";
import type { ExplainCard } from "@/lib/ui/explainCards";

/**
 * "A quick look back" (founder tick, 23 Dec 2026: "A short reminder of the lesson"): the topic's own "New code" card in short,
 * on a small paper that slides out under the note. Only what the card already says: its code and its lines. It sits in the
 * clipboard's own flow, so it never covers the code or the Run plank.
 */
export function RecapPaper({ card, onFullLesson }: { readonly card: ExplainCard; readonly onFullLesson: () => void }): ReactElement {
  return (
    <section className={styles.recap} aria-label={KIT_COPY.recapTitle} data-kit-part="recap">
      <h3 className={styles["recap-title"]}>{KIT_COPY.recapTitle}</h3>
      {card.intro !== null && <p className={styles["recap-intro"]}>{card.intro}</p>}
      <pre className={styles["recap-code"]}>
        {card.code.map((line, index) => (
          <code key={index}>{line}{"\n"}</code>
        ))}
      </pre>
      <ul className={styles["recap-lines"]}>
        {card.parts.map((part) => (
          <li key={part.part}>{part.say}</li>
        ))}
      </ul>
      <button type="button" className={`${styles.mini} ${styles["recap-full"]}`} onClick={onFullLesson}>
        {KIT_COPY.fullLesson}
      </button>
    </section>
  );
}
