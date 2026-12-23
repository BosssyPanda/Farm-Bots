import { useEffect, useId, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { cx } from "@/lib/ui/cx";
import { ChevronIcon } from "./icons";
import { FileTabs, tabId, type FileTabsProps } from "./FileTabs";
import { SheetHeadContext } from "@/components/screens/explain/SheetHead";
import { hang, tokenizeLine, type Token } from "./highlight";
import { KIT_COPY } from "./copy";
import { PrintoutStrip, type PrintoutStripProps } from "./PrintoutStrip";
import { PAPER_ATTRIBUTE, PAPER_END_ATTRIBUTE } from "@/lib/editor/followCaret";
import { usePrintoutFit } from "./usePrintoutFit";
import { useKitReduced } from "./useKitReduced";
import styles from "./kit.module.css";

const s = styles;

/** The lit line follows Bossy in this long, and keeps clear of the soft fade at the paper's lower edge. */
const LIT_SCROLL_MS = 200;
const LIT_FADE_PX = 44;

import { SignsRow, type SignsRowProps } from "./SignsRow";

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
  /** The row of code signs under the code (lib/ui/signs.ts); null or omitted: none (a Watch, a Predict, a solved or read-only step). */
  readonly signs?: SignsRowProps | null;
  /** A lesson step's result lines, in place of the status footer. */
  readonly foot?: ReactNode;
  /** Names the paper on show (a lesson step, a challenge): when it changes, the scrolled paper goes back to its top. */
  readonly paperKey?: string;
  /** Counts the results shown on this paper: a change scrolls the result into view even when its words are the same as before. */
  readonly resultTick?: number;
  /** One tab per file, for a task with several files; omitted or null for one file (the head names it, as before). */
  readonly fileTabs?: Omit<FileTabsProps, "panelId" | "idBase"> | null;
  /**
   * A sheet of paper on the clipboard in place of the code (the "Bossy explains" card, the first greeting): the head shows its
   * title, the code stays mounted but hidden, so nothing typed or picked is lost. null or omitted: the code, as always.
   */
  readonly sheet?: { readonly title: string; readonly body: ReactNode; readonly tabs?: boolean } | null;
}

function codeAreaClass(): string {
  const name = s["code-wrap"];
  if (name === undefined) throw new Error("kit.module.css has no .code-wrap class");
  return name;
}

/** The code area's class, for an editor that takes the static code's place. */
export const CODE_AREA_CLASS: string = codeAreaClass();

/**
 * The static code's numbered, coloured lines; an editor shows them until it is ready. A wrapped line hangs its indent
 * unless `hanging` is false: an editor's type-ahead textarea laid over these lines cannot hang, so its stand-in lines must not.
 */
export interface FixRange {
  readonly line: number;
  readonly col: number;
  readonly endCol: number;
}

/** One line's text, coloured, with the columns autocorrect repaired (1-based, `endCol` exclusive) on #FFD27A. */
export function MarkedTokens({ text, tokenize = tokenizeLine, ranges }: { readonly text: string; readonly tokenize?: (line: string) => readonly Token[]; readonly ranges: readonly { readonly col: number; readonly endCol: number }[] }): ReactElement {
  const colour = (piece: string): ReactElement => (
    <>
      {tokenize(piece).map((token, k) => (token.kind === null ? token.text : <span key={k} className={s[token.kind]}>{token.text}</span>))}
    </>
  );
  if (ranges.length === 0) return colour(text);
  const pieces: ReactElement[] = [];
  let at = 0;
  for (const range of [...ranges].sort((a, b) => a.col - b.col)) {
    const from = Math.max(at, Math.min(text.length, range.col - 1));
    const to = Math.max(from, Math.min(text.length, range.endCol - 1));
    if (from > at) pieces.push(<span key={`p${at}`}>{colour(text.slice(at, from))}</span>);
    if (to > from) pieces.push(<span key={`m${from}`} className={s["fixed-word"]}>{colour(text.slice(from, to))}</span>);
    at = to;
  }
  if (at < text.length) pieces.push(<span key={`p${at}`}>{colour(text.slice(at))}</span>);
  return <>{pieces}</>;
}

export function CodeLines({ code, marked, hanging = true, tokenize = tokenizeLine, label = KIT_COPY.codeLines, fixMarks = [] }: { readonly label?: string; readonly code: string; readonly marked: readonly number[]; readonly hanging?: boolean; readonly tokenize?: (line: string) => readonly Token[]; readonly fixMarks?: readonly FixRange[] }): ReactElement {
  const lines = code.split("\n");
  return (
    <ol className={s.code} role="list" aria-label={`${label}, ${lines.length} lines`}>
      {lines.map((line, index) => (
        <li className={cx(s.ln, marked.includes(index + 1) && s["ln-marked"], fixMarks.some((mark) => mark.line === index + 1) && s["ln-fixed"])} key={index} data-line={index + 1} data-marked={marked.includes(index + 1) ? "true" : undefined}>
          <span className={s.no} aria-hidden="true">{index + 1}</span>
          {marked.includes(index + 1) && <span className="sr-only">{KIT_COPY.markedLine}</span>}
          <code className={s.tx} style={hanging ? hang(line) : undefined}>
            <MarkedTokens text={line} tokenize={tokenize} ranges={fixMarks.filter((mark) => mark.line === index + 1)} />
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
  const { fileName, tag, code, status, markedLines = [], printout = null, folded, onFoldChange, editor = null, onReach, headNote = null, below = null, signs = null, foot = null, paperKey, resultTick = 0, fileTabs = null, sheet = null } = props;
  const reach = (): void => onReach?.();
  const cardId = useId();
  const titleId = `${cardId}-title`;
  const panelId = `${cardId}-panel`;
  const openIndex = fileTabs === null ? -1 : fileTabs.tabs.findIndex((tab) => tab.name === fileTabs.active);
  const openTab = fileTabs === null ? undefined : fileTabs.tabs[openIndex];
  if (fileTabs !== null && openTab === undefined) throw new RangeError(`the open tab "${fileTabs.active}" is not one of the files`);
  const tabbed = fileTabs !== null && sheet === null;
  const [headSlot, setHeadSlot] = useState<HTMLElement | null>(null);
  const paper = editor ?? <CodeView code={code} label={fileName} marked={markedLines} />;
  const stack = useRef<HTMLDivElement | null>(null);
  const body = useRef<HTMLDivElement | null>(null);
  const result = useRef<HTMLDivElement | null>(null);
  const shown = useRef("");
  const ticked = useRef(resultTick);
  const fit = usePrintoutFit(stack, printout !== null, printout?.expanded ?? false);
  // The paper scrolls inside the card when the card is taller than the dock (a big text size, a long answer sheet): a new
  // result, a Not yet line or a Right line, is brought into view, so a run or a check never ends below the window. A paper
  // that has just opened shows its top (the code), whatever lines it already carries.
  const resultText = (): string => {
    const line = result.current;
    if (line === null) return "";
    return foot !== null || status.kind === "fail" || status.kind === "pass" ? (line.textContent ?? "") : "";
  };
  /** Scrolls the paper just enough to show `line`: its top when it is taller than the paper or above it, else its bottom. */
  const reveal = (scroller: HTMLElement, line: HTMLElement): void => {
    const box = scroller.getBoundingClientRect();
    const at = line.getBoundingClientRect();
    if (at.height >= box.height || at.top < box.top) scroller.scrollTop += at.top - box.top;
    else if (at.bottom > box.bottom) scroller.scrollTop += at.bottom - box.bottom;
  };
  useEffect(() => {
    shown.current = resultText();
    ticked.current = resultTick;
    const scroller = body.current;
    if (scroller === null) return;
    scroller.scrollTop = 0;
    // A step that opens with the caret in its part (Tweak, Write, Fill) shows that part, not the top of the paper.
    const caret = document.activeElement;
    if (caret instanceof HTMLElement && caret !== scroller && scroller.contains(caret)) reveal(scroller, caret);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new paper restarts the scroll
  }, [paperKey]);
  // data-more: the paper has more below the window's lower edge (kit.module.css fades it softly and shows the scroll bar).
  useEffect(() => {
    const scroller = body.current;
    if (scroller === null) return undefined;
    let frame = 0;
    const update = (): void => {
      frame = 0;
      scroller.dataset.more = scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 2 ? "true" : "false";
    };
    const later = (): void => {
      if (frame === 0) frame = window.requestAnimationFrame(update);
    };
    update();
    scroller.addEventListener("scroll", later, { passive: true });
    const resize = typeof ResizeObserver === "function" ? new ResizeObserver(later) : null;
    resize?.observe(scroller);
    const mutate = new MutationObserver(later);
    mutate.observe(scroller, { childList: true, subtree: true, characterData: true });
    return () => {
      scroller.removeEventListener("scroll", later);
      resize?.disconnect();
      mutate.disconnect();
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, []);
  // A Watch plays: the lit line (with its value tag) follows Bossy. It stays fully in view with a line of code above and below
  // it and clear of the paper fade, going down and back up. Only a new line, tag, file or paper brings the paper back to it:
  // a re-render does not, so a player who scrolled by hand is left alone. While a line is lit the result text is not chased.
  const litKey = useRef("");
  const litFrame = useRef(0);
  const noMotion = useKitReduced(false);
  useEffect(() => () => window.cancelAnimationFrame(litFrame.current), []);
  /** Moves the paper by `delta` px: eased over about 200 ms, at once under reduced motion. */
  const glide = (scroller: HTMLElement, delta: number): void => {
    window.cancelAnimationFrame(litFrame.current);
    const from = scroller.scrollTop;
    const to = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, from + delta));
    if (noMotion) {
      scroller.scrollTop = to;
      return;
    }
    const start = performance.now();
    const step = (now: number): void => {
      const k = Math.min(1, (now - start) / LIT_SCROLL_MS);
      scroller.scrollTop = from + (to - from) * (1 - Math.pow(1 - k, 3));
      if (k < 1) litFrame.current = window.requestAnimationFrame(step);
    };
    litFrame.current = window.requestAnimationFrame(step);
  };
  useEffect(() => {
    const scroller = body.current;
    const row = scroller?.querySelector<HTMLElement>('li[data-lit="true"]') ?? null;
    if (scroller === null || row === null) {
      litKey.current = "";
      return;
    }
    const key = [paperKey ?? "", fileTabs?.active ?? "", row.dataset.line ?? "", row.querySelector('[data-kit-part="watchTag"]')?.textContent ?? ""].join("|");
    if (key === litKey.current) return;
    litKey.current = key;
    const box = scroller.getBoundingClientRect();
    const at = row.getBoundingClientRect();
    const above = row.previousElementSibling instanceof HTMLElement ? row.previousElementSibling.getBoundingClientRect().height : 0;
    const next = row.nextElementSibling instanceof HTMLElement ? row.nextElementSibling.getBoundingClientRect().height : 0;
    const top = box.top + above;
    const bottom = box.bottom - (next === 0 ? 0 : Math.max(next, LIT_FADE_PX));
    let delta = 0;
    if (at.height >= bottom - top || at.top < top) delta = at.top - top;
    else if (at.bottom > bottom) delta = at.bottom - bottom;
    window.cancelAnimationFrame(litFrame.current);
    if (delta === 0) return;
    glide(scroller, delta);
  });
  useEffect(() => {
    const scroller = body.current;
    const line = result.current;
    const text = resultText();
    // While a line runs the lit line leads; once the Watch has ended the end message comes into view, with the last lit line
    // when the paper has the room.
    const litRow = scroller?.querySelector<HTMLElement>('li[data-lit="true"]') ?? null;
    if (litRow !== null) {
      const ended = scroller !== null && line !== null && text !== "" && text !== shown.current && !/is running/.test(text);
      shown.current = text;
      ticked.current = resultTick;
      if (ended) {
        const box = scroller.getBoundingClientRect();
        const end = line.getBoundingClientRect();
        const row = litRow.getBoundingClientRect();
        let delta = end.bottom > box.bottom ? end.bottom - box.bottom : end.top < box.top ? end.top - box.top : 0;
        if (end.bottom - row.top <= box.height) delta = Math.min(delta, row.top - box.top);
        if (delta !== 0) glide(scroller, delta);
      }
      return;
    }
    const again = ticked.current !== resultTick;
    ticked.current = resultTick;
    if (scroller === null || line === null || (text === shown.current && !again)) return;
    shown.current = text;
    if (text === "") return;
    reveal(scroller, line);
    // A wrong Fill check: the first wrong blank's code line comes into view with its Not yet line when the paper has the room.
    const wrongRow = scroller.querySelector('input[aria-invalid="true"]')?.closest("li") ?? null;
    if (wrongRow === null) return;
    const box = scroller.getBoundingClientRect();
    const row = wrongRow.getBoundingClientRect();
    const end = line.getBoundingClientRect();
    if (row.top < box.top && end.bottom - row.top <= box.height) scroller.scrollTop += row.top - box.top;
  });
  // The printout that comes under the clipboard takes some of its height (usePrintoutFit): the result line stays in view.
  const { cardMax } = fit;
  useEffect(() => {
    const scroller = body.current;
    const line = result.current;
    if (cardMax !== null && scroller !== null && line !== null && resultText() !== "") reveal(scroller, line);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new height of the clipboard
  }, [cardMax]);
  return (
    <div className={cx(s.dock, folded && s["is-folded"])} data-kit-dock="" onPointerEnter={reach} onFocus={reach}>
      <div ref={stack} className={s.stack} style={{ ...(fit.shift > 0 ? { "--stack-shift": `${-fit.shift}px` } : {}), ...(fit.cardMax === null ? {} : { "--card-max": `${fit.cardMax}px` }) } as CSSProperties}>
      <aside id={cardId} className={cx(s.card, s.glass)} aria-labelledby={titleId} inert={folded} data-kit-part="card" data-sheet={sheet === null ? undefined : "true"} data-tabs={fileTabs === null || sheet !== null ? undefined : "paper"}>
        {fileTabs !== null && <div hidden={sheet !== null}><FileTabs {...fileTabs} panelId={panelId} idBase={`${cardId}-tab`} /></div>}
        <div className={s["card-head"]} style={sheet?.tabs === true ? { position: "relative" } : undefined}>
          <span className={s["card-dot"]} aria-hidden="true" />
          {/* With tabs the file's name stands only on its tab: the head keeps the arrow and Read only, the name stays for screen readers. */}
          <h2 className={tabbed || sheet?.tabs === true ? s["sr-only"] : s["card-file"]} id={titleId}>{sheet === null ? fileName : sheet.title}</h2>
          {sheet?.tabs === true && <div ref={setHeadSlot} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />}
          {tabbed && <span className={s["card-gap"]} aria-hidden="true" />}
          {sheet === null && headNote !== null && <span className={s["head-note"]}>{headNote}</span>}
          {sheet === null && headNote === null && tag !== null && <span className={s.tag}>{tag}</span>}
          <button type="button" className={s["icon-btn"]} aria-expanded={!folded} aria-controls={cardId} aria-label={KIT_COPY.foldLabel} aria-keyshortcuts="C" onClick={() => onFoldChange(true)}>
            <ChevronIcon direction="right" />
          </button>
        </div>
        <div ref={body} className={s["card-body"]} {...{ [PAPER_ATTRIBUTE]: "" }}>
        {sheet !== null && <SheetHeadContext.Provider value={headSlot}>{sheet.body}</SheetHeadContext.Provider>}
        <div hidden={sheet !== null}>
        {fileTabs === null ? (
          paper
        ) : (
          <div
            id={panelId}
            role="tabpanel"
            aria-labelledby={tabId(`${cardId}-tab`, openIndex)}
            className={s["file-panel"]}
            data-readonly={openTab?.readOnly === true ? "true" : undefined}
          >
            {paper}
          </div>
        )}
        {/* With a line of its own (a challenge, the farm) the signs, the notes and the result stay at the lower edge and the code scrolls above
            them: a wrong run never carries the player away from the line they wrote. */}
        <div className={foot === null ? s["card-end"] : s["card-end-loose"]} {...(foot === null ? { [PAPER_END_ATTRIBUTE]: "" } : {})}>
        {signs !== null && sheet === null && <SignsRow {...signs} />}
        {below}
        {foot !== null ? <div ref={result} className={s["lesson-foot"]}>{foot}</div> : null}
        <div ref={foot === null ? result : undefined} hidden={foot !== null} className={cx(s["card-foot"], status.kind === "fail" && s["card-foot-fail"])}>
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
        </div>
        </div>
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
