// @vitest-environment node
// Autocorrect in the Fill blanks (278 Java blanks in 98 steps, 30 database blanks in 14 steps): the typo set over every accepted word
// and the wrong set (every listed slip, every other word of the step, typed in the blank): none may become right by a repair.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkBlank, repairFill } from "../../components/screens/lesson/lessonCheck";
import type { LessonBlank } from "../../lib/ui/lessonSteps";

const ROOT = new URL("../../", import.meta.url).pathname;
interface Fill { readonly id: string; readonly code: string; readonly blanks: readonly LessonBlank[]; readonly caseless: boolean }

function fills(): Fill[] {
  const out: Fill[] = [];
  for (const file of readdirSync(join(ROOT, "lib/content/steps"))) {
    const data = JSON.parse(readFileSync(join(ROOT, "lib/content/steps", file), "utf8")) as { steps: { id: string; kind: string; files: { content: string }[]; blanks: LessonBlank[] }[] };
    for (const step of data.steps) if (step.kind === "fill") out.push({ id: step.id, code: step.files.map((f) => f.content).join("\n"), blanks: step.blanks, caseless: false });
  }
  const sql = JSON.parse(readFileSync(join(ROOT, "lib/content/sql/archive-tower.generated.json"), "utf8")) as { concepts: { steps: { id: string; kind: string; query: string; blanks: { accepted: string[]; otherwise: string }[] }[] }[] };
  for (const concept of sql.concepts) for (const step of concept.steps) if (step.kind === "fill") out.push({ id: step.id, code: step.query, blanks: step.blanks.map((b) => ({ accepted: b.accepted, wrong: [], otherwise: b.otherwise })), caseless: true });
  return out;
}

const NEIGHBOUR: Record<string, string> = { q: "w", w: "e", e: "r", r: "t", t: "y", y: "u", u: "i", i: "o", o: "p", p: "o", a: "s", s: "d", d: "f", f: "g", g: "h", h: "j", j: "k", k: "l", l: "k", z: "x", x: "c", c: "v", v: "b", b: "n", n: "m", m: "n" };
function typosOf(word: string): string[] {
  const out = new Set<string>();
  const mid = Math.floor(word.length / 2);
  out.add(word.slice(0, mid) + word.slice(mid + 1));
  out.add(word.slice(0, mid) + word[mid] + word.slice(mid));
  if (word.length > 2) out.add(word.slice(0, mid - 1) + word[mid]! + word[mid - 1]! + word.slice(mid + 1));
  const n = NEIGHBOUR[word[mid]!.toLowerCase()];
  if (n !== undefined) out.add(word.slice(0, mid) + (word[mid] === word[mid]!.toUpperCase() ? n.toUpperCase() : n) + word.slice(mid + 1));
  out.add(word[0] === word[0]!.toUpperCase() ? word[0]!.toLowerCase() + word.slice(1) : word[0]!.toUpperCase() + word.slice(1));
  out.add(word === word.toUpperCase() ? word.toLowerCase() : word.toUpperCase());
  out.delete(word);
  return [...out];
}

const PLAIN = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
/** The typed word is an accepted word of the blank, only its capitals are wrong. */
const onlyCapitals = (blank: LessonBlank, typed: string): boolean => blank.accepted.some((form) => PLAIN.test(form) && form !== typed && form.toLowerCase() === typed.toLowerCase());

describe("autocorrect in the Fill blanks", () => {
  it("the typo set: repaired to exactly the accepted word, never to something else", () => {
    const count = { blanks: 0, repairable: 0, cases: 0, exact: 0, other: 0, asked: 0, left: 0, alreadyRight: 0 };
    const examples: string[] = [];
    for (const fill of fills()) {
      fill.blanks.forEach((blank, index) => {
        count.blanks += 1;
        const own = blank.accepted.filter((form) => PLAIN.test(form));
        if (own.length === 0) return;
        count.repairable += 1;
        for (const word of own) {
          for (const typo of typosOf(word)) {
            const values = fill.blanks.map((b, k) => (k === index ? typo : b.accepted[0]!));
            const right = fill.caseless ? blank.accepted.some((form) => form.toLowerCase() === typo.toLowerCase()) : checkBlank(blank, typo).right;
            if (right || (!fill.caseless && blank.wrong.some((wrong) => checkBlank({ ...blank, accepted: [wrong.form] }, typo).right))) {
              count.alreadyRight += 1;
              continue;
            }
            count.cases += 1;
            const repair = repairFill(fill.blanks, values, fill.code, "Strategy.java", fill.caseless);
            if (repair === null) count.left += 1;
            else if (repair.ask !== null) count.asked += 1;
            else if (blank.accepted.includes(repair.values[index]!) && repair.values[index] === word) count.exact += 1;
            else {
              count.other += 1;
              examples.push(`${fill.id} blank ${index + 1}: ${typo} -> ${repair.values[index]} (typed for ${word})`);
            }
          }
        }
      });
    }
    console.log(`BLANK TYPO SET: ${JSON.stringify(count)}`);
    if (examples.length > 0) console.log(examples.slice(0, 20).join("\n"));
    expect(count.other).toBe(0);
  });

  it("the wrong set: a listed slip, another blank's answer or any other word of the step is never repaired", () => {
    const count = { cases: 0, repaired: 0, asked: 0 };
    const examples: string[] = [];
    for (const fill of fills()) {
      const words = new Set<string>(fill.code.replace(/_{8}/g, " ").match(/[A-Za-z_$][A-Za-z0-9_$]*/g) ?? []);
      fill.blanks.forEach((blank, index) => {
        const wrongs = [...blank.wrong.map((wrong) => wrong.form), ...fill.blanks.flatMap((b, k) => (k === index ? [] : b.accepted)), ...words];
        for (const typed of new Set(wrongs)) {
          // The right word in the wrong capitals is a typo, listed or not: the next test.
          if (!words.has(typed) && onlyCapitals(blank, typed)) continue;
          const right = fill.caseless ? blank.accepted.some((form) => form.toLowerCase() === typed.toLowerCase()) : checkBlank(blank, typed).right;
          if (right) continue;
          count.cases += 1;
          const values = fill.blanks.map((b, k) => (k === index ? typed : b.accepted[0]!));
          const repair = repairFill(fill.blanks, values, fill.code, "Strategy.java", fill.caseless);
          if (repair === null) continue;
          if (repair.ask !== null) count.asked += 1;
          else {
            count.repaired += 1;
            examples.push(`${fill.id} blank ${index + 1}: ${typed} -> ${repair.values[index]}`);
          }
        }
      });
    }
    console.log(`BLANK WRONG SET: ${JSON.stringify(count)}`);
    if (examples.length > 0) console.log(examples.slice(0, 20).join("\n"));
    expect(count.repaired).toBe(0);
  });

  it("the right word in the wrong capitals is repaired, also when the lesson lists it as a slip", () => {
    const left: string[] = [];
    let cases = 0;
    for (const fill of fills().filter((each) => !each.caseless)) {
      const words = new Set<string>(fill.code.replace(/_{8}/g, " ").match(/[A-Za-z_$][A-Za-z0-9_$]*/g) ?? []);
      fill.blanks.forEach((blank, index) => {
        for (const { form } of blank.wrong.filter((wrong) => onlyCapitals(blank, wrong.form) && !words.has(wrong.form))) {
          cases += 1;
          const values = fill.blanks.map((b, k) => (k === index ? form : b.accepted[0]!));
          const repair = repairFill(fill.blanks, values, fill.code, "Strategy.java");
          if (repair === null || repair.ask !== null || !checkBlank(blank, repair.values[index]!).right) left.push(`${fill.id} blank ${index + 1}: ${form}`);
        }
      });
    }
    expect(left).toEqual([]);
    expect(cases).toBeGreaterThan(0);
  });

  it("the first lesson: moveeast and carrot are both repaired in 1 go", () => {
    const fill = fills().find((each) => each.id === "B2.3.1/fill")!;
    const repair = repairFill(fill.blanks, ["moveeast", "carrot"], fill.code, "Strategy.java");
    expect(repair?.values).toEqual(["moveEast", "CARROT"]);
    expect(repair?.fixes.map((fix) => [fix.line, fix.from, fix.to])).toEqual([[1, "moveeast", "moveEast"], [2, "carrot", "CARROT"]]);
  });
});
