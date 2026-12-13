"use client";
/**
 * The results board (founder answers 2026-12-13, line 128 "Results board now"; DRAFT look, on trial behind
 * ?board=): one visible test of a method challenge, from the run reply's visible call. It shows the call written
 * as Java, what the method returned and, directly under it, what was expected, so the two values read one above
 * the other; then a stamp once there is a result. With no single right value (expected null) there is no
 * Expected line, and its height stays free, so the board keeps one size. Two looks: "stage", a plank board
 * standing on the island's stage, and "sheet", a paper sheet clipped under the goal ticket. Kit materials only
 * (wood, paper, stamp) and no motion, so there is nothing to reduce.
 */
import { useId, type ReactElement } from "react";
import type { BoardState, BoardVariant, KitBoard } from "@/lib/ui/kit/board";
import { cx } from "@/lib/ui/cx";
import { KIT_COPY } from "./copy";
import styles from "./resultsBoard.module.css";

const s = styles;

export interface ResultsBoardProps {
  readonly variant: BoardVariant;
  readonly board: KitBoard;
}

const STAMPS: Readonly<Record<BoardState, string | null>> = { ready: null, passed: KIT_COPY.boardPassed, "not-yet": KIT_COPY.boardNotYet };

/** The Returned line's value: the literal; nothing before a run; a word when the method returned nothing. */
function returnedText(board: KitBoard): string {
  if (board.returned !== null) return board.returned;
  return board.state === "ready" ? "" : KIT_COPY.boardNoValue;
}

function Values({ board }: { readonly board: KitBoard }): ReactElement {
  const wrong = board.state === "not-yet" && board.returned !== null;
  return (
    <>
      <dl className={s.rows}>
        <div className={s.row}>
          <dt className={s.label}>{KIT_COPY.boardReturned}</dt>
          <dd className={cx(s.value, wrong && s.wrong)} data-testid="board-returned">{returnedText(board)}</dd>
        </div>
        {board.expected !== null && (
          <div className={s.row}>
            <dt className={s.label}>{KIT_COPY.boardExpected}</dt>
            <dd className={s.value} data-testid="board-expected">{board.expected}</dd>
          </div>
        )}
      </dl>
      {board.expected === null && <div className={s.reserve} aria-hidden="true" />}
    </>
  );
}

export function ResultsBoard({ variant, board }: ResultsBoardProps): ReactElement {
  const titleId = useId();
  const stamp = STAMPS[board.state];
  return (
    <section className={cx(s.board, s[variant])} aria-labelledby={titleId} data-kit-part="board" data-board={variant} data-state={board.state}>
      <h2 className={s.title} id={titleId}>{KIT_COPY.boardTitle}</h2>
      <div className={s.card}>
        <p className={s.call}>
          <code>{board.call}</code>
        </p>
        <Values board={board} />
        <p className={s.foot}>{stamp !== null && <span className={cx(s.stamp, s[board.state])}>{stamp}</span>}</p>
      </div>
    </section>
  );
}
