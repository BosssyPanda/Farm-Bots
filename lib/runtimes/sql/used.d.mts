import type { SqlUsedRows } from "./core.mjs";

/**
 * The rows of each table a read query (one SELECT, a UNION, or WITH ... SELECT) was really made from, numbered from 0 in the table's own
 * order (rowid order, as `SELECT * FROM table`). null when it cannot be told for sure (window functions, INTERSECT, EXCEPT, correlated
 * subqueries, DISTINCT or LIMIT where the cut would be a guess, anything the helper query cannot reproduce); never a guess. Runs only SELECTs.
 */
export function usedRows(db: { exec(sql: string): Array<{ columns: string[]; values: unknown[][] }> }, query: string): SqlUsedRows | null;
