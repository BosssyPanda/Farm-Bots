"use client";
/**
 * The database screen's board: the Tables sheet (opened once with the task's database), the result slip, the line under the
 * query, and the wire to the island's floor (lib/stores/sqlStage.ts). It draws only what the engine answered: `present` takes a
 * finished reply, marks the rows, writes the picture for the floor and waits until the floor has shown it (or 4 s, or no wait
 * under reduced motion) so the verdict, XP and "Not yet" come after the rows.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { ScreenState, SqlMode, SqlResponse } from "@/lib/runtimes/sql/core.mjs";
import { SHOWN_LIMIT_MS, useSqlStage, type SqlStageView } from "@/lib/stores/sqlStage";
import { probeVisible } from "@/lib/ui/sqlEngine";
import { changedSheet, plainSheet, rowsCameOut, stageView, usedSheet, type SheetTable } from "@/lib/ui/sqlMarks";
import type { SqlDatabaseDef } from "@/lib/ui/sqlTask";
import { SQL_COPY } from "./copy";
import type { SheetState } from "./SqlSheet";
import type { SlipResult } from "./SqlSlip";

interface Marked {
  readonly tables: readonly SheetTable[];
  readonly marked: boolean;
  readonly legend: boolean;
  /** A read run known to have used no row: the floor fades everything, and so does the sheet. */
  readonly usedNone?: boolean;
}

export interface Board {
  readonly sheet: SheetState;
  readonly slip: SlipResult | null;
  /** The line under the query after a run that read: which rows were used and how many came out. */
  readonly line: string | null;
  /** The database is open: a run can start. */
  readonly ready: boolean;
  readonly present: (response: SqlResponse, win: SqlStageView["win"]) => Promise<void>;
}

function waitShown(run: number, reduced: boolean): Promise<void> {
  if (reduced || useSqlStage.getState().shown >= run) return Promise.resolve();
  return new Promise((resolve) => {
    let unsubscribe: (() => void) | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const done = (): void => {
      unsubscribe?.();
      if (timer !== null) clearTimeout(timer);
      resolve();
    };
    unsubscribe = useSqlStage.subscribe((state) => {
      if (state.shown >= run) done();
    });
    timer = setTimeout(done, SHOWN_LIMIT_MS);
  });
}

type Probe = { readonly kind: "loading" } | { readonly kind: "failed"; readonly message: string } | { readonly kind: "ready" };

export function useSqlBoard(database: SqlDatabaseDef, mode: SqlMode, reduced: boolean): Board {
  const [probe, setProbe] = useState<Probe>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [marked, setMarked] = useState<Marked | null>(null);
  const [slip, setSlip] = useState<SlipResult | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  const initial = useRef<ScreenState | null>(null);
  const run = useRef(0);

  useEffect(() => {
    let live = true;
    run.current = 0;
    initial.current = null;
    probeVisible(database)
      .then((answer) => {
        if (!live) return;
        if (answer.kind === "state") {
          initial.current = answer.state;
          const tables = plainSheet(answer.state);
          setMarked({ tables, marked: false, legend: false });
          useSqlStage.getState().show(stageView(0, tables, "none"));
          setProbe({ kind: "ready" });
        } else setProbe({ kind: "failed", message: answer.message });
      })
      .catch((error: unknown) => {
        if (live) setFailure(error instanceof Error ? error : new Error(String(error)));
      });
    return () => {
      live = false;
    };
  }, [database, attempt]);
  useEffect(() => () => useSqlStage.getState().clear(), []);

  const present = useCallback(
    async (response: SqlResponse, win: SqlStageView["win"]): Promise<void> => {
      const start = initial.current;
      if (start === null || !response.ok) return;
      const result = "passed" in response ? response.shown : { columns: response.columns, rows: response.rows, rowCount: response.rowCount };
      const state = response.state ?? null;
      // A run that never ran the query (an error before it) leaves the sheet as it was.
      if (result === null && state === null) {
        setSlip(null);
        setLine(null);
        return;
      }
      let next: Marked;
      if (mode === "write" && state !== null) {
        const changed = changedSheet(start, state);
        next = { ...changed, legend: changed.marked };
      } else {
        const used = usedSheet(start, response.used);
        // A known empty list (no row used) fades every row; an unknown one (null) marks nothing.
        next = { ...used, marked: used.marked || used.usedNone === true, legend: false };
      }
      setMarked(next);
      const shown = result !== null && result.columns.length > 0 ? result : null;
      setSlip(shown);
      setLine(mode === "read" && shown !== null ? (next.marked && next.usedNone !== true ? `${SQL_COPY.usedGlowing} ${rowsCameOut(shown.rowCount)}` : rowsCameOut(shown.rowCount)) : null);
      run.current += 1;
      const number = run.current;
      useSqlStage.getState().show(stageView(number, next.tables, win, next.usedNone === true));
      await waitShown(number, reduced);
    },
    [mode, reduced],
  );

  if (failure !== null) throw failure;
  const sheet: SheetState =
    probe.kind === "failed"
      ? { kind: "failed", message: probe.message, retry: () => { setProbe({ kind: "loading" }); setAttempt((n) => n + 1); } }
      : probe.kind === "loading" || marked === null
        ? { kind: "loading" }
        : { kind: "ready", tables: marked.tables, marked: marked.marked, legend: marked.legend };
  return { sheet, slip, line, ready: probe.kind === "ready", present };
}
