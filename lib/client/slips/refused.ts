/**
 * A program that Java refuses: the sentence for the natural slips, from the line and javac's own codes (the forms of JDK 17, each
 * seen on 2026-12-24). javac often complains about a side effect: for "a or b" it misses a ), for "=<" it wants a boolean. The
 * rules look at the line first, then at the code. Null: no rule can prove its sentence, runNote.ts has the general words.
 */
import type { Diagnostic } from "@/lib/runner/contract";
import { bareCode, madeIn, methodAt, methodsIn, type CodeFile } from "./code";
import { legalSlip } from "./legal";
import { say, type Slip } from "./sentences";
import { typeWords, unknownSlip, wordAlone, type Place } from "./unknown";

/** The words of a task typed where a sign belongs, and the sign. */
const WORD_SIGNS: Readonly<Record<string, string>> = {
  or: "||", and: "&&", bigger: ">", larger: ">", greater: ">", more: ">", over: ">", above: ">", smaller: "<", less: "<", fewer: "<", lower: "<", under: "<", below: "<",
  is: "==", equals: "==", equal: "==", mod: "%", times: "*", plus: "+", minus: "-",
};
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

/** a =< 3   total + = 2   a bigger 3   int int digit   half(3));   {1, 2} {3, 4} */
const signs: Rule = ({ n, line, all }) => {
  const swapped = /=<|=>/.exec(line);
  if (swapped !== null) return say("sign", { n, typed: swapped[0], right: swapped[0] === "=<" ? "<=" : ">=" });
  const split = /([+\-*/%!<>=]) +=(?!=)/.exec(line);
  if (split !== null) return say("splitSign", { n, right: `${split[1]}=` });
  const word = /[\w)\]"']\s+([A-Za-z]+)\s+(?:than\s+|to\s+)?[\w("'!-]/g;
  for (const match of line.matchAll(word)) {
    const sign = own(WORD_SIGNS, match[1].toLowerCase());
    if (sign !== undefined) return say("word", { n, word: match[1], right: sign });
  }
  const twice = /^(?:(?:public|private|static|final)\s+)*(int|double|boolean|String|char|long|Crop|Tile)\s+\1\s+\w/.exec(line);
  if (twice !== null) return say("twice", { n, type: twice[1] });
  const count = (sign: string, code: string): number => code.split(sign).length - 1;
  if (count(")", line) > count("(", line) && count(")", all) > count("(", all)) return say("tooMany", { n });
  return /\}\s*\{/.test(line) && /=|\bnew\b|^\{/.test(line) ? say("comma", { n }) : null;
};

/** if (a = 1)   return level = 3; */
const storeForCompare: Rule = ({ n, line }, _codes, first) => {
  if (!/cannot be converted to boolean$/.test(first.message.split("\n", 1)[0])) return null;
  return /(?:\b(?:if|while)\s*\(|\breturn\b)[^;]*(?<![=!<>+\-*/%])=(?!=)/.test(line) ? say("store", { n }) : null;
};

/** What javac's code names and the line does not have to prove. */
const byCode: Rule = ({ n, line, text, all, files }, codes, { code, message }) => {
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
      return files.some((file) => methodsIn(bareCode(file.content)).some((method) => method.name === symbol[2])) ? say("notStatic", { n, name: symbol[2] }) : null;
    }
    case "compiler.err.method.does.not.override.superclass":
      return say("override", { n });
    case "compiler.err.invalid.meth.decl.ret.type.req": {
      const name = /([A-Za-z_]\w*)\s*\(/.exec(line)?.[1];
      return name === undefined ? null : say("resultType", { n, name });
    }
    case "compiler.err.prob.found.req": {
      const crop = /String cannot be converted to (?:\w+\.)*Crop$/.test(head) ? /"([A-Za-z]+)"/.exec(text)?.[1].toUpperCase() : undefined;
      return crop !== undefined && CROPS.has(crop) ? say("quotes", { n, right: `Crop.${crop}` }) : null;
    }
    case "compiler.err.operator.cant.be.applied.1": {
      const types = [...message.matchAll(/^\s*(?:first|second) type:\s*(\S+)/gm)].map((match) => match[1]);
      if (types.includes("<nulltype>") && types.some((type) => /^(?:int|double|long|boolean|char)$/.test(type))) return say("nullNumber", { n });
      const letter = types.includes("char") && types.includes("java.lang.String") ? /"([^"\\])"/.exec(text)?.[1] : undefined;
      return letter === undefined ? null : say("letter", { n, right: `'${letter}'` });
    }
    case "compiler.err.cant.deref":
      return /^(?:int|double|long) cannot be dereferenced$/.test(head) ? say("noDot", { n }) : null;
    case "compiler.err.expected2": {
      const name = /\bnew\s+([A-Z]\w*)\s*[;,)]/.exec(line)?.[1];
      return name === undefined ? null : say("makeBrackets", { n, name });
    }
    case "compiler.err.expected4":
      return /^\}/.test(line) || line === "" || !/\bclass\s+\w/.test(all) ? null : say("outside", { n });
    case "compiler.err.not.stmt": {
      const method = methodAt(all, n);
      return method !== null && method.type !== "void" && /[=!<>]=|[<>+\-*/%]/.test(line) && !/[^=!<>]=[^=]/.test(line) ? say("giveBack", { n }) : null;
    }
    case "compiler.err.missing.ret.stmt": {
      const method = methodsIn(all).find((each) => each.last === n);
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

/** The rules in order: what the line itself shows comes before what javac says about it. */
const RULES: readonly Rule[] = [bossyCall, signs, storeForCompare, alone, byCode, unknown];

export function refusedSlip(diagnostics: readonly Diagnostic[], files: readonly CodeFile[], start: readonly CodeFile[]): Slip | null {
  const placed = diagnostics.filter((each) => each.file !== null && each.line > 0);
  const first = placed[0];
  if (first === undefined || first.file === null) return null;
  // A line that is legal Java can still be the cause: the ; right after an if makes the else further down an orphan.
  const legal = legalSlip(files, start);
  if (legal !== null && (legal.name === "semicolon" || legal.name === "constructorType")) return legal.slip;
  const end = placed.find((each) => each.code === "compiler.err.premature.eof");
  if (end !== undefined && end !== first && end.file !== null) return { text: "The code ends too soon: a } is missing", file: end.file, line: end.line };
  const file = files.find((each) => each.name === first.file);
  if (file === undefined) return null;
  const all = bareCode(file.content);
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
