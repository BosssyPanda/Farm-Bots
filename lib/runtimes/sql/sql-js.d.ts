// sql.js ships no types; the part this repo uses is typed in core.d.mts (SqlJs).
declare module "sql.js" {
  const initSqlJs: (config?: { locateFile?: (file: string) => string }) => Promise<unknown>;
  export default initSqlJs;
}
