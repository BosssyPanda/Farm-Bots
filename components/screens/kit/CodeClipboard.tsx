import { useId, useRef, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { cx } from "@/lib/ui/cx";
import { ChevronIcon } from "./icons";
import { FileTabs, tabId, type FileTabsProps } from "./FileTabs";
import { hang, tokenizeLine } from "./highlight";
import { KIT_COPY } from "./copy";
import { PrintoutStrip, type PrintoutStripProps } from "./PrintoutStrip";
import { usePrintoutFit } from "./usePrintoutFit";
import styles from "./kit.module.css";

const s = styles;

export type StatusKind = "idle" | "running" | "pass" | "fail";

export interface CodeClipboardProps {
  readonly fileName: string;
  /** The red stamp tag in the header; null for none. */
  readonly tag: string | null;
  readonly code: string;
  /** kind `fail` shows the red "Not yet" tag and `reason` (text is then unused). */
  readonly status: { readonly text: string; readonly kind: StatusKind; readonly reason?: string };
  /** 1-based lines to mark as a compile problem. */
  readonly markedLines?: readonly number[];
  /** The printout strip under the board; null or omitted for none. Folds with the clipboard. */
  readonly printout?: PrintoutStripProps | null;
  readonly folded: boolean;
  readonly onFoldChange: (folded: boolean) => void;
  /** The code editor, in place of the static code; it brings its own code area (CODE_AREA_CLASS). */
  readonly editor?: ReactNode;
  /** The pointer moved onto the clipboard, or the focus went into it: time to fetch the editor. */
  readonly onReach?: () => void;
  /** A lesson step's note on the right of the head (replaces the red tag when set). */
  readonly headNote?: string | null;
  /** A lesson step's question and choices, on the sheet under the code. */
  readonly below?: ReactNode;
  /** A lesson step's result lines, in place of the status footer. */
  readonly foot?: ReactNode;
  /** One tab per file, for a task with several files; omitted or null for one file (the head names it, as before). */
  readonly fileTabs?: Omit<FileTabsProps, "panelId" | "idBase"> | null;
}

function codeAreaClass(): string {
  const name = s["code-wrap"];
  if (name === undefined) throw new Error("kit.module.css has no .code-wrap class");
  return name;
}

/** The code area's class, for an editor that takes the static code's place. */
export const CODE_AREA_CLASS: string = codeAreaClass();

/** The static code's numbered, coloured lines; an editor shows them until it is ready. */
export function CodeLines({ code, marked }: { readonly code: string; readonly marked: readonly number[] }): ReactElement {
  const lines = code.split("\n");
  return (
    <ol className={s.code} role="list" aria-label={`${KIT_COPY.codeLines}, ${lines.length} lines`}>
      {lines.map((line, index) => (
        <li className={cx(s.ln, marked.includes(index + 1) && s["ln-marked"])} key={index} data-line={index + 1} data-marked={marked.includes(index + 1) ? "true" : undefined}>
          <span className={s.no} aria-hidden="true">{index + 1}</span>
          {marked.includes(index + 1) && <span className="sr-only">{KIT_COPY.markedLine}</span>}
          <code className={s.tx} style={hang(line)}>
            {tokenizeLine(line).map((token, k) =>
              token.kind === null ? token.text : <span key={k} className={s[token.kind]}>{token.text}</span>,
            )}
          </code>
        </li>
      ))}
    </ol>
  );
}

function CodeView({ code, label, marked }: { readonly code: string; readonly label: string; readonly marked: readonly number[] }): ReactElement {
  return (
    <div className={CODE_AREA_CLASS} data-kit="code-wrap" role="region" aria-label={label} tabIndex={0}>
      <CodeLines code={code} marked={marked} />
    </div>
  );
}

/** Bossy's clipboard: header, ruled code, status footer. It folds to a "Code" tab on the right edge. */
export function CodeClipboard(props: CodeClipboardProps): ReactElement {
  const { fileName, tag, code, status, markedLines = [], printout = null, folded, onFoldChange, editor = null, onReach, headNote = null, below = null, foot = null, fileTabs = null } = props;
  const reach = (): void => onReach?.();
  const cardId = useId();
  const titleId = `${cardId}-title`;
  const panelId = `${cardId}-panel`;
  const openIndex = fileTabs === null ? -1 : fileTabs.tabs.findIndex((tab) => tab.name === fileTabs.active);
  const openTab = fileTabs === null ? undefined : fileTabs.tabs[openIndex];
  if (fileTabs !== null && openTab === undefined) throw new RangeError(`the open tab "${fileTabs.active}" is not one of the files`);
  const body = editor ?? <CodeView code={code} label={fileName} marked={markedLines} />;
  const stack = useRef<HTMLDivElement | null>(null);
  const fit = usePrintoutFit(stack, printout !== null, printout?.expanded ?? false);
  return (
    <div className={cx(s.dock, folded && s["is-folded"])} onPointerEnter={reach} onFocus={reach}>
      <div ref={stack} className={s.stack} style={fit.shift > 0 ? ({ "--stack-shift": `${-fit.shift}px` } as CSSProperties) : undefined}>
      <aside id={cardId} className={cx(s.card, s.glass)} aria-labelledby={titleId} inert={folded} data-kit-part="card" data-tabs={fileTabs === null ? undefined : fileTabs.skin}>
        {fileTabs !== null && <FileTabs {...fileTabs} panelId={panelId} idBase={`${cardId}-tab`} />}
        <div className={s["card-head"]}>
          <span className={s["card-dot"]} aria-hidden="true" />
          <h2 className={s["card-file"]} id={titleId}>{fileName}</h2>
          {headNote !== null && <span className={s["head-note"]}>{headNote}</span>}
          {headNote === null && tag !== null && <span className={s.tag}>{tag}</span>}
          <button type="button" className={s["icon-btn"]} aria-expanded={!folded} aria-controls={cardId} aria-label={KIT_COPY.foldLabel} aria-keyshortcuts="C" onClick={() => onFoldChange(true)}>
            <ChevronIcon direction="right" />
          </button>
        </div>
        {fileTabs === null ? (
          body
        ) : (
          <div
            id={panelId}
            role="tabpanel"
            aria-labelledby={tabId(`${cardId}-tab`, openIndex)}
            className={s["file-panel"]}
            style={{ "--tab-rows": Math.ceil(fileTabs.tabs.length / 3) } as CSSProperties}
            data-readonly={openTab?.readOnly === true ? "true" : undefined}
          >
            {body}
          </div>
        )}
        {below}
        {foot !== null ? <div className={s["lesson-foot"]}>{foot}</div> : null}
        <div hidden={foot !== null} className={cx(s["card-foot"], status.kind === "fail" && s["card-foot-fail"])}>
          <p className={cx(s.status, status.kind === "fail" && s["status-fail"])} role="status" aria-live="polite" data-kind={status.kind}>
            {status.kind === "fail" ? (
              <>
                <span className={s["not-yet"]}>{KIT_COPY.notYet}</span>
                <span className={s["fail-reason"]}>{status.reason ?? status.text}</span>
              </>
            ) : (
              <>
                <span className={s["status-dot"]} aria-hidden="true" />
                <span>{status.text}</span>
              </>
            )}
          </p>
        </div>
      </aside>
      {printout !== null && <PrintoutStrip {...printout} bodyMax={fit.bodyMax} />}
      </div>
      <button type="button" className={cx(s["card-tab"], s.glass)} aria-expanded={!folded} aria-controls={cardId} aria-keyshortcuts="C" inert={!folded} onClick={() => onFoldChange(false)} data-kit-part="cardTab">
        <ChevronIcon direction="left" />
        <span className={s["card-tab-text"]}>{KIT_COPY.tabLabel}</span>
      </button>
    </div>
  );
}
