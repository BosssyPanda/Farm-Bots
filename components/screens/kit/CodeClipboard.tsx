import { useId, type ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { ChevronIcon } from "./icons";
import { tokenizeLine } from "./highlight";
import { KIT_COPY } from "./copy";
import styles from "./kit.module.css";

const s = styles;

export type StatusKind = "idle" | "running" | "pass";

export interface CodeClipboardProps {
  readonly fileName: string;
  /** The red stamp tag in the header; null for none. */
  readonly tag: string | null;
  readonly code: string;
  readonly status: { readonly text: string; readonly kind: StatusKind };
  readonly folded: boolean;
  readonly onFoldChange: (folded: boolean) => void;
}

function CodeView({ code, label }: { readonly code: string; readonly label: string }): ReactElement {
  const lines = code.split("\n");
  return (
    <div className={s["code-wrap"]} data-kit="code-wrap" role="region" aria-label={label} tabIndex={0}>
      <ol className={s.code} role="list" aria-label={`${KIT_COPY.codeLines}, ${lines.length} lines`}>
        {lines.map((line, index) => (
          <li className={s.ln} key={index} data-line={index + 1}>
            <span className={s.no} aria-hidden="true">{index + 1}</span>
            <code className={s.tx}>
              {tokenizeLine(line).map((token, k) =>
                token.kind === null ? token.text : <span key={k} className={s[token.kind]}>{token.text}</span>,
              )}
            </code>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Bossy's clipboard: header, ruled code, status footer. It folds to a "Code" tab on the right edge. */
export function CodeClipboard({ fileName, tag, code, status, folded, onFoldChange }: CodeClipboardProps): ReactElement {
  const cardId = useId();
  const titleId = `${cardId}-title`;
  return (
    <div className={cx(s.dock, folded && s["is-folded"])}>
      <aside id={cardId} className={cx(s.card, s.glass)} aria-labelledby={titleId} inert={folded} data-kit-part="card">
        <div className={s["card-head"]}>
          <span className={s["card-dot"]} aria-hidden="true" />
          <h2 className={s["card-file"]} id={titleId}>{fileName}</h2>
          {tag !== null && <span className={s.tag}>{tag}</span>}
          <button type="button" className={s["icon-btn"]} aria-expanded={!folded} aria-controls={cardId} aria-label={KIT_COPY.foldLabel} aria-keyshortcuts="C" onClick={() => onFoldChange(true)}>
            <ChevronIcon direction="right" />
          </button>
        </div>
        <CodeView code={code} label={fileName} />
        <div className={s["card-foot"]}>
          <p className={s.status} role="status" aria-live="polite" data-kind={status.kind}>
            <span className={s["status-dot"]} aria-hidden="true" />
            <span>{status.text}</span>
          </p>
        </div>
      </aside>
      <button type="button" className={cx(s["card-tab"], s.glass)} aria-expanded={!folded} aria-controls={cardId} aria-keyshortcuts="C" inert={!folded} onClick={() => onFoldChange(false)} data-kit-part="cardTab">
        <ChevronIcon direction="left" />
        <span className={s["card-tab-text"]}>{KIT_COPY.tabLabel}</span>
      </button>
    </div>
  );
}
