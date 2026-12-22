/**
 * What the Tables sheet and the island's floor show for a database task (design: "Tables on their own sheet"): every table
 * with its name, its row count and its rows, and what the last run did with each row. Pure: the engine's own answers in, plain
 * data out, so what is drawn can never say more than the run did.
 * - A read run marks the rows its result was made from ("used"), when the engine says which they were; the others fade.
 * - A run that changes data marks the rows it added, changed and removed (compared with the database the task started from,
 *   row by row through the primary key, else through the whole row); a table or view that did not exist shows all its rows as added.
 */
import type { ScreenState, SqlUsedRows, SqlValue } from "@/lib/runtimes/sql/core.mjs";
import type { SqlCell, SqlRowMark, SqlStageTable, SqlStageView } from "@/lib/stores/sqlStage";

export type SheetKey = "primary" | "foreign" | "both" | null;

export interface SheetColumn {
  readonly name: string;
  readonly key: SheetKey;
  readonly numeric: boolean;
}

export interface SheetRow {
  readonly cells: readonly SqlCell[];
  readonly mark: SqlRowMark | null;
  /** The columns a changed row changed (0-based); empty otherwise. */
  readonly changed: readonly number[];
}

export interface SheetTable {
  readonly name: string;
  readonly view: boolean;
  readonly columns: readonly SheetColumn[];
  readonly rows: readonly SheetRow[];
  /** A table the run took away: it stays on the sheet, with every row removed, for that one picture. */
  readonly dropped: boolean;
}

type Marked = Pick<SheetRow, "mark" | "changed">;
const UNMARKED: Marked = { mark: null, changed: [] };

function cellOf(value: SqlValue): SqlCell {
  if (value instanceof Uint8Array) return `${value.length} bytes`;
  return value;
}

function keyOf(name: string, primary: boolean, foreign: ReadonlySet<string>): SheetKey {
  const isForeign = foreign.has(name);
  if (primary && isForeign) return "both";
  if (primary) return "primary";
  return isForeign ? "foreign" : null;
}

function numericOf(type: string): boolean {
  return /^(INTEGER|INT|REAL|NUMERIC)/i.test(type);
}

interface Source {
  readonly name: string;
  readonly view: boolean;
  readonly columns: readonly SheetColumn[];
  readonly rows: readonly (readonly SqlCell[])[];
  /** The columns that make a row's identity: the primary key's, else none (the whole row identifies it). */
  readonly identity: readonly number[];
}

function sources(state: ScreenState): readonly Source[] {
  const tables = state.tables.map((table): Source => {
    const foreign = new Set(table.foreignKeys.map((key) => key.from));
    const columns = table.columns.map((column): SheetColumn => ({ name: column.name, key: keyOf(column.name, column.primary, foreign), numeric: numericOf(column.type) }));
    const identity = table.columns.flatMap((column, index) => (column.primary ? [index] : []));
    return { name: table.name, view: false, columns, rows: table.rows.map((row) => row.map(cellOf)), identity };
  });
  const views = state.views.map((view): Source => {
    const columns = view.columns.map((name, index): SheetColumn => ({ name, key: null, numeric: view.rows.length > 0 && view.rows.every((row) => typeof row[index] === "number") }));
    return { name: view.name, view: true, columns, rows: view.rows.map((row) => row.map(cellOf)), identity: [] };
  });
  return [...tables, ...views];
}

const sameCell = (a: SqlCell, b: SqlCell): boolean => a === b;
const rowText = (row: readonly SqlCell[]): string => JSON.stringify(row);

/** The sheet's tables with no mark on any row: the database as it is. */
export function plainSheet(state: ScreenState): readonly SheetTable[] {
  return sources(state).map((source) => ({ name: source.name, view: source.view, columns: source.columns, rows: source.rows.map((cells) => ({ cells, ...UNMARKED })), dropped: false }));
}

/** The read run's marks: the rows the result was made from, by table; null or a missing table marks nothing. */
export function usedSheet(state: ScreenState, used: SqlUsedRows | null | undefined): { readonly tables: readonly SheetTable[]; readonly marked: boolean; readonly usedNone?: boolean } {
  if (used === null || used === undefined) return { tables: plainSheet(state), marked: false };
  let marked = false;
  const tables = sources(state).map((source): SheetTable => {
    const rowsUsed = used[source.name];
    if (rowsUsed === undefined) return { name: source.name, view: source.view, columns: source.columns, rows: source.rows.map((cells) => ({ cells, ...UNMARKED })), dropped: false };
    const set = new Set(rowsUsed);
    if (set.size > 0) marked = true;
    return { name: source.name, view: source.view, columns: source.columns, rows: source.rows.map((cells, index) => ({ cells, mark: set.has(index) ? ("used" as const) : null, changed: [] })), dropped: false };
  });
  return { tables, marked, usedNone: !marked };
}

/** Matches the rows of one table before and after: for each initial row the index of its row after, or -1 (removed). */
function matchRows(before: Source, after: Source): readonly number[] {
  const taken = new Set<number>();
  const matches: number[] = [];
  const afterIndexByKey = new Map<string, number>();
  if (before.identity.length > 0 && before.identity.every((index) => index < after.columns.length && after.columns[index]?.name === before.columns[index]?.name)) {
    after.rows.forEach((row, index) => afterIndexByKey.set(rowText(before.identity.map((column) => row[column] ?? null)), index));
    for (const row of before.rows) {
      const found = afterIndexByKey.get(rowText(before.identity.map((column) => row[column] ?? null))) ?? -1;
      matches.push(found);
      if (found >= 0) taken.add(found);
    }
    return matches;
  }
  // No key: the whole row identifies it, and a row that changed counts as removed and added.
  for (const row of before.rows) {
    const text = rowText(row);
    const found = after.rows.findIndex((candidate, index) => !taken.has(index) && rowText(candidate) === text);
    matches.push(found);
    if (found >= 0) taken.add(found);
  }
  return matches;
}

function changedColumns(before: Source, beforeRow: readonly SqlCell[], after: Source, afterRow: readonly SqlCell[]): readonly number[] {
  const changed: number[] = [];
  after.columns.forEach((column, index) => {
    const was = before.columns.findIndex((candidate) => candidate.name === column.name);
    if (was < 0 || !sameCell(beforeRow[was] ?? null, afterRow[index] ?? null)) changed.push(index);
  });
  return changed;
}

/** The sheet after a run that changed data, against the database the task started from. */
export function changedSheet(initial: ScreenState, after: ScreenState): { readonly tables: readonly SheetTable[]; readonly marked: boolean } {
  const before = sources(initial);
  const now = sources(after);
  let marked = false;
  const tables: SheetTable[] = [];
  for (const source of now) {
    const was = before.find((candidate) => candidate.name === source.name && candidate.view === source.view);
    if (was === undefined) {
      marked = marked || source.rows.length > 0;
      tables.push({ name: source.name, view: source.view, columns: source.columns, rows: source.rows.map((cells) => ({ cells, mark: "added" as const, changed: [] })), dropped: false });
      continue;
    }
    const matches = matchRows(was, source);
    const matchedAfter = new Set(matches.filter((index) => index >= 0));
    const rows: SheetRow[] = [];
    was.rows.forEach((beforeRow, index) => {
      const found = matches[index] ?? -1;
      if (found < 0) {
        rows.push({ cells: beforeRow, mark: "removed", changed: [] });
        marked = true;
        return;
      }
      const afterRow = source.rows[found] ?? [];
      const changed = changedColumns(was, beforeRow, source, afterRow);
      if (changed.length > 0) marked = true;
      rows.push({ cells: afterRow, mark: changed.length > 0 ? "changed" : null, changed });
    });
    source.rows.forEach((cells, index) => {
      if (matchedAfter.has(index)) return;
      rows.push({ cells, mark: "added", changed: [] });
      marked = true;
    });
    tables.push({ name: source.name, view: source.view, columns: source.columns, rows, dropped: false });
  }
  for (const gone of before) {
    if (now.some((candidate) => candidate.name === gone.name && candidate.view === gone.view)) continue;
    marked = true;
    tables.push({ name: gone.name, view: gone.view, columns: gone.columns, rows: gone.rows.map((cells) => ({ cells, mark: "removed" as const, changed: [] })), dropped: true });
  }
  return { tables, marked };
}

/** The most rows a table has in the island's stage picture (docs/content/sql.md): unmarked rows go first when there are more. */
export const STAGE_ROWS = 8;

function stageTable(table: SheetTable): SqlStageTable {
  let rows = table.rows;
  if (rows.length > STAGE_ROWS) {
    const excess = rows.length - STAGE_ROWS;
    let dropped = 0;
    rows = rows.filter((row) => {
      if (dropped < excess && row.mark === null) {
        dropped += 1;
        return false;
      }
      return true;
    });
    rows = rows.slice(0, STAGE_ROWS);
  }
  return {
    name: table.name,
    columns: table.columns.map((column) => ({ name: column.name, kind: column.numeric ? ("number" as const) : ("text" as const), key: column.key })),
    rows: rows.map((row) => row.cells),
    marks: rows.map((row) => row.mark),
  };
}

/** The picture for the island's floor: these tables, these marks. */
export function stageView(run: number, tables: readonly SheetTable[], win: SqlStageView["win"], usedNone = false): SqlStageView {
  return usedNone ? { run, tables: tables.map(stageTable), win, usedNone: true } : { run, tables: tables.map(stageTable), win };
}

/** The line under the query after a run that read: which rows were used and how many came out. */
export function rowsCameOut(count: number): string {
  return `${count} ${count === 1 ? "row" : "rows"} came out.`;
}
