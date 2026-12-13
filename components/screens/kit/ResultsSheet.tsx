import { useId, type ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { StarIcon } from "./icons";
import { KIT_COPY } from "./copy";
import styles from "./kit.module.css";

const s = styles;

export interface ResultRow {
  readonly label: string;
  readonly value: string;
}

export interface ResultsSheetProps {
  readonly open: boolean;
  readonly rows: readonly ResultRow[];
  /** XP earned; 0 hides the chip. */
  readonly xp: number;
  readonly againDisabled?: boolean;
  readonly onAgain: () => void;
  readonly onClose: () => void;
}

/** The signed-off work sheet on a clipboard, with the green "CHALLENGE PASSED" stamp. */
export function ResultsSheet({ open, rows, xp, againDisabled = false, onAgain, onClose }: ResultsSheetProps): ReactElement {
  const titleId = useId();
  return (
    <section className={cx(s.results, s.glass, open && s["is-in"])} role="dialog" aria-modal="false" aria-labelledby={titleId} inert={!open} data-kit-part="results">
      <h2 className={s["results-title"]} id={titleId}>{KIT_COPY.resultsTitle}</h2>
      <ul className={s["results-rows"]}>
        {rows.map((row) => (
          <li key={row.label} className={cx(s["results-row"], s["is-in"])}>
            <span className={s["row-label"]}>{row.label}</span>
            <span className={s["row-value"]}>{row.value}</span>
          </li>
        ))}
      </ul>
      <p className={cx(s["results-xp"], s["is-in"])} hidden={xp === 0}>
        <StarIcon />
        <span>{`+${xp} XP`}</span>
      </p>
      <div className={s["results-actions"]}>
        <button type="button" className={s["big-btn"]} aria-disabled={againDisabled} onClick={() => !againDisabled && onAgain()}>{KIT_COPY.runAgain}</button>
        <button type="button" className={s["quiet-btn"]} onClick={onClose}>{KIT_COPY.close}</button>
      </div>
    </section>
  );
}
