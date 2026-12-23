/**
 * Every word the database screen shows that the kit does not already own. Words marked PICKED are in the founder's picked
 * picture ("SQL query screen", way 2); every other word is APPROVED (22 Dec 2026).
 */
import type { NoteRule } from "@/lib/client/codeInNote";

/** The lines a query is made of, each from its first word to its last. "-- order by biggest first" is a player's plan, not a line of a query. */
const NAMES = "[\\w.()*\"]+(?:\\s+(?:as\\s+\\w+|asc|desc))?(?:\\s*,\\s*[\\w.()*\"]+(?:\\s+(?:as\\s+\\w+|asc|desc))?)*";
const QUERY_LINES = [
  `select\\s+(?:distinct\\s+)?${NAMES}(?:\\s+from\\b.*)?`,
  "from\\s+\\w+(?:\\s+(?:join|where|group|order|as)\\b.*)?",
  "(?:where|having|on)\\s.*(?:[=<>]|\\b(?:like|in|is|between)\\b).*",
  `(?:group|order)\\s+by\\s+${NAMES}`,
  "(?:left\\s+|inner\\s+)?join\\s+\\w+(?:\\s+on\\b.*)?",
  "set\\s+\\w+\\s*=.*",
  "values\\s*\\(.*",
  "(?:insert\\s+into|delete\\s+from|create\\s+(?:table|view)|alter\\s+table|drop\\s+(?:table|column|view))\\s+\\w+.*",
  "update\\s+\\w+(?:\\s+set\\b.*)?",
  "begin|commit|rollback",
].join("|");
const IS_QUERY = new RegExp(`^(?:${QUERY_LINES})\\s*;?$`, "i");

/** A query typed behind the -- of a note never runs (lib/client/codeInNote.ts). The words are PENDING THE FOUNDER'S YES. */
export const SQL_NOTE: NoteRule = {
  sign: "--",
  says: "Line {n} starts with --, so SQL skips it. Put your query on a new line.",
  isCode: (text) => IS_QUERY.test(text.trim()),
};

export const SQL_COPY = {
  /** PICKED: the sheet's title. */
  tables: "Tables",
  /** PICKED: the slip's title. */
  result: "Result",
  /** PICKED: the query's file name on the clipboard. */
  fileName: "Query.sql",
  /** Word fix 22 (db-watch, awaiting the owner): the line before Run on a database Watch step. */
  watchHow: "Press Run to watch the query work, 1 line at a time.",
  /** APPROVED (22 Dec 2026): the editor's accessible name. */
  editorLabel: "SQL query",
  /** APPROVED (22 Dec 2026): the code view's accessible name. */
  codeLabel: "SQL query",
  /** APPROVED (22 Dec 2026): a challenge needs a word the query lacks. */
  needsWord: (word: string): string => `This task needs ${word}.`,
  /** APPROVED (22 Dec 2026): a screen reader's name for the diagram of the tables. */
  diagramLabel: "Diagram of the tables",
  /** APPROVED (22 Dec 2026): the sheet, while the database engine loads. */
  loadingTables: "Bossy is getting the tables.",
  /** APPROVED (22 Dec 2026): the button that sends the same request once more. */
  tryAgain: "Try again",
  /** APPROVED (22 Dec 2026): the line that says a view is not a table. */
  view: "view",
  /** APPROVED (22 Dec 2026): the slip when a query gave no row. */
  noRows: "No row came out.",
  /** APPROVED (22 Dec 2026): the line under the slip when a result has more rows than the slip shows. */
  moreRows: (shown: number, all: number): string => `The slip shows the first ${shown} of ${all} rows.`,
  /** APPROVED (22 Dec 2026): the legend under the sheet's title after a run that changed data. */
  legend: "Green rows were added. Yellow rows changed. Crossed out rows were removed.",
  /** APPROVED (22 Dec 2026): the sheet's table that the run took away. */
  dropped: "removed",
  /** APPROVED (22 Dec 2026): names of a marked row, for a screen reader. */
  rowUsed: "used by the query",
  rowAdded: "added",
  rowChanged: "changed",
  rowRemoved: "removed",
  /** APPROVED (22 Dec 2026): what to do on a Write step (the Java line speaks of yellow lines, which this screen has none). */
  writeHow: "Write your query under the notes, then press Run.",
  /** APPROVED (22 Dec 2026): the line while the database engine is not ready. */
  waitEngine: "Bossy is getting the tables. You can already read the task.",
  /** APPROVED (22 Dec 2026): the line under a query that changed data (no row can be "used"). */
  changedLine: (rows: number): string => `${rows} ${rows === 1 ? "row" : "rows"} changed.`,
  /** PICKED (in part): "Used the glowing rows. 3 rows came out." */
  usedGlowing: "Used the glowing rows.",
  /** APPROVED (22 Dec 2026): the line when a statement ran and gave nothing to read. */
  ran: "The statements ran.",
  /** APPROVED (22 Dec 2026): the line while the query runs. */
  runningLine: "Bossy is running the query.",
  /** APPROVED (22 Dec 2026): Run on the same query again. */
  sameQuery: "This query is the same as the last one that did not pass. Change something first.",
  /** APPROVED (22 Dec 2026): how a query that gave an error is named in the log. */
  mistake: "A mistake in the query:",
} as const;
