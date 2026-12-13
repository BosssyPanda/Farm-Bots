"use client";
/**
 * The results board (founder answers 2026-12-13: line 146 "Wooden signboard (rec)", a wooden sign on two posts at the
 * bottom left; line 147 approves its labels): one visible test of a method challenge, from the run reply's visible
 * call (lib/ui/kit/board.ts has the rules). It reads in this order: the heading, the call written as Java, what the
 * method returned and, directly under it, what was expected, then the stamp. Before the first result it holds only
 * the heading and the method line, so it is shorter; with no single right value the Expected row is left off and its
 * height kept. Real text only, nothing focusable, kit materials (wood, paper, stamp) and no motion, so there is
 * nothing to reduce.
 */
import { useId, type ReactElement } from "react";
import type { BoardRows, BoardState, BoardValue, KitBoard } from "@/lib/ui/kit/board";
import { cx } from "@/lib/ui/cx";
import { DASH, KIT_COPY } from "./copy";
import styles from "./resultsBoard.module.css";

const s = styles;

export interface ResultsBoardProps {
  readonly board: KitBoard;
}

/** The stamp: the board's pass stamp, the kit's "Not yet"; none before a result or while a run is out. */
const STAMPS: Readonly<Record<BoardState, string | null>> = { ready: null, running: null, passed: KIT_COPY.boardPassed, "not-yet": KIT_COPY.notYet };

function valueText(value: BoardValue): string {
  switch (value.kind) {
    case "literal":
      return value.text;
    case "nothing":
      return KIT_COPY.boardNoValue;
    case "pending":
      return DASH;
    default: {
      const unreachable: never = value;
      return unreachable;
    }
  }
}

function Rows({ rows }: { readonly rows: BoardRows }): ReactElement {
  const returnedClass = cx(s.value, rows.returned.kind === "nothing" && s.word, rows.wrong && s.wrong);
  return (
    <dl className={cx(s.rows, rows.expected === null && s.short)}>
      <div className={s.row}>
        <dt className={s.label}>{KIT_COPY.boardReturned}</dt>
        <dd className={returnedClass} data-testid="board-returned">
          {valueText(rows.returned)}
        </dd>
      </div>
      {rows.expected !== null && (
        <div className={s.row}>
          <dt className={s.label}>{KIT_COPY.boardExpected}</dt>
          <dd className={s.value} data-testid="board-expected">
            {valueText(rows.expected)}
          </dd>
        </div>
      )}
    </dl>
  );
}

export function ResultsBoard({ board }: ResultsBoardProps): ReactElement {
  const titleId = useId();
  const stamp = STAMPS[board.state];
  return (
    <section className={s.board} aria-labelledby={titleId} data-kit-part="board" data-state={board.state}>
      <div className={s.face}>
        <h2 className={s.title} id={titleId}>
          {KIT_COPY.boardTitle}
        </h2>
        <div className={s.card}>
          <p className={s.call}>
            <code>{board.call}</code>
          </p>
          {board.rows !== null && <Rows rows={board.rows} />}
          {board.state !== "ready" && <p className={s.foot}>{stamp !== null && <span className={cx(s.stamp, s[board.state])}>{stamp}</span>}</p>}
        </div>
      </div>
    </section>
  );
}
