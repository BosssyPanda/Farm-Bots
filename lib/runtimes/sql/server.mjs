// The worker side of the SQL runtime, shared by the browser worker (worker.ts) and the node worker the tests use.
// `startSql(wasmUrl)` is supplied by each host: it loads sql.js and returns it. No imports: core.mjs is passed in.
//
// Protocol (runner.ts is the other end):
//   in  { type: "init", wasmUrl }          out { type: "ready" } | { type: "failure", id: null, message }
//   in  { type: "request", id, request }   out { type: "response", id, response } | { type: "failure", id, message }

export function makeServer({ startSql, handleRequest, post }) {
  let SQL = null;
  return async function onMessage(message) {
    try {
      if (message.type === "init") {
        SQL = await startSql(message.wasmUrl);
        post({ type: "ready" });
      } else if (message.type === "request") {
        if (SQL === null) throw new Error("the SQL engine is not started");
        post({ type: "response", id: message.id, response: handleRequest(SQL, message.request) });
      }
    } catch (error) {
      post({ type: "failure", id: message.type === "request" ? message.id : null, message: String(error?.message ?? error) });
    }
  };
}
