"use client";

import { animate } from "motion/react";
import { useEffect, useId, useRef, useState, type ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import dynamic from "next/dynamic";
import { StarIcon } from "./icons";
import { KIT_COPY, xpGain } from "./copy";
import { pop } from "./kitMotion";
import { useKitReduced } from "./useKitReduced";
import styles from "./kit.module.css";

const s = styles;

// The extras of a pass (best, row of right answers, closest bar, gold stamp, note) load when a pass brings them, not with the island page.
const ExtrasTop = dynamic(() => import("./ResultsExtrasView").then((m) => m.ExtrasTop), { ssr: false });
const ExtrasMiddle = dynamic(() => import("./ResultsExtrasView").then((m) => m.ExtrasMiddle), { ssr: false });
const ExtrasNote = dynamic(() => import("./ResultsExtrasView").then((m) => m.ExtrasNote), { ssr: false });

/** shared/ui.js: ROW_START_MS, ROW_GAP_MS, ROW_COUNT_MS, XP_LINE_GAP_MS. */
const ROW_START_MS = 420;
const ROW_GAP_MS = 320;
const ROW_COUNT_MS = 600;
const XP_LINE_GAP_MS = 380;

export interface ResultRow {
  readonly label: string;
  readonly value: string;
}

/** The sheet's way on to the island's next challenge. */
export interface ResultsNext {
  /** The plank's words (the island kit's copy). */
  readonly label: string;
  readonly onNext: () => void;
}

/** The extras under the rows (founder pick "On the paper"): all optional, none ever pays XP. */
export interface ResultsExtras {
  /** The fewest steps Bossy ever needed here; `newBest` when this run beat the old best, `oldBest` the one it beat. */
  readonly best: { readonly steps: number; readonly newBest: boolean; readonly oldBest: number | null } | null;
  /** Right answers in a row, this one included; stars show from 2. */
  readonly rightRow: number;
  /** The 1 bar for what is closest: its fill (0 to 1) and its words. */
  readonly bar: { readonly fraction: number; readonly text: string } | null;
  /** The gold stamp: the topics this pass mastered, and the XP each paid. */
  readonly mastered: ReadonlyArray<{ readonly title: string; readonly xp: number }>;
  /** "Go for gold": the 2 questions for the stamp (null: the topic has none to ask, or it is mastered). `quiet`: a wrong answer today, so "Try again tomorrow." */
  readonly gold: { readonly quiet: boolean; readonly onGo: () => void } | null;
}

export interface ResultsSheetProps {
  readonly extras?: ResultsExtras | null;
  readonly open: boolean;
  /** May be empty. */
  readonly rows: readonly ResultRow[];
  /** XP earned; null or 0 shows no XP chip. */
  readonly xp: number | null;
  /**
   * Set: its plank is the main one and Run again and Close sit beside it as secondary buttons. Null or absent
   * (the island's last challenge): Run again is the main plank, as before.
   */
  readonly next?: ResultsNext | null;
  readonly againDisabled?: boolean;
  /** The in-game motion setting is Reduce (the OS setting also counts): everything shows at once. */
  readonly reduced?: boolean;
  readonly onAgain: () => void;
  readonly onClose: () => void;
}

interface ParsedValue {
  readonly num: number;
  readonly format: (n: number) => string;
}

/** shared/ui.js parseValue: "13.6 s" counts 0 to 13.6 and keeps the text around the number. */
export function parseValue(value: string): ParsedValue | null {
  const match = /^([^\d-]*)(-?\d+(?:\.\d+)?)(.*)$/.exec(value);
  if (match === null) return null;
  const [, before = "", digits = "", after = ""] = match;
  const decimals = (digits.split(".")[1] ?? "").length;
  return { num: Number(digits), format: (n) => `${before}${n.toFixed(decimals)}${after}` };
}

function RowValue({ value, active, reduced }: { readonly value: string; readonly active: boolean; readonly reduced: boolean }): ReactElement {
  const spec = parseValue(value);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (!active || spec === null || reduced) return;
    const controls = animate(0, 1, { duration: ROW_COUNT_MS / 1000, ease: "linear", onUpdate: (k: number) => setProgress(1 - Math.pow(1 - k, 3)) });
    return () => {
      controls.stop();
      setProgress(0);
    };
    // spec is rebuilt each render from `value`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, reduced, value]);
  if (spec === null) return <>{value}</>;
  if (!active) return <>{spec.format(0)}</>;
  return <>{reduced ? spec.format(spec.num) : spec.format(spec.num * progress)}</>;
}

interface Reveal {
  readonly rows: number;
  readonly xp: boolean;
}

const NOTHING_YET: Reveal = { rows: 0, xp: false };

/** How many rows are revealed and whether the XP chip is, over time (shared/ui.js showResults). */
function useReveal(open: boolean, rowCount: number, hasXp: boolean, reduced: boolean): Reveal {
  const [state, setState] = useState<Reveal>(NOTHING_YET);
  useEffect(() => {
    if (!open || reduced) return;
    const timers: number[] = [];
    for (let i = 0; i < rowCount; i += 1) {
      timers.push(window.setTimeout(() => setState((now) => ({ ...now, rows: i + 1 })), ROW_START_MS + i * ROW_GAP_MS));
    }
    if (hasXp) timers.push(window.setTimeout(() => setState((now) => ({ ...now, xp: true })), ROW_START_MS + rowCount * ROW_GAP_MS + XP_LINE_GAP_MS));
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      setState(NOTHING_YET);
    };
  }, [open, rowCount, hasXp, reduced]);
  if (!open) return NOTHING_YET;
  return reduced ? { rows: rowCount, xp: hasXp } : state;
}

/** The signed-off work sheet on a clipboard, with the green "CHALLENGE PASSED" stamp. */
export function ResultsSheet({ open, rows, xp, extras = null, next = null, againDisabled = false, reduced = false, onAgain, onClose }: ResultsSheetProps): ReactElement {
  const titleId = useId();
  const noMotion = useKitReduced(reduced);
  const gain = xp ?? 0;
  const revealed = useReveal(open, rows.length, gain > 0, noMotion);
  const chip = useRef<HTMLParagraphElement | null>(null);
  const chipIn = revealed.xp;
  useEffect(() => {
    const node = chip.current;
    if (!chipIn || noMotion || node === null) return;
    return pop(node);
  }, [chipIn, noMotion]);
  return (
    <section className={cx(s.results, s.glass, open && s["is-in"])} role="dialog" aria-modal="false" aria-labelledby={titleId} inert={!open} data-kit-part="results">
      <h2 className={s["results-title"]} id={titleId}>{KIT_COPY.resultsTitle}</h2>
      {extras !== null && <ExtrasTop extras={extras} />}
      <ul className={s["results-rows"]}>
        {rows.map((row, index) => (
          <li key={row.label} className={cx(s["results-row"], index < revealed.rows && s["is-in"])}>
            <span className={s["row-label"]}>{row.label}</span>
            <span className={s["row-value"]}><RowValue value={row.value} active={index < revealed.rows} reduced={noMotion} /></span>
          </li>
        ))}
      </ul>
      {extras !== null && <ExtrasMiddle extras={extras} shown={revealed.rows >= rows.length} />}
      <p ref={chip} className={cx(s["results-xp"], revealed.xp && s["is-in"])} hidden={gain === 0}>
        <StarIcon />
        <span>{xpGain(gain)}</span>
      </p>
      <div className={cx(s["results-actions"], next !== null && s["has-next"])}>
        {next !== null && <button type="button" className={s["big-btn"]} onClick={next.onNext}>{next.label}</button>}
        <button type="button" className={s[next === null ? "big-btn" : "quiet-btn"]} aria-disabled={againDisabled} onClick={() => !againDisabled && onAgain()}>{KIT_COPY.runAgain}</button>
        <button type="button" className={s["quiet-btn"]} onClick={onClose}>{KIT_COPY.close}</button>
      </div>
      {extras !== null && <ExtrasNote extras={extras} />}
    </section>
  );
}
