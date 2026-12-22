/// <reference lib="webworker" />
// The browser end of the SQL runtime: runs in a Web Worker that runner.ts kills at 2 s. sql.js and its wasm load
// only here, so no SQL code reaches a page until the player opens a first SQL challenge (AGENTS.md §6.3).
import initSqlJs from "sql.js";
import { handleRequest } from "./core.mjs";
import type { SqlJs } from "./core.mjs";
import { makeServer } from "./server.mjs";
import type { ServerIn } from "./server.mjs";

const scope = self as unknown as DedicatedWorkerGlobalScope;
const onMessage = makeServer({
  startSql: async (wasmUrl) => (await initSqlJs({ locateFile: () => wasmUrl })) as unknown as SqlJs,
  handleRequest,
  post: (message) => scope.postMessage(message),
});
scope.onmessage = (event: MessageEvent<ServerIn>) => {
  void onMessage(event.data);
};
