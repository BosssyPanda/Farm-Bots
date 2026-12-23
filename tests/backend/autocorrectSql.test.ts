// @vitest-environment node
// Autocorrect on the database screens: the typo set over the model answers of the 42 typed editors (14 challenges, 14 Fix, 14 Write)
// and the wrong set (wrong queries that must never become right by a repair). The model answer decides nothing about the repair
// (the vocabulary is the lesson's SQL, the tables, the goal and the given text); it is only what a repaired text is compared with.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { generateDatabase, openDatabase, runText, skeleton, type SqlJs, type SqlMode } from "../../lib/runtimes/sql/core.mjs";
// @ts-expect-error the content script is plain JavaScript without types
import { loadSqlJs } from "../../scripts/content/sql.mjs";
import { planRepair, sqlVocab } from "../../lib/ui/sqlRepair";
import type { SqlDatabaseDef, SqlIslandDef } from "../../lib/ui/sqlTask";

const ROOT = new URL("../../", import.meta.url).pathname;
let SQL: SqlJs;
let island: SqlIslandDef;
beforeAll(async () => {
  SQL = (await loadSqlJs(ROOT)) as SqlJs;
  island = JSON.parse(readFileSync(join(ROOT, "lib/content/sql/archive-tower.generated.json"), "utf8")) as SqlIslandDef;
});

interface Task { readonly id: string; readonly mode: SqlMode; readonly database: SqlDatabaseDef; readonly given: string[]; readonly model: string }

function tasks(): Task[] {
  const out: Task[] = [];
  for (const concept of island.concepts) {
    const database = concept.database ?? island.database;
    for (const step of concept.steps) {
      if (step.kind === "fix" || step.kind === "write") out.push({ id: step.id, mode: step.mode, database, given: [step.goal, step.scaffold], model: step.reference });
    }
    const c = concept.challenge;
    if (c !== null) out.push({ id: c.id, mode: c.mode, database, given: [c.goal, c.starter], model: c.reference });
  }
  return out;
}

const runs = (task: Task, text: string): boolean => {
  const db = openDatabase(SQL, generateDatabase(task.database, task.database.visibleSeed));
  try {
    return !("error" in runText(db, text, task.mode));
  } finally {
    db.close();
  }
};

const NEIGHBOUR: Record<string, string> = { q: "w", w: "e", e: "r", r: "t", t: "y", y: "u", u: "i", i: "o", o: "p", p: "o", a: "s", s: "d", d: "f", f: "g", g: "h", h: "j", j: "k", k: "l", l: "k", z: "x", x: "c", c: "v", v: "b", b: "n", n: "m", m: "n" };

/** The typos of one word: drop, double, swap, neighbour key, wrong capitals. */
function typosOf(word: string): string[] {
  const out = new Set<string>();
  const mid = Math.floor(word.length / 2);
  out.add(word.slice(0, mid) + word.slice(mid + 1));
  out.add(word.slice(0, mid) + word[mid] + word.slice(mid));
  if (word.length > 2) out.add(word.slice(0, mid - 1 < 0 ? 0 : mid - 1) + word[mid]! + word[mid - 1 < 0 ? 0 : mid - 1]! + word.slice(mid + 1));
  const n = NEIGHBOUR[word[mid]!.toLowerCase()];
  if (n !== undefined) out.add(word.slice(0, mid) + (word[mid] === word[mid]!.toUpperCase() ? n.toUpperCase() : n) + word.slice(mid + 1));
  out.add(word === word.toUpperCase() ? word.toLowerCase() : word.toUpperCase());
  out.delete(word);
  return [...out];
}

/** The same query when spaces and line breaks are ignored (a missing ) goes at the end of the statement, the model may put it on a new line). */
const squash = (text: string): string => text.replace(/\s+/g, "");

interface Counts { total: number; exact: number; other: number; asked: number; left: number; runs: number }

function sweep(task: Task, counts: Counts, others: string[]): void {
  const vocab = sqlVocab(task.database, task.given);
  const flat = skeleton(task.model);
  const cases: string[] = [];
  for (const match of flat.matchAll(/[A-Za-z_][A-Za-z0-9_]*/g)) {
    if (match.index > 0 && /[0-9]/.test(flat[match.index - 1]!)) continue;
    for (const typo of typosOf(match[0])) cases.push(task.model.slice(0, match.index) + typo + task.model.slice(match.index + match[0].length));
  }
  for (const match of task.model.matchAll(/\)/g)) cases.push(task.model.slice(0, match.index) + task.model.slice(match.index + 1));
  for (const match of task.model.matchAll(/;/g)) cases.push(task.model.slice(0, match.index) + task.model.slice(match.index + 1));
  for (const typed of new Set(cases)) {
    counts.total += 1;
    if (runs(task, typed)) {
      counts.runs += 1;
      continue;
    }
    const plan = planRepair(typed, task.mode, vocab, "query.sql");
    if (plan.ask !== null) {
      counts.asked += 1;
      continue;
    }
    const winner = plan.variants.find((variant) => runs(task, variant.query));
    if (winner === undefined) {
      counts.left += 1;
      continue;
    }
    if (squash(winner.query) === squash(task.model)) counts.exact += 1;
    else {
      counts.other += 1;
      others.push(`${task.id}\n  typed:    ${JSON.stringify(typed)}\n  repaired: ${JSON.stringify(winner.query)}\n  model:    ${JSON.stringify(task.model)}`);
    }
  }
}

describe("the typo set over the model answers", () => {
  it("repairs to exactly the model text and never to something else", () => {
    const only = process.env.AC_ONLY;
    const counts: Counts = { total: 0, exact: 0, other: 0, asked: 0, left: 0, runs: 0 };
    const others: string[] = [];
    const list = tasks().filter((task) => only === undefined || task.id === only);
    for (const task of list) {
      expect(runs(task, task.model), `${task.id} model runs`).toBe(true);
      sweep(task, counts, others);
    }
    console.log(`SQL TYPO SET: ${list.length} tasks, ${JSON.stringify(counts)}`);
    if (others.length > 0) console.log(others.slice(0, 40).join("\n"));
    expect(counts.other).toBe(0);
  }, 120_000);

  it("never turns a wrong query into the right one", () => {
    const counts = { total: 0, errors: 0, repaired: 0, becameModel: 0 };
    for (const task of tasks()) {
      const vocab = sqlVocab(task.database, task.given);
      const names = [...new Set(task.database.tables.flatMap((table) => [table.name, ...table.columns.map((column) => column.name)]))];
      const flat = skeleton(task.model);
      const wrongs = new Set<string>();
      for (const match of flat.matchAll(/[A-Za-z_][A-Za-z0-9_]*/g)) {
        if (!names.includes(match[0])) continue;
        for (const other of names) if (other !== match[0]) wrongs.add(task.model.slice(0, match.index) + other + task.model.slice(match.index + match[0].length));
      }
      for (const match of flat.matchAll(/<=|>=|<>|!=|=|<|>/g)) {
        for (const sign of ["<", ">", "=", "<=", ">="]) if (sign !== match[0]) wrongs.add(task.model.slice(0, match.index) + sign + task.model.slice(match.index + match[0].length));
      }
      for (const match of flat.matchAll(/(?<![A-Za-z_0-9.])\d+(?![A-Za-z_0-9])/g)) wrongs.add(task.model.slice(0, match.index) + String(Number(match[0]) + 1) + task.model.slice(match.index + match[0].length));
      const condition = /\s+(WHERE|AND)\s+[^\n;]*?(?=\s+(?:GROUP|ORDER|LIMIT|AND)\b|[\n;]|$)/i.exec(flat);
      if (condition !== null) wrongs.add(task.model.slice(0, condition.index) + task.model.slice(condition.index + condition[0].length));
      for (const typed of wrongs) {
        counts.total += 1;
        if (runs(task, typed)) continue;
        counts.errors += 1;
        const plan = planRepair(typed, task.mode, vocab, "query.sql");
        const winner = plan.variants.find((variant) => runs(task, variant.query));
        if (winner === undefined) continue;
        counts.repaired += 1;
        if (squash(winner.query) === squash(task.model)) counts.becameModel += 1;
      }
    }
    console.log(`SQL WRONG SET: ${JSON.stringify(counts)}`);
    expect(counts.becameModel).toBe(0);
  }, 120_000);
});
