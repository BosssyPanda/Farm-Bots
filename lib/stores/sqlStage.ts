/**
 * What the database screen shows the island while a SQL task is open (Archive Tower, AGENTS.md §5.7). The screen writes it, the island's stage
 * draws it on the floor: these tables, these marks, nothing else, so the floor can never say more than the run did. One picture per run: `run` is
 * 0 when a task opens and goes up by 1 with every finished run. When the stage has shown a picture to its end it calls `markShown(run)`. The
 * screen tells the ending (verdict, XP, "Not yet") only then, or after SHOWN_LIMIT_MS, so a page whose 3D world never came still finishes.
 */
import { create } from "zustand";

/** What the last run did with a row: read it for its result, added it, changed it or took it away. */
export type SqlRowMark = "used" | "added" | "changed" | "removed";
export type SqlCell = string | number | null;

export interface SqlStageColumn {
  readonly name: string;
  readonly kind: "number" | "text";
  readonly key: "primary" | "foreign" | "both" | null;
}

export interface SqlStageTable {
  readonly name: string;
  readonly columns: ReadonlyArray<SqlStageColumn>;
  /** At most 8 rows (docs/content/sql.md), in the table's own order. A removed row stays in the list, with its mark, for that one picture. */
  readonly rows: ReadonlyArray<ReadonlyArray<SqlCell>>;
  /** One entry per row; null: the run did not touch it, or it cannot be told. */
  readonly marks: ReadonlyArray<SqlRowMark | null>;
}

export interface SqlStageView {
  readonly run: number;
  readonly tables: ReadonlyArray<SqlStageTable>;
  /** What follows once the rows have been shown: nothing, the small win of a lesson step, or the island's win scene. */
  readonly win: "none" | "step" | "challenge";
  /** A read run that is known to have used no row at all (an empty list, not an unknown one): every row fades. */
  readonly usedNone?: boolean;
}

/** The longest the screen waits for the stage. */
export const SHOWN_LIMIT_MS = 4000;

export interface SqlStageState {
  /** Null while no SQL task is open. */
  readonly view: SqlStageView | null;
  /** The last run whose picture the stage has finished showing; -1: none yet. */
  readonly shown: number;
  readonly show: (view: SqlStageView) => void;
  readonly markShown: (run: number) => void;
  readonly clear: () => void;
}

export const useSqlStage = create<SqlStageState>()((set, get) => ({
  view: null,
  shown: -1,
  show: (view) => set(view.run === 0 ? { view, shown: -1 } : { view }),
  markShown: (run) => {
    if (get().view?.run === run) set({ shown: run });
  },
  clear: () => set({ view: null, shown: -1 }),
}));
