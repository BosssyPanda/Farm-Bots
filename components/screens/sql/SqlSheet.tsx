"use client";
/**
 * The Tables sheet (founder pick 2026-12-22, "Tables on their own sheet"): a paper sheet at the left under Menu and Map. Every
 * table of the task with its name, its row count and all its rows, as real tables with headers. After a run it marks what the
 * run did with each row: rows a query used glow and the others fade; added, changed and removed rows each have a colour.
 * It scrolls inside itself when the tables do not fit. It draws only what the engine answered.
 */
import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode, type RefObject } from "react";
import { cx } from "@/lib/ui/cx";
import type { SheetRow, SheetTable } from "@/lib/ui/sqlMarks";
import type { SqlDiagram } from "@/lib/ui/sqlTask";
import { SQL_COPY } from "./copy";
import { SqlDiagramView } from "./SqlDiagramView";
import styles from "./sql.module.css";

const s = styles;

export type SheetState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed"; readonly message: string; readonly retry: () => void }
  | { readonly kind: "ready"; readonly tables: readonly SheetTable[]; readonly marked: boolean; readonly legend: boolean };

/** Whether the query names the table (as a word, in any case). */
function named(text: string, table: string): boolean {
  return new RegExp(`\\b${table}\\b`, "i").test(text);
}

const MARK_WORDS: Record<NonNullable<SheetRow["mark"]>, string> = {
  used: SQL_COPY.rowUsed,
  added: SQL_COPY.rowAdded,
  changed: SQL_COPY.rowChanged,
  removed: SQL_COPY.rowRemoved,
};

function rowText(value: string | number | null): string {
  return value === null ? "NULL" : String(value);
}

/** Whether a scrolling box has more to show past its right edge (sideways) or its lower edge (down): the cue is drawn without words. */
function useMore(box: RefObject<HTMLElement | null>, axis: "x" | "y", watch: unknown): boolean {
  const [more, setMore] = useState(false);
  useLayoutEffect(() => {
    const node = box.current;
    if (node === null) return undefined;
    const read = (): void => {
      const left = axis === "x" ? node.scrollWidth - node.scrollLeft - node.clientWidth : node.scrollHeight - node.scrollTop - node.clientHeight;
      setMore(left > 2);
    };
    read();
    node.addEventListener("scroll", read, { passive: true });
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(read) : null;
    observer?.observe(node);
    for (const child of Array.from(node.children)) observer?.observe(child);
    return () => {
      node.removeEventListener("scroll", read);
      observer?.disconnect();
    };
  }, [box, axis, watch]);
  return more;
}

function Wrap({ children, watch }: { readonly children: ReactNode; readonly watch: unknown }): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const more = useMore(box, "x", watch);
  return (
    <div className={s["wrap-out"]} data-more={more ? "true" : undefined}>
      <div ref={box} className={s.wrap}>
        {children}
      </div>
    </div>
  );
}

function Group({ table, fade }: { readonly table: SheetTable; readonly fade: boolean }): ReactElement {
  const kept = table.rows.filter((row) => row.mark !== "removed").length;
  return (
    <section className={s.group} aria-label={table.name}>
      <p className={s.cap}>
        <span className={s.name}>{table.name}</span>
        <span className={s.count}>{table.dropped ? SQL_COPY.dropped : `${kept} ${kept === 1 ? "row" : "rows"}`}</span>
        {table.view && <span className={s.kind}>{SQL_COPY.view}</span>}
      </p>
      <Wrap watch={table.rows.length}>
        <table className={s.table} data-fade={fade ? "true" : undefined} data-dropped={table.dropped ? "true" : undefined}>
          <caption className="sr-only">{table.name}</caption>
          <thead>
            <tr>
              {table.columns.map((column) => (
                <th key={column.name} scope="col" data-num={column.numeric ? "true" : undefined}>
                  {column.name}
                  {column.key !== null && <span className={s.key} data-key={column.key} role="img" aria-label={column.key === "both" ? "primary and foreign key" : `${column.key} key`}>{column.key === "primary" ? "PK" : column.key === "foreign" ? "FK" : "PK FK"}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, index) => (
              <tr key={index} className={s.row} data-mark={row.mark ?? "none"}>
                {row.cells.map((cell, c) => (
                  <td key={c} data-num={table.columns[c]?.numeric ? "true" : undefined} data-changed={row.changed.includes(c) ? "true" : undefined}>
                    {c === 0 && row.mark !== null && <span className="sr-only">{MARK_WORDS[row.mark]}: </span>}
                    {rowText(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Wrap>
    </section>
  );
}

export interface SqlSheetProps {
  readonly state: SheetState;
  /** The task's diagram of its tables; null for none. */
  readonly diagram?: SqlDiagram | null;
  /** The text of the task's query: the tables it names stand first on the sheet. */
  readonly lead?: string;
  readonly root: RefObject<HTMLElement | null>;
  /** True while the results paper is up: the sheet leaves so the field stands in full view. */
  readonly away?: boolean;
}

/**
 * The sheet's top edge: under Menu and Map, and under the task sign when the sign hangs at the left (below 1280 px). Measured
 * after every render and when the window is resized, as the kit measures the sign.
 */
function useSheetTop(sheet: RefObject<HTMLElement | null>, root: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const measure = (): void => {
      const node = sheet.current;
      const host = root.current;
      if (node === null || host === null) return;
      const tags = host.querySelector<HTMLElement>('[data-kit-part="menuTags"]');
      const sign = host.querySelector<HTMLElement>('[data-kit-part="objective"]');
      const hostBox = host.getBoundingClientRect();
      let top = 0;
      if (tags !== null) top = Math.max(top, Math.ceil(tags.getBoundingClientRect().bottom - hostBox.top + 8));
      if (sign !== null) {
        const box = sign.getBoundingClientRect();
        if (box.left < 16 + node.offsetWidth) top = Math.max(top, Math.ceil(box.bottom - hostBox.top + 8));
      }
      const value = `${top}px`;
      if (node.style.getPropertyValue("--sheet-top") !== value) node.style.setProperty("--sheet-top", value);
    };
    measure();
    window.addEventListener("resize", measure);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    const host = root.current;
    host?.querySelectorAll<HTMLElement>('[data-kit-part="objective"], [data-kit-part="menuTags"]').forEach((part) => observer?.observe(part));
    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  });
}

export function SqlSheet({ state, root, diagram = null, lead = "", away = false }: SqlSheetProps): ReactElement {
  const sheet = useRef<HTMLElement | null>(null);
  const body = useRef<HTMLDivElement>(null);
  useSheetTop(sheet, root);
  const below = useMore(body, "y", state);
  return (
    <aside ref={sheet} className={s.sheet} aria-label={SQL_COPY.tables} data-kit-part="sqlSheet" data-state={state.kind} data-away={away ? "true" : undefined} inert={away || undefined}>
      <span className={s["sheet-clip"]} aria-hidden="true" />
      <h2 className={s["sheet-title"]}>{SQL_COPY.tables}</h2>
      <div ref={body} className={s["sheet-body"]} data-more={below ? "true" : undefined} tabIndex={0} role="region" aria-label={SQL_COPY.tables} data-kit="rules">
        {state.kind === "loading" && <p className={s["sheet-state"]} role="status">{SQL_COPY.loadingTables}</p>}
        {state.kind === "failed" && (
          <div className={s["sheet-state"]} role="alert">
            <p>{state.message}</p>
            <button type="button" className="mini" onClick={state.retry}>{SQL_COPY.tryAgain}</button>
          </div>
        )}
        {state.kind === "ready" && (
          <>
            {diagram !== null && <SqlDiagramView diagram={diagram} label={SQL_COPY.diagramLabel} />}
            {state.legend && <p className={cx(s["sheet-note"])}>{SQL_COPY.legend}</p>}
            {[...state.tables].sort((a, b) => Number(named(lead, b.name)) - Number(named(lead, a.name))).map((table) => (
              <Group key={table.name} table={table} fade={state.marked} />
            ))}
          </>
        )}
      </div>
    </aside>
  );
}
