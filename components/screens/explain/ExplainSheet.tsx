"use client";
/**
 * The "Bossy explains" card (design.md change 3; founder pick "Paper on the clipboard"): a sheet of paper on the clipboard, in
 * place of the code. The code is on it with its 4 parts in 4 colours, and a thin pen line runs from each part to its own
 * sentence. The sentences stand directly under their own code line (lib/ui/explainLayout.ts has the rules); no line touches a letter.
 * The sheet measures itself (the size of the code follows the width of the paper) and draws the lines in an SVG over it.
 */
import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { tokenizeSql } from "@/components/screens/kit/highlight";
import { KIT_COPY } from "@/components/screens/kit/copy";
import type { ExplainCard } from "@/lib/ui/explainCards";
import { PAPER_COLOURS } from "@/lib/ui/explainColours";
import { charParts, codeSize, groupOf, layoutGroup, placeMarks, type GroupLayout, type PlacedMark, type Wire } from "@/lib/ui/explainLayout";
import styles from "./explain.module.css";
import { penPath, type Point } from "./pen";

/** The code's size on a wide paper, in px (design.md change 4: 17 px), and the smallest it may shrink to so the widest line fits (14 px: a wider line makes the sheet scroll sideways instead). */
const CODE_BASE = 17;
const CODE_FLOOR = 14;
/** Gutter beside the code for the bracket and the joined marks, in px from the code. */
const GUTTER = 12;

interface Plan {
  /** Per code line: the layout of its slips, and the px gap above them. */
  readonly groups: readonly { readonly layout: GroupLayout; readonly gap: number }[];
}

interface Drawn {
  readonly underlines: readonly { readonly part: number; readonly d: string }[];
  readonly wires: readonly { readonly part: number; readonly d: string; readonly dot: Point | null }[];
}

/** The paper colours of the code in a database card's plain stretches (the editor's SQL kinds, on paper). */
const SQL_INK: Readonly<Record<string, string>> = { k: "#B4401F", t: "#7A5200", m: "#1F6E54", n: "#7B2F7A", c: "#6F6253" };

/** A plain stretch of a database card in SQL colours; a Java card's stays plain. */
function plain(text: string, sql: boolean): ReactNode {
  if (!sql) return text;
  return tokenizeSql(text).map((token, i) => (token.kind === null ? token.text : <span key={i} style={{ color: SQL_INK[token.kind] }}>{token.text}</span>));
}

const NOTHING: { readonly plan: Plan; readonly drawn: Drawn } = { plan: { groups: [] }, drawn: { underlines: [], wires: [] } };

function round(value: number): number {
  return Math.round(value * 2) / 2;
}

export interface ExplainSheetProps {
  readonly card: ExplainCard;
  /** Challenge only: the small "All steps" button at the foot of the sheet; null or omitted: none. */
  readonly onAllSteps?: (() => void) | null;
  /** A lesson's first card only: the test-out button, straight to the lesson's challenge; null or omitted: none. */
  readonly onKnowIt?: (() => void) | null;
}

export function ExplainSheet({ card, onAllSteps = null, onKnowIt = null }: ExplainSheetProps): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const lines = useRef<(HTMLParagraphElement | null)[]>([]);
  const slips = useRef<Map<number, HTMLLIElement>>(new Map());
  const [width, setWidth] = useState(0);
  const [state, setState] = useState(NOTHING);
  const fontPx = width === 0 ? CODE_BASE : codeSize(card, width, CODE_BASE, CODE_FLOOR);
  const parts = charParts(card);

  const measure = useCallback((): void => {
    const rootBox = root.current?.getBoundingClientRect();
    const innerBox = inner.current?.getBoundingClientRect();
    const probeBox = probe.current?.getBoundingClientRect();
    if (rootBox === undefined || innerBox === undefined || probeBox === undefined) return;
    const available = round(innerBox.width);
    if (available !== width) setWidth(available);
    const charW = probeBox.width / 10;
    const left = innerBox.left - rootBox.left;
    const f = fontPx;
    const sample = slips.current.values().next().value;
    const slipPx = sample === undefined ? 15 : parseFloat(getComputedStyle(sample).fontSize);
    const slipScale = Number.isFinite(slipPx) && slipPx > 0 ? slipPx / 15 : 1;
    const marks = placeMarks(card);
    const rowY = (mark: PlacedMark): number => {
      const box = lines.current[mark.line]?.getBoundingClientRect();
      return (box === undefined ? 0 : box.top - rootBox.top) + f * 1.42 + 2 + mark.depth * 4.5;
    };
    const groups = card.code.map((_, line) => {
      const wires = groupOf(card, line);
      const anchors = wires.map((wire) => (wire.mark === null ? null : wire.col * charW));
      // A slip wraps to about 3 lines: the longer the sentence, the wider it asks to be (150 to 232 px at the normal text size).
      const minSlips = wires.map((wire) => round(Math.min(232, Math.max(150, ((card.parts[wire.part]?.say.length ?? 0) * 7.2) / 3 + 36)) * slipScale));
      const layout = layoutGroup(wires, anchors, { width: available, minSlip: round(232 * slipScale), minSlips });
      return { layout, gap: wires.length === 0 ? 0 : round(12 + Math.min(26, layout.shift * 0.35)) };
    });
    const plan: Plan = { groups };

    const underlines = marks.map((mark) => {
      const y = rowY(mark);
      const x0 = left + mark.from * charW;
      const x1 = left + mark.to * charW;
      const points: Point[] = [];
      const pieces = Math.max(2, Math.round((x1 - x0) / 10));
      for (let k = 0; k <= pieces; k += 1) points.push([x0 + ((x1 - x0) * k) / pieces, y + (k % 2 === 0 ? 0 : 0.8)]);
      return { part: mark.part, d: penPath(points, mark.part + 5, 0.4) };
    });

    const wires: Drawn["wires"][number][] = [];
    card.code.forEach((_, line) => {
      const group = groupOf(card, line);
      const layout = groups[line]?.layout;
      if (layout === undefined) return;
      const lineMarks = marks.filter((mark) => mark.line === line);
      const diagonalStart = lineMarks.length === 0 ? 0 : Math.max(...lineMarks.map(rowY)) + 5;
      group.forEach((wire: Wire, k) => {
        const slip = slips.current.get(wire.part);
        const slipBox = slip?.getBoundingClientRect();
        const box = layout.slips[k];
        if (slipBox === undefined || box === undefined) return;
        const top = slipBox.top - rootBox.top;
        const seed = wire.part + 1;
        if (wire.mark === null) {
          // "Both lines": a bracket in the margin, and its wire down the margin into the slip's left edge.
          const span = card.parts[wire.part]?.bracket ?? [0, 0];
          const first = lines.current[span[0]]?.getBoundingClientRect();
          const last = lines.current[span[1]]?.getBoundingClientRect();
          if (first === undefined || last === undefined) return;
          const gx = left - GUTTER;
          const y0 = first.top - rootBox.top + f * 0.3;
          const y1 = last.bottom - rootBox.top - f * 0.3;
          const mid = top + slipBox.height / 2;
          wires.push({ part: wire.part, d: `${penPath([[gx + 7, y0], [gx, y0], [gx, mid], [slipBox.left - rootBox.left, mid]], seed, 1.2)} ${penPath([[gx, y1], [gx + 7, y1]], seed + 3, 0)}`, dot: [slipBox.left - rootBox.left, mid] });
          return;
        }
        const startY = rowY(wire.mark);
        const x0 = left + wire.col * charW;
        const x1 = left + (box.dropX ?? 0);
        const points: Point[] = [];
        if (wire.hook) points.push([left + wire.mark.from * charW, startY]);
        points.push([x0, startY]);
        if (Math.abs(x1 - x0) < 2) {
          points.push([x0, top]);
        } else {
          const dy = Math.max(0, Math.min(layout.shift * 0.35, 26, top - diagonalStart - 6));
          points.push([x0, diagonalStart], [x1, diagonalStart + dy], [x1, top]);
        }
        wires.push({ part: wire.part, d: penPath(points, seed, 1.4), dot: [points[points.length - 1]?.[0] ?? x1, top] });
      });
    });

    // A part with several marks joins the earlier ones to its last one through the margin (the side with nothing on the underline's row).
    card.parts.forEach((part, index) => {
      const own = marks.filter((mark) => mark.part === index);
      if (own.length < 2) return;
      const last = own[own.length - 1];
      if (last === undefined) return;
      const blocked = (side: "left" | "right"): boolean =>
        own.some((mark) =>
          marks.some((other) => other.part !== index && other.line === mark.line && other.depth === mark.depth && (side === "left" ? other.to <= mark.from : other.from >= mark.to)),
        );
      const side = !blocked("left") ? "left" : !blocked("right") ? "right" : null;
      if (side === null) return;
      const gx = side === "left" ? left - GUTTER : left + available + GUTTER - 4;
      const edge = (mark: PlacedMark): number => left + (side === "left" ? mark.from : mark.to) * charW;
      const lastY = rowY(last);
      const path = own
        .slice(0, -1)
        .map((mark) => penPath([[edge(mark), rowY(mark)], [gx, rowY(mark)], [gx, lastY], [edge(last), lastY]], index + 9, 0.9))
        .join(" ");
      wires.push({ part: index, d: path, dot: null });
    });

    const next = { plan, drawn: { underlines, wires } };
    setState((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
  }, [card, fontPx, width]);

  // After every render: the measure settles in a render or two (it only sets state when the numbers changed).
  useLayoutEffect(measure);
  useLayoutEffect(() => {
    const node = inner.current;
    if (node === null) return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    const fonts: FontFaceSet | undefined = document.fonts;
    void fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [measure]);

  const colour = (part: number): CSSProperties => ({ "--c": PAPER_COLOURS[part] ?? PAPER_COLOURS[0] }) as CSSProperties;

  return (
    <div ref={root} className={styles.sheet} data-explain="card" data-topic={card.topic} role="region" aria-label={card.title} tabIndex={0}>
      <div ref={inner} className={styles.inner} style={{ "--f": `${fontPx}px` } as CSSProperties}>
        <span ref={probe} className={styles.probe} aria-hidden="true">0000000000</span>
        {card.intro !== null && <p className={styles.intro}>{card.intro}</p>}
        {card.code.map((text, line) => {
          const group = groupOf(card, line);
          const layout = state.plan.groups[line];
          const runs: { part: number; text: string }[] = [];
          for (let col = 0; col < text.length; col += 1) {
            const part = parts[line]?.[col] ?? -1;
            const last = runs[runs.length - 1];
            if (last !== undefined && last.part === part) last.text += text.charAt(col);
            else runs.push({ part, text: text.charAt(col) });
          }
          return (
            <div key={line} className={styles.row}>
              <p ref={(node) => { lines.current[line] = node; }} className={styles.code} data-line={line + 1}>
                {runs.map((run, k) => (run.part < 0 ? <span key={k}>{plain(run.text, card.topic.startsWith("A3."))}</span> : <span key={k} className={styles.mark} style={colour(run.part)}>{run.text}</span>))}
              </p>
              {group.length > 0 && (
                <ol className={styles.notes} style={{ marginTop: layout?.gap ?? 20 }}>
                  {group.map((wire, k) => {
                    const part = card.parts[wire.part];
                    if (part === undefined) return null;
                    const box = layout?.layout.slips[k];
                    return (
                      <li
                        key={wire.part}
                        ref={(node) => {
                          if (node === null) slips.current.delete(wire.part);
                          else slips.current.set(wire.part, node);
                        }}
                        className={styles.slip}
                        style={{ ...colour(wire.part), width: box === undefined ? undefined : `${box.width}px` }}
                        data-part={wire.part}
                      >
                        <span className={styles.stamp} aria-hidden="true" />
                        <span>
                          <span className="sr-only">{part.part}: </span>
                          {part.say}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          );
        })}
        {onKnowIt !== null && (
          <div className={styles.knowIt}>
            <button type="button" className={styles.allSteps} data-know-it="" onClick={onKnowIt}>
              {KIT_COPY.knowIt}
            </button>
            <p className={styles.knowItNote}>{KIT_COPY.knowItNote}</p>
          </div>
        )}
        {onAllSteps !== null && (
          <div className={styles.foot}>
            <button type="button" className={styles.allSteps} onClick={onAllSteps}>
              {KIT_COPY.allSteps}
            </button>
          </div>
        )}
      </div>
      <svg className={styles.wires} aria-hidden="true" data-explain="lines">
        {state.drawn.underlines.map((line, k) => (
          <path key={`u${k}`} d={line.d} style={colour(line.part)} className={styles.under} />
        ))}
        {state.drawn.wires.map((wire, k) => (
          <g key={`w${k}`} style={colour(wire.part)}>
            <path d={wire.d} className={styles.wire} />
            {wire.dot !== null && <circle cx={wire.dot[0]} cy={wire.dot[1]} r={3.4} className={styles.dot} />}
          </g>
        ))}
      </svg>
    </div>
  );
}
