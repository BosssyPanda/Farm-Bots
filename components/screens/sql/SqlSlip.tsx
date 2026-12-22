"use client";
/** The result slip's table: exactly the rows the engine answered for the player's query (components/screens/kit/PrintoutStrip.tsx holds the paper). */
import type { ReactElement } from "react";
import type { SqlValue } from "@/lib/runtimes/sql/core.mjs";
import { SQL_COPY } from "./copy";
import styles from "./sql.module.css";

const s = styles;

export interface SlipResult {
  readonly columns: readonly string[];
  readonly rows: readonly (readonly SqlValue[])[];
  readonly rowCount: number;
}

function show(value: SqlValue): string {
  if (value === null) return "NULL";
  if (value instanceof Uint8Array) return `${value.length} bytes`;
  return String(value);
}

export function slipCount(result: SlipResult): string {
  return `${result.rowCount} ${result.rowCount === 1 ? "row" : "rows"}`;
}

export function SqlSlipBody({ result }: { readonly result: SlipResult }): ReactElement {
  if (result.columns.length === 0) return <p className={s["slip-empty"]}>{SQL_COPY.ran}</p>;
  const numeric = result.columns.map((_, c) => result.rows.length > 0 && result.rows.every((row) => typeof row[c] === "number"));
  return (
    <>
      <table className={s.slip}>
        <thead>
          <tr>
            {result.columns.map((name, c) => (
              <th key={c} scope="col" data-num={numeric[c] ? "true" : undefined}>{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.rows.map((row, r) => (
            <tr key={r}>
              {row.map((value, c) => (
                <td key={c} data-num={numeric[c] ? "true" : undefined}>{show(value)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {result.rows.length === 0 && <p className={s["slip-empty"]}>{SQL_COPY.noRows}</p>}
      {result.rowCount > result.rows.length && <p className={s["slip-more"]}>{SQL_COPY.moreRows(result.rows.length, result.rowCount)}</p>}
    </>
  );
}
