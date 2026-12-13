"use client";

import { useId, type CSSProperties, type ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { KIT_COPY } from "./copy";
import styles from "./kit.module.css";

const s = styles;

export interface PrintoutDetail {
  /** A heading above the lines, for example "Java's message"; null for none. */
  readonly heading: string | null;
  readonly lines: readonly string[];
}

export interface PrintoutStripProps {
  /** The program's printed lines. */
  readonly lines: readonly string[];
  /** The printed output was cut at 16 KB. */
  readonly truncated: boolean;
  /** The first failed check's message, or the compiler's messages; null for none. */
  readonly detail: PrintoutDetail | null;
  readonly expanded: boolean;
  readonly onToggle: () => void;
  /** The most the body may be tall, in px (the clipboard measures it); omit for the default. */
  readonly bodyMax?: number | null;
}

/** Printed paper hanging from the clipboard board: the printed lines, then the detail. The reason line above it is the beginner sentence. */
export function PrintoutStrip({ lines, truncated, detail, expanded, onToggle, bodyMax = null }: PrintoutStripProps): ReactElement {
  const bodyId = useId();
  const bodyStyle = bodyMax === null ? undefined : ({ "--strip-body-max": `${bodyMax}px` } as CSSProperties);
  return (
    <div className={cx(s.strip, !expanded && s["strip-rolled"])} data-kit-part="printout">
      <div className={s["strip-head"]}>
        <span className={s["strip-title"]}>{KIT_COPY.printout}</span>
        <button type="button" className={s["strip-toggle"]} aria-expanded={expanded} aria-controls={bodyId} onClick={onToggle}>
          {expanded ? KIT_COPY.rollUp : KIT_COPY.unroll}
        </button>
      </div>
      <div id={bodyId} className={s["strip-body"]} style={bodyStyle} data-kit="rules" role="region" aria-label={KIT_COPY.printout} tabIndex={0} hidden={!expanded}>
        {lines.length > 0 && <pre className={s["strip-print"]}>{lines.join("\n")}</pre>}
        {truncated && <p className={s["strip-note"]}>{KIT_COPY.truncatedNote}</p>}
        {detail !== null && (
          <div className={s["strip-detail"]}>
            {detail.heading !== null && <p className={s["strip-detail-heading"]}>{detail.heading}</p>}
            <pre className={s["strip-print"]}>{detail.lines.join("\n")}</pre>
          </div>
        )}
      </div>
    </div>
  );
}
