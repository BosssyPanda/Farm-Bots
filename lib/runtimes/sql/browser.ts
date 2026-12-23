/*
 * The browser's one SQL runner (AGENTS.md 5.7): a warm Web Worker made on the first request, with sql.js and its wasm
 * file served by our own site (public/sql, copied at build by scripts/ui/copy-sql-wasm.mjs), never from another site.
 * Nothing here runs until a database step or challenge asks: the screens import this module only then, so no SQL code
 * reaches a page that has none.
 */
import { createSqlRunner, type SqlRunner } from "./runner";

/** Where our own site serves sql-wasm.wasm. */
export const WASM_URL = "/sql/sql-wasm.wasm";

let runner: SqlRunner | null = null;

/** The one runner of this page. */
export function sqlRunner(): SqlRunner {
  runner ??= createSqlRunner({
    createWorker: () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }) as unknown as ReturnType<Parameters<typeof createSqlRunner>[0]["createWorker"]>,
    // absolute: a worker made from a blob (the dev server's) has no base to read a path like /sql/... against
    wasmUrl: new URL(WASM_URL, window.location.origin).href,
    // The player never waits longer than this on "Bossy is getting the tables": then the failed start and Try again.
    startMs: 8_000,
  });
  return runner;
}
