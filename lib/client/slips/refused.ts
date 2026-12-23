/**
 * A program that Java refuses: the sentence for the natural slips, from the line and javac's own codes (the forms of JDK 17, each
 * seen on 2026-12-24). javac often complains about a side effect: for "a or b" it misses a ), for "=<" it wants a boolean. The
 * rules look at the line first, then at the code. Null: no rule can prove its sentence, runNote.ts has the general words.
 */
import type { Diagnostic } from "@/lib/runner/contract";
import { firstMistake } from "../firstMistake";
import { bareCode, classesIn, madeIn, methodAt, methodsIn, typedLines, type CodeFile } from "./code";
import { legalSlip } from "./legal";
import { say, type Slip } from "./sentences";
import { shapeSlip } from "./shapes";
import { nearJava, typeWords, unknownSlip, wordAlone, type Place } from "./unknown";

const BOXES: Readonly<Record<string, string>> = { int: "Integer", double: "Double", boolean: "Boolean", char: "Character", long: "Long" };
const CROPS: ReadonlySet<string> = new Set(["WHEAT", "CORN", "CARROT", "PUMPKIN", "SUNFLOWER", "BERRY", "PETAL", "MELON", "CLOVER", "GOURD"]);
/** The calls of the drone and the farm that need something between their ( ), with an example. */
const FILLED: Readonly<Record<string, string>> = { plant: "plant(Crop.WHEAT)", move: "move(Direction.EAST)", watch: 'watch("count", count)', tileAt: "tileAt(0, 0)" };
const EMPTY = ["moveNorth", "moveSouth", "moveEast", "moveWest", "harvest", "scan", "rest", "water", "width", "height", "prices", "crops", "grid"];
const own = <T>(record: Readonly<Record<string, T>>, key: string): T | undefined => (Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined);
const shortType = (type: string): string => type.replace(/\b(?:[a-z]\w*\.)+(?=[A-Z])/g, "");

type Rule = (place: Place, codes: ReadonlySet<string>, first: Diagnostic) => string | null;

/** drone.move East();   drone.plant seed;   drone.plant; */
const bossyCall: Rule = ({ n, line, text }) => {
  const split = /\b(drone|farm)\.([A-Za-z]+) +([A-Za-z]+)\s*\(/.exec(line);
  const joined = split === null ? undefined : [...EMPTY, "tileAt"].find((name) => name.toLowerCase() === (split[2] + split[3]).toLowerCase());
  if (split !== null && joined !== undefined) return say("space", { n, right: `${split[1]}.${joined}${own(FILLED, joined) === undefined ? "()" : "( )"}` });
  const bare = /^(drone|farm)\.([A-Za-z]+)(?: +([\w."]+(?: *"?)?))?\s*;?$/.exec(line);
  if (bare === null || own(FILLED, bare[2]) === undefined) return null;
  const value = /^\w+\.\w+ +([^;]+?)\s*;?$/.exec(text.replace(/\s*\/\/.*$/, ""))?.[1];
  return value === undefined ? say("needs", { n, name: bare[2], right: FILLED[bare[2]] }) : say("around", { n, value, right: `${bare[1]}.${bare[2]}(${value})` });
};

/** return level = 3;   return tick % 2 = 0;   (an if or a while with = is a matter of its shape) */
const storeForCompare: Rule = ({ n, line }, _codes, first) => {
  if (!/cannot be converted to boolean$/.test(first.message.split("\n", 1)[0]) && first.code !== "compiler.err.unexpected.type") return null;
  return /\breturn\b[^;]*(?<![=!<>+\-*/%])=(?!=)/.test(line) ? say("store", { n }) : null;
};

/** What javac's code names and the line does not have to prove. */
const byCode: Rule = ({ n, line, text, all, file, files }, codes, { code, message }) => {
  const head = message.split("\n", 1)[0];
  switch (code) {
    case "compiler.err.array.req.but.found": {
      const type = /^array required, but (.+) found$/.exec(head)?.[1];
      const place = /([A-Za-z_]\w*)\s*\[([^\]]*)\]/.exec(line);
      if (type === undefined || place === null) return null;
      const typed = new RegExp(`${place[1]}\\s*\\[([^\\]]*)\\]`).exec(text)?.[1].trim() ?? "";
      const words = typeWords(type);
      const right = /ArrayList|HashMap|LinkedList/.test(type) ? `${place[1]}.get(${typed})` : /\bString$/.test(type) ? `${place[1]}.charAt(${typed})` : null;
      return right === null ? say("noPlaceAtAll", { n, name: place[1], type: words }) : say("noPlace", { n, name: place[1], type: words, right });
    }
    case "compiler.err.type.found.req": {
      const typed = /^\s*found:\s+(\w+)\s*$/m.exec(message)?.[1];
      const right = typed === undefined ? undefined : own(BOXES, typed);
      return right === undefined || !/<[^>]*>/.test(line) ? null : say("boxed", { n, typed: typed ?? "", right });
    }
    case "compiler.err.cant.apply.symbol": {
      const made = /^constructor (\w+) in class /.exec(head)?.[1];
      const required = /^\s*required:\s*(.+)$/m.exec(message)?.[1].trim();
      if (required === undefined) return null;
      if (made !== undefined) return say("makeValues", { n, name: made, need: required === "no arguments" ? "nothing" : shortType(required) });
      const name = /^method (\w+) in /.exec(head)?.[1];
      return name !== undefined && required === "no arguments" ? say("empty", { n, name, right: `${name}()` }) : null;
    }
    case "compiler.err.non-static.cant.be.ref": {
      const symbol = /^non-static (variable|method) (\w+)/.exec(head);
      if (symbol === null) return null;
      if (symbol[1] === "variable") return methodAt(all, n)?.isStatic === true ? say("isStatic", { n, name: symbol[2] }) : null;
      const call = new RegExp(`\\b([A-Z]\\w*)\\.(${symbol[2]}\\s*\\((?:[^()]|\\([^()]*\\))*\\))`).exec(line);
      if (call !== null && new RegExp(`\\bclass\\s+${call[1]}\\b`).test(all)) return say("ownClass", { n, owner: call[1], name: symbol[2], right: call[2] });
      return files.some((file) => methodsIn(bareCode(file.content)).some((method) => method.name === symbol[2])) ? say("notStatic", { n, name: symbol[2] }) : null;
    }
    case "compiler.err.mod.not.allowed.here":
      return /^modifier default not allowed here$/.test(head) ? say("access", { n }) : null;
    case "compiler.err.method.does.not.override.superclass":
      return say("override", { n });
    case "compiler.err.invalid.meth.decl.ret.type.req": {
      const name = /([A-Za-z_]\w*)\s*\(/.exec(line)?.[1];
      if (name === undefined) return null;
      // public gear(int teeth) in the class Gear: a constructor in small letters
      const owner = [...classesIn(files).keys()].find((each) => each !== name && each.toLowerCase() === name.toLowerCase());
      return owner === undefined ? say("resultType", { n, name }) : say("capitals", { n, name, right: owner });
    }
    case "compiler.err.prob.found.req": {
      if (/String cannot be converted to (?:\w+\.)*Crop$/.test(head)) {
        const crop = /"([A-Za-z]+)"/.exec(text)?.[1].toUpperCase();
        return crop !== undefined && CROPS.has(crop) ? say("quotes", { n, right: `Crop.${crop}` }) : null;
      }
      if (/String cannot be converted to (?:int|double|long)$/.test(head)) {
        const number = /"(-?\d+(?:\.\d+)?)"/.exec(text)?.[1];
        return number === undefined ? null : say("numberQuotes", { n, right: number });
      }
      if (/char cannot be converted to (?:\w+\.)*String$/.test(head) && /'[^']*'/.test(text)) return say("singleText", { n });
      return /unexpected return value$/.test(head) ? say("noReturn", { n }) : null;
    }
    case "compiler.err.operator.cant.be.applied.1": {
      const types = [...message.matchAll(/^\s*(?:first|second) type:\s*(\S+)/gm)].map((match) => match[1]);
      if (types[0] === "boolean" && /operator '(?:<|>|<=|>=)'$/.test(head) && /(?:<|>|<=|>=)[^<>&|]+(?:<|>|<=|>=)/.test(line)) return say("chain", { n });
      if (types.includes("<nulltype>") && types.some((type) => /^(?:int|double|long|boolean|char)$/.test(type))) return say("nullNumber", { n });
      const less = /operator '-'$/.test(head) && types[0] === "java.lang.String" ? /([A-Za-z_]\w*\s*-\s*\w+)/.exec(line)?.[1] : undefined;
      if (less !== undefined) return say("textMinus", { n, right: less });
      const letter = types.includes("char") && types.includes("java.lang.String") ? /"([^"\\])"/.exec(text)?.[1] : undefined;
      return letter === undefined ? null : say("letter", { n, right: `'${letter}'` });
    }
    case "compiler.err.incomparable.types":
      return /^incomparable types: (?:int|double|long) and boolean$|^incomparable types: boolean and (?:int|double|long)$/.test(head) ? say("truth", { n }) : null;
    case "compiler.err.illegal.start.of.type":
      return /\bclass\s+\w/.test(all) && all.split("}").length > all.split("{").length ? say("braceAbove", { n }) : null;
    case "compiler.err.cant.deref":
      if (/^char cannot be dereferenced$/.test(head)) return say("noDotLetter", { n });
      return /^(?:int|double|long) cannot be dereferenced$/.test(head) ? say("noDot", { n }) : null;
    case "compiler.err.operator.cant.be.applied":
      return /^bad operand type (?:int|double|long) for unary operator '!'$/.test(head) ? say("notNumber", { n }) : null;
    case "compiler.err.expected2": {
      const name = /\bnew\s+([A-Z]\w*)\s*[;,)]/.exec(line)?.[1];
      return name === undefined ? null : say("makeBrackets", { n, name });
    }
    case "compiler.err.expected4": {
      // pblic class Strategy {   public clas Saw {
      const wrong = (line.match(/[A-Za-z]+/g) ?? []).slice(0, 3).find((word) => nearJava(word) !== null);
      if (wrong !== undefined) return say("isIt", { n, name: wrong, right: nearJava(wrong) ?? "" });
      if (/^\}/.test(line) || line === "" || !/\bclass\s+\w/.test(all)) return null;
      return say(all.split("}").length > all.split("{").length ? "outsideBrace" : "outside", { n });
    }
    case "compiler.err.class.public.should.be.in.file": {
      const name = /^(?:class|interface|enum) (\w+) is public/.exec(head)?.[1];
      const right = file.name.replace(/\.java$/, "");
      return name === undefined ? null : say("fileClass", { n, name, file: file.name, right });
    }
    case "compiler.err.not.stmt": {
      const method = methodAt(all, n);
      // total;   "NoSQL";   the last line of a method that gives something back
      const value = /^(?:this\.)?(?:([a-z_]\w*)|"[^"]*"|'[^']*'|-?\d[\d.]*)\s*;$/.exec(line);
      if (method !== null && method.type !== "void" && value !== null && (value[1] === undefined || /^(?:true|false|null)$/.test(value[1]) || madeIn(all).some((made) => made.name === value[1]))) return say("giveBack", { n });
      // sumXY == sumXY + x;: in a method that gives no true or false back, a value is to be stored
      if (/^[\w.[\]]+\s*==(?!=)/.test(line) && method !== null && method.type !== "boolean") return say("storeNew", { n });
      return method !== null && method.type !== "void" && /[=!<>]=|[<>+\-*/%]/.test(line) && !/[^=!<>]=[^=]/.test(line) ? say("giveBack", { n }) : null;
    }
    case "compiler.err.empty.char.lit":
    case "compiler.err.unclosed.char.lit":
      if (text.includes("'''")) return say("quoteChar", { n });
      return /'[^'\n]{2,}'/.test(text) ? say("singleText", { n }) : null;
    case "compiler.err.unreachable.stmt": {
      const rows = all.split("\n");
      let above = n - 1;
      while (above > 0 && rows[above - 1].trim() === "") above -= 1;
      return above > 0 && /^return\b/.test(rows[above - 1].trim()) ? say("afterReturn", { n, made: above }) : null;
    }
    case "compiler.err.missing.ret.stmt": {
      const method = methodsIn(all).find((each) => each.last === n);
      // new Whistle();: made and dropped, the return in front is missing
      const made = method === undefined ? -1 : all.split("\n").findIndex((row, k) => k + 1 >= method.line && k + 1 <= method.last && /^\s*new\s+[A-Z]\w*\s*\([^;]*\)\s*;\s*$/.test(row));
      if (made >= 0) return say("giveBack", { n: made + 1 });
      return method !== undefined && /\breturn\b/.test(method.body) ? say("someReturn", { n }) : null;
    }
    case "compiler.err.var.might.not.have.been.initialized": {
      const name = /^variable (\w+) might/.exec(head)?.[1];
      const makes = name !== undefined && new RegExp(`^[A-Za-z_][\\w<>\\[\\]]*\\s+${name}\\s*=.*\\b${name}\\b`).test(line);
      return makes && madeIn(all).some((made) => made.name === name && made.field) ? say("again", { n, name: name ?? "" }) : null;
    }
    default: {
      const type = /^\s*symbol:\s+class (\w+)$/m.exec(message)?.[1];
      return type !== undefined && codes.has("compiler.err.expected") && new RegExp(`\\w+\\s*\\([^)]*\\b${type}\\s*[,)].*\\{$`).test(line) ? say("valueType", { n, name: type }) : null;
    }
  }
};

const unknown: Rule = (place, _codes, { code, message }) => (code.startsWith("compiler.err.cant.resolve") ? unknownSlip(message, place) : null);
const alone: Rule = (place) => wordAlone(place);

/** The line of a } that closes nothing, in a program of plain lines (the game puts the class around it, so Java complains further down); else 0. */
function extraBrace(all: string): number {
  if (/\bclass\s+\w/.test(all)) return 0;
  let depth = 0;
  for (let i = 0; i < all.length; i += 1) {
    if (all[i] === "{") depth += 1;
    if (all[i] === "}") depth -= 1;
    if (depth < 0) return all.slice(0, i).split("\n").length;
  }
  return 0;
}

/** The line of a catch whose try is still open: no } stands before it; else 0. */
function openTry(all: string): number {
  for (const match of all.matchAll(/\bcatch\s*\(/g)) if (!/\}\s*$/.test(all.slice(0, match.index)) && /\btry\b/.test(all.slice(0, match.index))) return all.slice(0, match.index).split("\n").length;
  return 0;
}

/** The player's if, for, while or else line that opens no block although one is closed: with more } than {, that is the missing one. */
function noOpenBrace(all: string, typed: ReadonlySet<number>): number {
  if (all.split("}").length <= all.split("{").length) return 0;
  const rows = all.split("\n");
  return [...typed].find((n) => /^(?:\}?\s*else\s+)?(?:if|for|while)\s*\(.*\)$|^\}?\s*else$/.test(rows[n - 1]?.trim() ?? "") && !(rows[n]?.trim() ?? "").startsWith("{")) ?? 0;
}

/** A text that never ends hides the rest of its line: its shape says nothing. */
const OPEN_TEXT = ["compiler.err.empty.char.lit", "compiler.err.unclosed.char.lit", "compiler.err.unclosed.str.lit"] as const;
/** The rules in order: what the line itself shows comes before what javac says about it. */
const RULES: readonly Rule[] = [bossyCall, (place, codes) => (OPEN_TEXT.some((code) => codes.has(code)) ? null : shapeSlip(place)), storeForCompare, alone, byCode, unknown];

export function refusedSlip(diagnostics: readonly Diagnostic[], files: readonly CodeFile[], start: readonly CodeFile[]): Slip | null {
  const placed = diagnostics.filter((each) => each.file !== null && each.line > 0);
  if (placed.length === 0 && diagnostics.some((each) => each.code === "compiler.crash")) {
    for (const file of files) {
      const caught = openTry(bareCode(file.content));
      if (caught > 0) return { text: say("tryOpen", { n: caught }), file: file.name, line: caught };
    }
  }
  const first = firstMistake(diagnostics);
  if (first === undefined || first.file === null) return null;
  // A line that is legal Java can still be the cause: the ; right after an if makes the else further down an orphan.
  const legal = legalSlip(files, start);
  if (legal !== null && (legal.name === "semicolon" || legal.name === "constructorType")) return legal.slip;
  const end = placed.find((each) => each.code === "compiler.err.premature.eof");
  if (end !== undefined && end !== first && end.file !== null) return { text: "The code ends too soon: a } is missing", file: end.file, line: end.line };
  const file = files.find((each) => each.name === first.file);
  if (file === undefined) return null;
  const all = bareCode(file.content);
  const caught = openTry(all);
  if (caught > 0) return { text: say("tryOpen", { n: caught }), file: file.name, line: caught };
  // "FileNotFoundException is never thrown": the Scanner was made from the name, not from a File. javac points at the catch.
  const made = first.code === "compiler.err.except.never.thrown.in.try" ? /\bnew\s+Scanner\s*\(\s*("[^"\n]*"|[A-Za-z_]\w*)\s*\)/.exec(file.content.split("\n").slice(0, first.line).join("\n")) : null;
  if (made !== null) {
    const n = file.content.slice(0, made.index).split("\n").length;
    return { text: say("fileText", { n, right: made[1] }), file: file.name, line: n };
  }
  const unopened = noOpenBrace(all, typedLines(file.content, start.find((each) => each.name === file.name)?.content ?? ""));
  if (unopened > 0) return { text: say("braceOpen", { n: unopened }), file: file.name, line: unopened };
  const extra = first.code === "compiler.err.else.without.if" ? 0 : extraBrace(all);
  if (extra > 0) return { text: say("braceExtra", { n: extra }), file: file.name, line: extra };
  const line = all.split("\n")[first.line - 1]?.trim();
  const text = file.content.split("\n")[first.line - 1]?.trim();
  if (line === undefined || text === undefined) return null;
  const codes = new Set(placed.filter((each) => each.file === first.file && each.line === first.line).map((each) => each.code));
  for (const rule of RULES) {
    const said = rule({ n: first.line, text, line, all, file, files }, codes, first);
    if (said !== null) return { text: said, file: first.file, line: first.line };
  }
  return null;
}
