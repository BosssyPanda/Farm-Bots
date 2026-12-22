import type { SqlJs, SqlRequest, SqlResponse } from "./core.mjs";
export type ServerOut =
  | { type: "ready" }
  | { type: "response"; id: number; response: SqlResponse }
  | { type: "failure"; id: number | null; message: string };
export type ServerIn = { type: "init"; wasmUrl: string } | { type: "request"; id: number; request: SqlRequest };
export function makeServer(options: {
  startSql: (wasmUrl: string) => Promise<SqlJs>;
  handleRequest: (SQL: SqlJs, request: SqlRequest) => SqlResponse;
  post: (message: ServerOut) => void;
}): (message: ServerIn) => Promise<void>;
