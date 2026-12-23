// node scripts/autocorrect/typo-cases.mjs <out.json>
// The programs the autocorrect test set (engine/test/farmbots/test/TypoSet.java) works on: every server-run step's model
// answer (as the player types it), every challenge's model answer, and the wrong programs next to them (the given
// code, a Tweak's wrong numbers, signs and words, a challenge's starter and fakes).
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const cases = [];
const lines = (t) => t.split("\n");

function spliceLines(text, first, last, edit) {
  const l = lines(text);
  return [...l.slice(0, first - 1), ...(edit === "" ? [] : edit.replace(/\n$/, "").split("\n")), ...l.slice(last)].join("\n");
}

const NUMBERS = ["0", "1", "2", "3", "5", "10", "100", "-1"];
const SIGNS = ["+", "-", "*", "/", "%", "<", ">", "<=", ">=", "==", "!="];
const WORDS = ["true", "false", "moveEast", "moveWest", "moveNorth", "moveSouth", "EAST", "WEST", "NORTH", "SOUTH", "WHEAT", "CORN", "PUMPKIN", "CARROT", "int", "double", "long"];

const stepsDir = path.join(root, "lib/content/steps");
for (const file of readdirSync(stepsDir).filter((f) => f.endsWith(".json")).sort()) {
  const { steps } = JSON.parse(readFileSync(path.join(stepsDir, file), "utf8"));
  for (const s of steps) {
    if (!["tweak", "fix", "write"].includes(s.kind)) continue;
    const given = s.files;
    let model;
    const wrongs = [{ label: "given", files: given }];
    if (s.kind === "write") {
      model = given.map((f) => (f.name === s.region.file ? { name: f.name, content: spliceLines(f.content, s.region.firstLine, s.region.lastLine, s.shown.edit) } : f));
    } else if (s.kind === "tweak") {
      const r = s.region;
      const swap = (tok) => given.map((f) => {
        if (f.name !== r.file) return f;
        const l = lines(f.content);
        const row = l[r.line - 1];
        l[r.line - 1] = row.slice(0, r.column - 1) + tok + row.slice(r.column - 1 + r.length);
        return { name: f.name, content: l.join("\n") };
      });
      model = swap(s.shown.edit);
      const words = new Set(WORDS);
      for (const m of given.map((f) => f.content).join("\n").matchAll(/[A-Za-z_][A-Za-z_0-9]*/g)) words.add(m[0]);
      for (const tok of [...NUMBERS, ...SIGNS, ...words]) {
        if (tok !== s.shown.edit) wrongs.push({ label: `token ${tok}`, files: swap(tok) });
      }
    } else {
      model = s.shown.files;
    }
    cases.push({ id: s.id, kind: s.kind, wrapper: s.wrapper, model, wrongs });
  }
}

const base = path.join(root, "content/islands");
for (const island of readdirSync(base)) {
  const objectives = path.join(base, island, "objectives");
  if (!existsSync(objectives)) continue;
  for (const id of readdirSync(objectives).sort()) {
    const dir = path.join(objectives, id);
    if (!existsSync(path.join(dir, "spec.json"))) continue;
    const spec = JSON.parse(readFileSync(path.join(dir, "spec.json"), "utf8"));
    const read = (d) => readdirSync(d).filter((f) => f.endsWith(".java")).sort().map((f) => ({ name: f, content: readFileSync(path.join(d, f), "utf8") }));
    const model = read(path.join(dir, "solution"));
    const wrongs = [{ label: "starter", files: read(path.join(dir, "starter")) }];
    const fakes = path.join(dir, "fakes");
    if (existsSync(fakes)) for (const f of readdirSync(fakes).sort()) if (existsSync(path.join(fakes, f)) && readdirSync(path.join(fakes, f)).some((n) => n.endsWith(".java"))) wrongs.push({ label: `fake ${f}`, files: read(path.join(fakes, f)) });
    cases.push({ id, kind: "challenge", wrapper: spec.wrapper ?? "none", model, wrongs });
  }
}
writeFileSync(process.argv[2], JSON.stringify(cases));
console.log(`${cases.length} programs, ${cases.reduce((n, c) => n + c.wrongs.length, 0)} wrong programs`);
