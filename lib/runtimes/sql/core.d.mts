export interface SqlLimits { readonly timeoutMs: number; readonly maxPageCount: number; readonly displayRows: number; readonly maxQueryChars: number; readonly variantsPerGrade: number }
export const LIMITS: SqlLimits;
export type SqlMode = "read" | "write";
export type SqlValue = number | string | null | Uint8Array;
export interface SqlTable { readonly columns: ReadonlyArray<string>; readonly rows: ReadonlyArray<ReadonlyArray<SqlValue>> }
export interface SqlProblem { readonly code: string; readonly message: string }
export interface OrderKey { readonly col: number; readonly dir: "asc" | "desc" }
export type ColumnSpec =
  | { readonly name: string; readonly kind: "seq" }
  | { readonly name: string; readonly kind: "int"; readonly min: number; readonly max: number }
  | { readonly name: string; readonly kind: "pick" | "unique"; readonly pool: ReadonlyArray<string | number> }
  | { readonly name: string; readonly kind: "ref"; readonly table: string; readonly column: string }
  | { readonly name: string; readonly kind: "follow"; readonly column: string; readonly map: Readonly<Record<string, string | number>> };
export interface TableSpec { readonly name: string; readonly ddl: string; readonly count: number | readonly [number, number]; readonly columns: ReadonlyArray<ColumnSpec> }
export interface DatabaseSpec { readonly tables: ReadonlyArray<TableSpec> }
export function skeleton(sql: string): string;
export function splitStatements(sql: string): string[];
export function guardStatement(statement: string, mode: SqlMode): SqlProblem | null;
export function addStrict(statement: string): string;
export const SCHOOL_TYPES: Readonly<Record<string, "TEXT" | "REAL" | "INTEGER">>;
export function translateTypes(statement: string): { statement: string; notes: string[] };
export function prepareStatement(statement: string): { sql: string; notes: string[] };
export interface ParsedTable {
  readonly name: string;
  readonly columns: ReadonlyArray<{ name: string; notNull: boolean; primary: boolean; references: { table: string; column: string | null } | null }>;
  readonly primary: ReadonlyArray<string>;
  readonly foreign: ReadonlyArray<{ from: string; table: string; to: string | null }>;
}
export function parseTable(ddl: string): ParsedTable | null;
export function friendlyError(raw: unknown, statement?: string, db?: SqlDb | null): string;
export function makeRng(seed: number): () => number;
export function generateDatabase(spec: DatabaseSpec, seed: number): string[];
export function drawVariantSeeds(pool: ReadonlyArray<number>, runSeed: number, count?: number): number[];
export function compareResults(expected: SqlTable, actual: SqlTable, orderBy?: ReadonlyArray<OrderKey>): { ok: true } | { ok: false; code: string; message: string };
export interface SqlJs { Database: new () => SqlDb }
export interface SqlDb { run(sql: string): void; exec(sql: string): Array<{ columns: string[]; values: SqlValue[][] }>; close(): void }
export function openDatabase(SQL: SqlJs, setup: ReadonlyArray<string>): SqlDb;
export interface SqlRun extends SqlTable { readonly notes: string[]; readonly endsWithSelect: boolean; readonly changes: number | null }
export function runText(db: SqlDb, text: string, mode: SqlMode): SqlRun | { error: SqlProblem };
export interface StateColumn { name: string; type: string; notNull: boolean; primary: boolean }
export interface StateKey { from: string; table: string; to: string | null }
export interface DbState {
  tables: Array<{ name: string; sql: string; columns: StateColumn[]; foreignKeys: StateKey[]; rows: SqlValue[][] }>;
  views: Array<{ name: string; sql: string; columns: string[]; rows: SqlValue[][] }>;
}
export function snapshotState(db: SqlDb): DbState;
export function compareStates(expected: DbState, actual: DbState, initial?: DbState | null): string | null;
export interface ScreenState {
  tables: Array<{ name: string; columns: StateColumn[]; foreignKeys: StateKey[]; rows: SqlValue[][]; rowCount: number }>;
  views: Array<{ name: string; columns: string[]; rows: SqlValue[][]; rowCount: number }>;
}
export type SqlRequest =
  | { kind: "run"; mode?: SqlMode; setup: string[]; query: string }
  | { kind: "grade"; mode?: SqlMode; setup: string[]; variants: string[][]; reference: string; orderBy?: OrderKey[]; query: string };
/** By table: the rows (numbers from 0, in the table's own order) the result was made from; null when it cannot be told. Read mode only. */
export type SqlUsedRows = Readonly<Record<string, ReadonlyArray<number>>>;
export type SqlResponse =
  | { ok: false; error: SqlProblem }
  | { ok: true; columns: string[]; rows: SqlValue[][]; rowCount: number; notes?: string[]; state?: ScreenState; used?: SqlUsedRows | null }
  | { ok: true; passed: boolean; cases: { passed: number; total: number }; shown: { columns: string[]; rows: SqlValue[][]; rowCount: number } | null; failure: { case: string; code: string; message: string } | null; notes?: string[]; state?: ScreenState | null; used?: SqlUsedRows | null };
export function handleRequest(SQL: SqlJs, request: SqlRequest): SqlResponse;
