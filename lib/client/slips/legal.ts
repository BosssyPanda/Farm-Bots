/**
 * Lines that are legal Java and still surely not what the player meant: the ; right after if ( ), a value stored in itself, a type
 * in front of a constructor, a second variable that hides the object's own, a text compared with ==. Only lines the player typed
 * are looked at: in a Fix step the task's own line may be the bug to find.
 */
import { bareCode, classesIn, closeOf, lineOf, madeIn, methodAt, typedLines, type CodeFile } from "./code";
import { say, type Slip, type SlipName } from "./sentences";

export interface LegalSlip {
  readonly name: SlipName;
  readonly slip: Slip;
}

/** The ; that ends an if, for or while at once; `} while (...);` is a loop of its own and right. */
function endedAtOnce(bare: string, typed: ReadonlySet<number>): { line: number; word: string } | null {
  for (const match of bare.matchAll(/\b(if|for|while)\s*\(/g)) {
    const close = closeOf(bare, match.index + match[0].length - 1);
    if (!/^\s*;/.test(bare.slice(close + 1))) continue;
    if (match[1] === "while" && /\}\s*$/.test(bare.slice(0, match.index))) continue;
    const line = lineOf(bare, close);
    if (typed.has(line)) return { line, word: match[1] };
  }
  return null;
}

function inFile(file: CodeFile, start: string, classes: ReadonlySet<string>): LegalSlip | null {
  const bare = bareCode(file.content);
  const typed = typedLines(file.content, start);
  const rows = bare.split("\n");
  const texts = file.content.split("\n");
  const slip = (name: SlipName, line: number, values: Readonly<Record<string, string | number>>): LegalSlip => ({ name, slip: { text: say(name, { n: line, ...values }), file: file.name, line } });

  const ended = endedAtOnce(bare, typed);
  if (ended !== null) return slip("semicolon", ended.line, { word: ended.word });
  const made = madeIn(bare);
  const isField = (name: string): boolean => made.some((each) => each.field && each.name === name);
  for (const line of typed) {
    const row = rows[line - 1].trim();
    const maker = /^(?:(?:public|private|protected)\s+)?(void|[A-Za-z_][\w<>[\]]*)\s+([A-Z]\w*)\s*\([^()]*\)\s*\{?$/.exec(row);
    if (maker !== null && classes.has(maker[2]) && !["public", "private", "protected", "new", "return", "class"].includes(maker[1])) return slip("constructorType", line, { type: maker[1], name: maker[2] });
  }
  for (const line of typed) {
    const row = rows[line - 1].trim();
    const itself = /^([A-Za-z_]\w*)\s*=\s*\1\s*;$/.exec(row);
    if (itself !== null && isField(itself[1])) return slip("self", line, { name: itself[1] });
    const hidden = made.find((each) => !each.field && each.line === line && isField(each.name) && /^[A-Za-z_][\w<>[\]]*\s+\w+\s*=/.test(row));
    // int charge = this.charge - cost; this.charge = charge;: the player knows the object's own and works with both.
    const both = hidden !== undefined && new RegExp(`\\bthis\\s*\\.\\s*${hidden.name}\\b`).test(rows.slice(hidden.line - 1, hidden.until).join("\n"));
    if (hidden !== undefined && !both && methodAt(bare, line)?.isStatic !== true) return slip("hides", line, { name: hidden.name });
    const compared = /([A-Za-z_][\w.[\]]*(?:\([^()]*\))?)\s*(==|!=)\s*("[^"]*")/.exec(texts[line - 1]);
    if (compared !== null && /(?:==|!=)\s*"/.test(row)) return slip("compareText", line, { sign: compared[2], right: `${compared[2] === "!=" ? "!" : ""}${compared[1]}.equals(${compared[3]})` });
  }
  return null;
}

/** The first such line of the files the player can change, or null. `start` is what the task opened with. */
export function legalSlip(files: readonly CodeFile[], start: readonly CodeFile[]): LegalSlip | null {
  const classes = new Set(classesIn(files).keys());
  for (const file of files) {
    if (file.readOnly === true) continue;
    const found = inFile(file, start.find((each) => each.name === file.name)?.content ?? "", classes);
    if (found !== null) return found;
  }
  return null;
}
