// A node worker_thread that speaks the SQL worker's protocol (lib/runtimes/sql/server.mjs), so the runner's real
// terminate() runs in tests. The browser worker (worker.ts) uses the same server and the same core.
import { createRequire } from "node:module";
import { parentPort } from "node:worker_threads";
import { handleRequest } from "../../../lib/runtimes/sql/core.mjs";
import { makeServer } from "../../../lib/runtimes/sql/server.mjs";

const require = createRequire(import.meta.url);
const onMessage = makeServer({
  startSql: async () => await require("sql.js")(),
  handleRequest,
  post: (message) => parentPort.postMessage(message),
});
parentPort.on("message", onMessage);
