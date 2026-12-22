/**
 * Every word the database screen shows that the kit does not already own. Words marked PICKED are in the founder's picked
 * picture ("SQL query screen", way 2); every other word is DRAFT until the founder's copy deck: the report names them.
 */

export const SQL_COPY = {
  /** PICKED: the sheet's title. */
  tables: "Tables",
  /** PICKED: the slip's title. */
  result: "Result",
  /** PICKED: the query's file name on the clipboard. */
  fileName: "Query.sql",
  /** DRAFT: the editor's accessible name. */
  editorLabel: "SQL query",
  /** DRAFT: the code view's accessible name. */
  codeLabel: "SQL query",
  /** DRAFT: a screen reader's name for the diagram of the tables. */
  diagramLabel: "Diagram of the tables",
  /** DRAFT: the sheet, while the database engine loads. */
  loadingTables: "Bossy is getting the tables.",
  /** DRAFT: the button that sends the same request once more. */
  tryAgain: "Try again",
  /** DRAFT: the line that says a view is not a table. */
  view: "view",
  /** DRAFT: the slip when a query gave no row. */
  noRows: "No row came out.",
  /** DRAFT: the line under the slip when a result has more rows than the slip shows. */
  moreRows: (shown: number, all: number): string => `The slip shows the first ${shown} of ${all} rows.`,
  /** DRAFT: the legend under the sheet's title after a run that changed data. */
  legend: "Green rows were added. Yellow rows changed. Crossed out rows were removed.",
  /** DRAFT: the sheet's table that the run took away. */
  dropped: "removed",
  /** DRAFT: names of a marked row, for a screen reader. */
  rowUsed: "used by the query",
  rowAdded: "added",
  rowChanged: "changed",
  rowRemoved: "removed",
  /** DRAFT: what to do on a Write step (the Java line speaks of yellow lines, which this screen has none). */
  writeHow: "Write your query under the notes, then press Run.",
  /** DRAFT: the line while the database engine is not ready. */
  waitEngine: "Bossy is getting the tables. You can already read the task.",
  /** DRAFT: the line under a query that changed data (no row can be "used"). */
  changedLine: (rows: number): string => `${rows} ${rows === 1 ? "row" : "rows"} changed.`,
  /** PICKED (in part): "Used the glowing rows. 3 rows came out." */
  usedGlowing: "Used the glowing rows.",
  /** DRAFT: the line when a statement ran and gave nothing to read. */
  ran: "The statements ran.",
  /** DRAFT: the line while the query runs. */
  runningLine: "Bossy is running the query.",
  /** DRAFT: Run on the same query again. */
  sameQuery: "This query is the same as the last one that did not pass. Change something first.",
  /** DRAFT: how a query that gave an error is named in the log. */
  mistake: "A mistake in the query:",
} as const;
