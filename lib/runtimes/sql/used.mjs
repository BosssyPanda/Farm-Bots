// Which rows of each table a read query really used (AGENTS.md §5.7; the Archive Tower floor lifts and lights them).
//
//   usedRows(db, query) -> { [table]: number[] } | null
//
// The numbers count from 0 in the table's own order (the order of `SELECT * FROM table`, that is by rowid). A row is "used" when the result was
// made from it: it passed the FROM, JOIN and WHERE of the query (and, for GROUP BY and aggregates, belongs to a group that survived HAVING and
// the ORDER BY and LIMIT). null: it cannot be told for sure, and a guess is never returned.
//
// How: the query is rewritten to a HELPER query that returns the same rows plus one "lineage" column per table it reads (that table's rowid, or
// for GROUP BY and aggregates the list of the rowids of the group, built with group_concat). A view or a subquery in FROM is inlined as a
// derived table that carries the lineage of what it reads, so lineage flows through views and views of views. Uncorrelated subqueries
// (IN, EXISTS, scalar) are run as queries of their own and their rows added. Then the helper is checked against the real query: if the helper's
// rows are not the query's rows, or a LIMIT cuts through a tie, the answer is null.
//
// Supported: SELECT [DISTINCT] with any joins (INNER, LEFT, CROSS, NATURAL, USING), WHERE, GROUP BY, HAVING, aggregates, ORDER BY, LIMIT/OFFSET
// (no tie at the cut), UNION and UNION ALL, WITH (not RECURSIVE), views, subqueries in FROM and in expressions, table-valued functions and
// sqlite_master (these read no table rows). null for: window functions, INTERSECT, EXCEPT, correlated subqueries, DISTINCT with LIMIT,
// LIMIT without ORDER BY, DISTINCT or LIMIT inside a view that is read, and anything the helper cannot reproduce.

import { skeleton, splitStatements } from "./core.mjs";

class Unknown extends Error {}
const unknown = (why) => { throw new Unknown(why); };

/** The text with its comments replaced by a space (strings and quoted names stay), so a clause can be cut and a column appended safely. */
function stripComments(sql) {
  let out = "";
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    const next = sql[i + 1];
    if (c === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") i++;
      out += " ";
    } else if (c === "/" && next === "*") {
      const end = sql.indexOf("*/", i + 2);
      i = end === -1 ? sql.length : end + 2;
      out += " ";
    } else if (c === "'" || c === '"' || c === "`" || c === "[") {
      const close = c === "[" ? "]" : c;
      out += c; i++;
      while (i < sql.length) {
        if (sql[i] === close) {
          if (close !== "]" && sql[i + 1] === close) { out += close + close; i += 2; continue; }
          break;
        }
        out += sql[i]; i++;
      }
      if (i < sql.length) { out += close; i++; }
    } else { out += c; i++; }
  }
  return out;
}

const AGGREGATES = ["count", "sum", "avg", "min", "max", "total", "group_concat"];
const quote = (name) => `"${String(name).replaceAll('"', '""')}"`;
const literal = (text) => `'${String(text).replaceAll("'", "''")}'`;

/** Depth of parentheses before each character of a skeleton. */
function depths(flat) {
  const out = new Array(flat.length);
  let d = 0;
  for (let i = 0; i < flat.length; i++) {
    if (flat[i] === ")") d--;
    out[i] = d;
    if (flat[i] === "(") d++;
  }
  return out;
}

/** Index of the ")" that closes the "(" at `open`, in a skeleton. */
function closeOf(flat, open) {
  let d = 0;
  for (let i = open; i < flat.length; i++) {
    if (flat[i] === "(") d++;
    else if (flat[i] === ")" && --d === 0) return i;
  }
  return unknown("an open parenthesis");
}

/** Matches of `pattern` (global) in a skeleton, outside every parenthesis. */
function topMatches(flat, pattern, depth = depths(flat)) {
  const out = [];
  for (const m of flat.matchAll(pattern)) if (depth[m.index] === 0) out.push(m);
  return out;
}

/** The skeleton with every parenthesised subselect blanked, so words inside it do not count. */
function withoutSubselects(flat) {
  const chars = [...flat];
  for (const m of flat.matchAll(/\(\s*(?:SELECT|WITH)\b/gi)) {
    if (chars[m.index] !== "(") continue;
    const end = closeOf(flat, m.index);
    for (let i = m.index + 1; i < end; i++) chars[i] = " ";
  }
  return chars.join("");
}

/** The outermost parenthesised subselects of an expression: their inner text. */
function subselectsOf(text) {
  const flat = skeleton(text);
  const out = [];
  let from = 0;
  const re = /\(\s*(?:SELECT|WITH)\b/gi;
  for (;;) {
    re.lastIndex = from;
    const m = re.exec(flat);
    if (m === null) break;
    const end = closeOf(flat, m.index);
    out.push(text.slice(m.index + 1, end));
    from = end + 1;
  }
  return out;
}

/** Splits at the commas outside parentheses. */
function splitTop(text) {
  const flat = skeleton(text);
  const depth = depths(flat);
  const parts = [];
  let start = 0;
  for (let i = 0; i < flat.length; i++) if (flat[i] === "," && depth[i] === 0) { parts.push(text.slice(start, i)); start = i + 1; }
  parts.push(text.slice(start));
  return parts;
}

function hasAggregate(flatPart) {
  const flat = withoutSubselects(flatPart);
  for (const m of flat.matchAll(new RegExp(`\\b(${AGGREGATES.join("|")})\\s*\\(`, "gi"))) {
    const open = m.index + m[0].length - 1;
    const close = closeOf(flat, open);
    const inner = flat.slice(open + 1, close);
    const name = m[1].toLowerCase();
    if ((name === "min" || name === "max") && splitTop(inner).length > 1) continue; // MAX(a, b) is a plain function
    return true;
  }
  return false;
}

/** The clauses of one SELECT (no compound), at the top level of its text. */
function clausesOf(text) {
  const flat = skeleton(text);
  const depth = depths(flat);
  const find = (re) => topMatches(flat, re, depth)[0];
  const select = find(/\bSELECT\b/gi);
  if (select === undefined || flat.slice(0, select.index).trim() !== "") unknown("not a plain SELECT");
  const marks = [
    ["from", find(/\bFROM\b/gi)], ["where", find(/\bWHERE\b/gi)], ["group", find(/\bGROUP\s+BY\b/gi)], ["having", find(/\bHAVING\b/gi)],
    ["window", find(/\bWINDOW\b/gi)], ["order", find(/\bORDER\s+BY\b/gi)], ["limit", find(/\bLIMIT\b/gi)],
  ].filter(([, m]) => m !== undefined);
  let last = select.index + select[0].length;
  const out = { selectStart: last };
  let previous = -1;
  for (const [name, m] of marks) {
    if (m.index < previous) unknown("clauses out of order");
    previous = m.index;
    out[name] = { head: m.index, start: m.index + m[0].length };
  }
  const ordered = ["from", "where", "group", "having", "window", "order", "limit"].filter((k) => out[k] !== undefined);
  const edges = [out.selectStart, ...ordered.map((k) => out[k].head), text.length];
  out.selectList = text.slice(out.selectStart, edges[1]);
  ordered.forEach((k, i) => { out[k].text = text.slice(out[k].start, edges[i + 2]); });
  return out;
}

const JOIN = /,|\b(?:NATURAL\s+)?(?:(?:LEFT|RIGHT|FULL)\s+(?:OUTER\s+)?|INNER\s+|CROSS\s+)?JOIN\b/gi;

/** The items of a FROM clause: the source text, its alias, and the text that follows it (the join word before it and its ON/USING). */
function fromItems(fromText) {
  const flat = skeleton(fromText);
  const depth = depths(flat);
  const cuts = topMatches(flat, JOIN, depth).map((m) => ({ at: m.index, end: m.index + m[0].length, word: m[0] }));
  const items = [];
  let prevEnd = 0;
  let joinWord = "";
  const pushItem = (from, to, word) => {
    const itemFlat = flat.slice(from, to);
    const itemDepth = depth.slice(from, to);
    const cond = [...itemFlat.matchAll(/\b(?:ON|USING)\b/gi)].find((m) => itemDepth[m.index] === 0);
    const sourceEnd = cond === undefined ? to : from + cond.index;
    items.push({ word, source: fromText.slice(from, sourceEnd), condition: cond === undefined ? "" : fromText.slice(sourceEnd, to), natural: /NATURAL/i.test(word), using: cond !== undefined && /^USING/i.test(cond[0]) });
  };
  for (const cut of cuts) {
    pushItem(prevEnd, cut.at, joinWord);
    prevEnd = cut.end;
    joinWord = cut.word;
  }
  pushItem(prevEnd, fromText.length, joinWord);
  return items;
}

const NAME = String.raw`"(?:[^"]|"")+"|\`[^\`]+\`|\[[^\]]+\]|[A-Za-z_][A-Za-z0-9_$]*`;
const SOURCE = new RegExp(String.raw`^\s*(?:(?:${NAME})\s*\.\s*)?(${NAME})\s*(\()?`);
const ALIAS = new RegExp(String.raw`^\s*(?:AS\s+)?(${NAME})\s*$`, "i");
const bare = (token) => (/^["`[]/.test(token) ? token.slice(1, -1).replaceAll('""', '"') : token);

export function usedRows(db, query) {
  try {
    const statements = splitStatements(query);
    if (statements.length !== 1 || !/^\s*(SELECT|WITH)\b/i.test(skeleton(statements[0]))) return null;
    return new Analysis(db).used(stripComments(statements[0]));
  } catch {
    // Unknown: a thing this file does not read. Any other error: sql.js refused a helper (a correlated subquery asked alone, an alias the helper
    // cannot see). Either way it cannot be told for sure, so no guess.
    return null;
  }
}

const VIEW_BODY = /^\s*CREATE\s+(?:TEMP(?:ORARY)?\s+)?VIEW\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[^\s.(]+\.)?(?:"(?:[^"]|"")+"|[^\s(]+)\s+AS\s+([\s\S]*)$/i;

class Analysis {
  constructor(db) {
    this.db = db;
    this.counter = 0;
    this.objects = new Map(); // lower name -> { type, name, sql }
    for (const [type, name, sql] of db.exec("SELECT type, name, sql FROM sqlite_master WHERE type IN ('table', 'view')")[0]?.values ?? []) {
      this.objects.set(String(name).toLowerCase(), { type, name, sql });
    }
  }

  rows(sql) { return this.db.exec(sql)[0]?.values ?? []; }

  columnNames(sql) {
    if (typeof this.db.prepare !== "function") unknown("the engine cannot name columns");
    const statement = this.db.prepare(sql);
    try { return statement.getColumnNames(); } finally { statement.free(); }
  }

  tableColumns(table) { return this.rows(`PRAGMA table_info(${quote(table)})`).map((r) => r[1]); }

  /** The rows a query used, by table: { name: [index, ...] }. */
  used(text) {
    const seen = new Map(); // table -> Set of rowids
    this.usedInto(text, seen, { ctes: new Map(), prefix: "" });
    const out = {};
    for (const [table, ids] of [...seen].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const rank = new Map(this.rows(`SELECT rowid FROM ${quote(table)} ORDER BY rowid`).map((r, i) => [r[0], i]));
      out[table] = [...ids].map((id) => rank.get(id)).filter((i) => i !== undefined).sort((a, b) => a - b);
    }
    return out;
  }

  /** Adds what `text` (a SELECT, a UNION of them, or a WITH ... SELECT) used to `seen`. */
  usedInto(text, seen, scope) {
    let body = text.trim();
    let inner = scope;
    if (/^WITH\b/i.test(skeleton(body))) {
      if (/^WITH\s+RECURSIVE\b/i.test(skeleton(body))) unknown("a recursive WITH");
      ({ body, scope: inner } = this.openWith(body, scope));
    }
    const flat = skeleton(body);
    const ops = topMatches(flat, /\b(UNION\s+ALL|UNION|INTERSECT|EXCEPT)\b/gi);
    if (ops.some((m) => !/^UNION/i.test(m[0]))) unknown("INTERSECT and EXCEPT");
    if (ops.length === 0) { this.simpleInto(body, seen, inner); return; }
    const parts = [];
    let from = 0;
    for (const m of ops) { parts.push(body.slice(from, m.index)); from = m.index + m[0].length; }
    parts.push(body.slice(from));
    if (/\bLIMIT\b/i.test(skeleton(parts[parts.length - 1]))) unknown("a LIMIT on a compound");
    for (const part of parts) this.simpleInto(part, seen, inner);
  }

  openWith(body, scope) {
    const flat = skeleton(body);
    const ctes = new Map(scope.ctes);
    let at = /^WITH\s+/i.exec(flat)[0].length;
    const head = new RegExp(String.raw`^\s*(${NAME})\s*(\([^)]*\))?\s*AS\s*(?:NOT\s+MATERIALIZED\s*|MATERIALIZED\s*)?\(`, "i");
    for (;;) {
      const m = head.exec(flat.slice(at));
      if (m === null) unknown("a WITH it cannot read");
      if (m[2] !== undefined) unknown("a WITH with a column list");
      const open = at + m[0].length - 1;
      const close = closeOf(flat, open);
      ctes.set(bare(m[1]).toLowerCase(), body.slice(open + 1, close));
      at = close + 1;
      const comma = /^\s*,/.exec(flat.slice(at));
      if (comma === null) break;
      at += comma[0].length;
    }
    return { body: body.slice(at), scope: { ctes, prefix: `${scope.prefix}${body.slice(0, at)} ` } };
  }

  /** One SELECT: its helper, the check against the real rows, the tie check, the subqueries. */
  simpleInto(text, seen, scope) {
    const top = this.build(text, scope, false);
    const realSql = `${scope.prefix}${text}`;
    const real = this.rows(realSql);
    const width = this.columnNames(realSql).length;
    const helper = this.rows(top.sql);
    const key = (row) => JSON.stringify(row.map((v) => (v instanceof Uint8Array ? [...v] : v)));
    let got = helper.map((row) => row.slice(0, width));
    if (top.distinct) got = [...new Map(got.map((r) => [key(r), r])).values()];
    const a = real.map(key).sort();
    const b = got.map(key).sort();
    if (a.length !== b.length || a.some((k, i) => k !== b[i])) unknown("the helper query disagrees with the query");
    if (top.limit !== null) this.checkTies(top, helper.length);
    for (const entry of top.lineage) if (!seen.has(entry.table)) seen.set(entry.table, new Set());
    for (const row of helper) {
      top.lineage.forEach((entry, i) => {
        const value = row[width + i];
        if (value === null || value === undefined) return;
        for (const id of typeof value === "number" ? [value] : String(value).split(",").map(Number)) if (Number.isFinite(id)) seen.get(entry.table).add(id);
      });
    }
    for (const sub of top.subselects) this.usedInto(sub.text, seen, sub.scope);
  }

  /** With a LIMIT: the row after the last one kept must not tie with it on the ORDER BY. */
  checkTies(top, helperCount) {
    const keep = top.limit.count;
    if (keep === 0 || helperCount < keep) return;
    const n = top.orderTerms.length;
    const extra = top.orderTerms.map((t, i) => `${t} AS __ok${i}`).join(", ");
    const offset = top.limit.offset === null ? "" : ` OFFSET ${top.limit.offset}`;
    const rows = this.rows(`${top.beforeLimit.replace(/^SELECT\b/i, `SELECT ${extra},`)} LIMIT ${keep + 1}${offset}`);
    if (rows.length <= keep) return;
    if (JSON.stringify(rows[keep - 1].slice(0, n)) === JSON.stringify(rows[keep].slice(0, n))) unknown("a tie at the LIMIT");
  }

  /**
   * The helper for one SELECT text. `derived`: it is read as a source of another query (a view, a subquery, a WITH name), so its rows must stay
   * exactly the query's rows: DISTINCT is refused there. Returns { sql, lineage: [{ col, table }], subselects: [{ text, scope }], distinct, limit,
   * orderTerms, beforeLimit }.
   */
  build(text, scope, derived) {
    const c = clausesOf(text);
    if (/\bOVER\b/i.test(withoutSubselects(skeleton(text)))) unknown("a window function");
    let selectList = c.selectList;
    const distinctM = /^\s*(DISTINCT|ALL)\b/i.exec(skeleton(selectList));
    const distinct = distinctM !== null && /^DISTINCT$/i.test(distinctM[1]);
    if (distinctM !== null) selectList = selectList.slice(distinctM[0].length);
    if (distinct && derived) unknown("DISTINCT inside a source");
    if (distinct && c.limit !== undefined) unknown("DISTINCT with LIMIT");
    if (c.limit !== undefined && c.order === undefined) unknown("LIMIT without ORDER BY");
    const aggregated = c.group !== undefined || hasAggregate(skeleton(selectList))
      || (c.having !== undefined && hasAggregate(skeleton(c.having.text))) || (c.order !== undefined && hasAggregate(skeleton(c.order.text)));

    const lineage = []; // { expr, col, table }
    const subselects = [];
    const collect = (expr) => { for (const sub of subselectsOf(expr)) subselects.push({ text: sub, scope }); };
    collect(selectList);
    for (const k of ["where", "group", "having", "order", "limit"]) if (c[k] !== undefined) collect(c[k].text);

    let fromSql = "";
    const sources = [];
    let joined = false;
    if (c.from !== undefined) {
      fromItems(c.from.text).forEach((item, i) => {
        if (item.natural || item.using) joined = true;
        const source = this.source(item.source, scope, lineage, sources, subselects);
        if (item.condition) collect(item.condition);
        const word = i === 0 ? "" : item.word.trim() === "," ? "," : ` ${item.word.trim()}`;
        fromSql += `${word} ${source}${item.condition ? ` ${item.condition.trim()}` : ""}`;
      });
    }
    // `*` over a derived source would list its lineage columns too: spell the columns out
    if (sources.some((s) => s.derived)) selectList = this.expandStars(selectList, sources, joined);
    const lineSql = lineage.map((l) => `${aggregated ? `group_concat(${l.expr})` : l.expr} AS ${l.col}`).join(", ");
    const clause = (k, word) => (c[k] === undefined ? "" : ` ${word}${c[k].text}`);
    const beforeLimit = `SELECT ${selectList.trim()}${lineSql ? `, ${lineSql}` : ""}${c.from === undefined ? "" : ` FROM${fromSql}`}${clause("where", "WHERE")}${clause("group", "GROUP BY")}${clause("having", "HAVING")}${clause("window", "WINDOW")}${clause("order", "ORDER BY")}`;
    let limit = null;
    let orderTerms = [];
    if (c.limit !== undefined) {
      const lf = skeleton(c.limit.text);
      if (topMatches(lf, /,/g).length > 0) unknown("LIMIT a, b");
      const off = topMatches(lf, /\bOFFSET\b/gi)[0];
      const count = Number(this.rows(`SELECT ${off === undefined ? c.limit.text : c.limit.text.slice(0, off.index)}`)[0]?.[0]);
      const offset = off === undefined ? null : Number(this.rows(`SELECT ${c.limit.text.slice(off.index + off[0].length)}`)[0]?.[0]);
      if (!Number.isInteger(count) || count < 0 || (offset !== null && !Number.isInteger(offset))) unknown("a LIMIT it cannot read");
      limit = { count, offset };
      orderTerms = splitTop(c.order.text).map((term) => {
        const plain = term.replace(/\s+NULLS\s+(FIRST|LAST)\s*$/i, "").replace(/\s+(ASC|DESC)\s*$/i, "").replace(/\s+COLLATE\s+\w+\s*$/i, "").trim();
        if (/^\d+$/.test(plain)) unknown("ORDER BY a column number with LIMIT");
        return plain;
      });
    }
    return {
      sql: `${beforeLimit}${c.limit === undefined ? "" : ` LIMIT${c.limit.text}`}`,
      lineage: lineage.map((l) => ({ col: l.col, table: l.table })), subselects, distinct, limit, orderTerms, beforeLimit,
    };
  }

  /** One FROM source -> the SQL to put in the helper; adds its lineage and records it in `sources`. */
  source(text, scope, lineage, sources, subselects) {
    const trimmed = text.trim();
    if (trimmed.startsWith("(")) {
      const close = closeOf(skeleton(trimmed), 0);
      const alias = ALIAS.exec(trimmed.slice(close + 1));
      if (alias === null) unknown("a subquery without a name");
      return this.derivedSource(trimmed.slice(1, close), alias[1], scope, lineage, sources, subselects);
    }
    const m = SOURCE.exec(trimmed);
    if (m === null) unknown("a source it cannot read");
    const name = bare(m[1]);
    if (m[2] !== undefined) { sources.push({ alias: name, derived: false, fn: true }); return trimmed; } // a table-valued function reads no table rows
    const rest = trimmed.slice(m[0].length);
    const aliasM = rest.trim() === "" ? null : ALIAS.exec(rest);
    if (rest.trim() !== "" && aliasM === null) unknown("a source with a clause it cannot read");
    const alias = aliasM === null ? m[1] : aliasM[1];
    const lower = name.toLowerCase();
    const cte = scope.ctes.get(lower);
    if (cte !== undefined) {
      const without = new Map(scope.ctes);
      without.delete(lower);
      return this.derivedSource(cte, alias, { ...scope, ctes: without }, lineage, sources, subselects);
    }
    if (lower.startsWith("sqlite_")) { sources.push({ alias, derived: false, fn: true }); return trimmed; }
    const object = this.objects.get(lower);
    if (object === undefined) unknown("an object it does not know");
    if (object.type === "view") {
      const def = VIEW_BODY.exec(stripComments(String(object.sql)));
      if (def === null) unknown("a view with a column list");
      return this.derivedSource(def[1].trim().replace(/;\s*$/, ""), alias, { ctes: new Map(), prefix: "" }, lineage, sources, subselects);
    }
    lineage.push({ expr: `${alias}.rowid`, col: `__fb${this.counter++}`, table: object.name });
    sources.push({ alias, derived: false, table: object.name });
    return trimmed;
  }

  derivedSource(innerText, alias, scope, lineage, sources, subselects) {
    const flat = skeleton(innerText);
    if (/^\s*WITH\b/i.test(flat)) unknown("a WITH inside a source");
    if (topMatches(flat, /\b(UNION|INTERSECT|EXCEPT)\b/gi).length > 0) unknown("a compound inside a source");
    const inner = this.build(innerText, scope, true);
    const columns = this.columnNames(`SELECT * FROM (${innerText}) `);
    // the inner helper's lineage columns are read by the outer one under new names
    const col = (entry) => ({ expr: `${alias}.${entry.col}`, col: `__fb${this.counter++}`, table: entry.table });
    lineage.push(...inner.lineage.map(col));
    subselects.push(...inner.subselects);
    sources.push({ alias, derived: true, columns });
    return `(${inner.sql}) ${alias}`;
  }

  /** `*` and `alias.*` over sources that include a derived table, written out as columns. */
  expandStars(selectList, sources, joined) {
    const star = new RegExp(String.raw`^(?:(${NAME})\s*\.\s*)?\*$`);
    return splitTop(selectList).map((part) => {
      const m = star.exec(part.trim());
      if (m === null) return part;
      if (joined) unknown("a star over a NATURAL or USING join");
      const pick = m[1] === undefined ? sources : sources.filter((s) => s.alias.toLowerCase() === m[1].toLowerCase());
      if (pick.length === 0 || pick.some((s) => s.fn)) unknown("a star it cannot spell out");
      return pick.map((s) => (s.derived ? s.columns : this.tableColumns(s.table)).map((name) => `${s.alias}.${quote(name)}`).join(", ")).join(", ");
    }).join(", ");
  }
}
