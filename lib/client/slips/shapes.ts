/**
 * Slips that the shape of the line shows, whatever javac says about it: it often complains about a side effect ("missing a )" for
 * the word or, "a boolean is needed" for =<). Each rule names the sign or word that is wrong; null when the line has none of them.
 */
import { closeOf, madeIn } from "./code";
import { say } from "./sentences";
import type { Place } from "./unknown";

/** The words of a task typed where a sign belongs, and the sign. */
const WORD_SIGNS: Readonly<Record<string, string>> = {
  or: "||", and: "&&", bigger: ">", larger: ">", greater: ">", more: ">", over: ">", above: ">", smaller: "<", less: "<", fewer: "<", lower: "<", under: "<", below: "<",
  is: "==", equals: "==", equal: "==", mod: "%", times: "*", plus: "+", minus: "-",
};
const TYPES = "int|double|boolean|String|char|long|Crop|Tile";
/** Signs of maths that a keyboard or a copied text may bring, and Java's own. */
const MATHS: Readonly<Record<string, string>> = { "\u2265": ">=", "\u2264": "<=", "\u2260": "!=", "\u00d7": "*", "\u00f7": "/", "\u2212": "-", "\u2013": "-" };
/** A name as an example behind each type. */
const NAMES: Readonly<Record<string, string>> = { int: "count", double: "half", boolean: "done", String: "word", char: "letter", long: "total", Crop: "seed", Tile: "tile" };
const own = <T>(record: Readonly<Record<string, T>>, key: string): T | undefined => (Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined);
const count = (sign: string, code: string): number => code.split(sign).length - 1;

/** The task's own words typed as code: 4 words or more in a row and not one sign of code. */
const SENTENCE = /^[A-Za-z][A-Za-z']*(?:,?\s+[A-Za-z][A-Za-z']*){3,}\s*[.;]?$/;
/** What opens a line of plain words that is Java: private static ArrayList seen;   class Barn extends Shed implements Open */
const DECLARES = new RegExp(`^(?:public|private|protected|static|final|abstract|class|interface|enum|import|package|void|${TYPES})\\b`);
/** The code between ( ) without what stands in ( ) of its own: ((n = in.nextInt()) > 0) stores on purpose. */
function flat(inner: string): string {
  const next = inner.replace(/\([^()]*\)/g, " ");
  return next === inner ? inner : flat(next);
}

/** else, for, if ... then: the words around a block. */
function blockWords({ n, line }: Place): string | null {
  const test = /^(?:\}?\s*else\s+)?(?:if|while)\s*\(/.exec(line);
  if (test !== null) {
    const after = line.slice(closeOf(line, test[0].length - 1) + 1).trim();
    const sign = /^(&&|\|\|)/.exec(after);
    if (sign !== null) return say("oneTest", { n, sign: sign[1] });
    if (/(?<![=!<>+\-*/%])=(?![=<>])/.test(flat(line.slice(test[0].length, closeOf(line, test[0].length - 1))))) return say("store", { n });
  }
  if (/^\}?\s*else\s*\(/.test(line)) return say("elseTest", { n });
  if (/\)\s*then\b/.test(line)) return say("then", { n });
  if (/^for\s*\([^;:]*\)\s*\{?$/.test(line) && !line.includes(",")) return say("forTest", { n });
  return null;
}

/** a =< 3   total + = 2   a bigger 3   Crop seed == Crop.CORN; */
function signs({ n, line }: Place): string | null {
  const swapped = /=<|=>/.exec(line);
  if (swapped !== null) return say("sign", { n, typed: swapped[0], right: swapped[0] === "=<" ? "<=" : ">=" });
  if (/\*\*/.test(line)) return say("power", { n });
  const three = /[=!]==/.exec(line);
  if (three !== null) return say("sign", { n, typed: three[0], right: `${three[0][0]}=` });
  // half(double x) { is the head of a method: only a ( ) of its own can be a cast that went wrong.
  const cast = /\bdouble\s*\(\s*([a-z]\w*)\s*\)|(?:^|[=(,+\-*/%<>!&|?:]|\breturn)\s*\(\s*double\s+([a-z]\w*)\s*\)|(?:\breturn|=)\s*double\s+([a-z]\w*)\b/.exec(line);
  if (cast !== null) return say("cast", { n, right: `(double) ${cast[1] ?? cast[2] ?? cast[3]}` });
  // a <> 3, not new ArrayList<>() and not ArrayList<> list: before the sign stands a value, never a class.
  if (/(?:(?<![\w])(?:[a-z_]\w*|\d+)|[)\]"'])\s*<>\s*[\w("'!-]/.test(line)) return say("sign", { n, typed: "<>", right: "!=" });
  const maths = [...line].find((char) => own(MATHS, char) !== undefined);
  if (maths !== undefined) return say("sign", { n, typed: maths, right: MATHS[maths] });
  const phrase = /\b(at\s+least|at\s+most|not\s+equals?)\b/i.exec(line);
  if (phrase !== null) return say("word", { n, word: phrase[1], right: /least/i.test(phrase[1]) ? ">=" : /most/i.test(phrase[1]) ? "<=" : "!=" });
  const split = /([+\-*/%!<>=]) +=(?!=)/.exec(line);
  // ArrayList<Integer> = new ...: the > closes the < and a name is missing.
  if (split !== null && !(split[1] === ">" && /<[\w\s,<>[\]]*> +=/.test(line))) return say("splitSign", { n, right: `${split[1]}=` });
  if (new RegExp(`^(?:${TYPES}|[A-Z]\\w*)(?:\\[\\])*\\s+[a-z]\\w*\\s*==(?!=)`).test(line)) return say("storeNew", { n });
  for (const match of line.matchAll(/[\w)\]"']\s+([A-Za-z]+)\s+(?:than\s+|to\s+)?[\w("'!-]/g)) {
    const sign = own(WORD_SIGNS, match[1].toLowerCase());
    if (sign !== undefined) return say("word", { n, word: match[1], right: sign });
  }
  return null;
}

/** int int digit   half(3));   {1, 2} {3, 4}   grid[0, 1]   tiles(int rows, int columns); */
function brackets({ n, line, all }: Place): string | null {
  const twice = new RegExp(`^(?:(?:public|private|static|final)\\s+)*(${TYPES})\\s+\\1\\s+\\w`).exec(line);
  if (twice !== null) return say("twice", { n, type: twice[1] });
  const touching = /(?<![\w.])(\d+)(?!(?:[LlFfDd]|[Ee]\d+|[xX][\da-fA-F]+|[bB][01]+)\b)(_*[A-Za-z]\w*)/.exec(line);
  if (touching !== null) return new RegExp(`\\b(?:${TYPES})\\s+${touching[0]}\\b`).test(line) ? say("digitName", { n }) : say("touch", { n, right: `${touching[1]} * ${touching[2]}` });
  const comma = /([A-Za-z_]\w*)\s*\[\s*([^[\],]+?)\s*,\s*([^[\],]+?)\s*\]/.exec(line);
  if (comma !== null) return say("indexComma", { n, right: `${comma[1]}[${comma[2]}][${comma[3]}]` });
  if (!line.endsWith("{")) {
    const call = new RegExp(`([A-Za-z_]\\w*)\\s*\\(((?:[^()]*\\b)?(?:${TYPES})\\s+([a-z]\\w*)[^()]*)\\)`).exec(line);
    if (call !== null && !/^(?:for|catch|if|while)$/.test(call[1]) && madeIn(all).some((made) => made.name === call[3] && made.line < n)) {
      return say("callType", { n, right: `${call[1]}(${call[2].replace(new RegExp(`\\b(?:${TYPES})\\s+(?=[a-z])`, "g"), "").trim()})` });
    }
  }
  if (count(")", line) > count("(", line) && count(")", all) > count("(", all)) return say("tooMany", { n });
  return /\}\s*\{/.test(line) && /=|\bnew\b|^\{/.test(line) ? say("comma", { n }) : null;
}

/** Crop PUMPKIN   Crop,PUMPKIN   plant(Crop)   Crop.PUMPKIN()   Crop = Crop.PUMPKIN; */
function cropWords({ n, line }: Place): string | null {
  // Crop TARGET = ...; makes a name in capitals: there the space is right.
  const apart = /^(?:(?:public|private|protected|static|final)\s+)*Crop\s+[A-Z]\w*\s*[=;,]/.test(line) ? null : /\bCrop(?:\s*,\s*|\s+)([A-Z]{3,})\b/.exec(line);
  if (apart !== null) return say("cropDot", { n, right: `Crop.${apart[1]}` });
  const called = /\bCrop\.([A-Z]{3,})\s*\(/.exec(line);
  if (called !== null) return say("cropCall", { n, right: `Crop.${called[1]}` });
  const nameless = /^(?:(?:private|public|static|final)\s+)*(int|double|boolean|String|char|long|Crop|Tile|ArrayList|HashMap|LinkedList)(?:<[\w\s,<>[\]]*>)?(?:\[\])*\s*=(?!=)/.exec(line);
  if (nameless !== null) return say("noName", { n, type: nameless[1], example: NAMES[nameless[1]] ?? "names" });
  return /[(=]\s*Crop\s*[);]/.test(line) ? say("cropWhich", { n }) : null;
}

export function shapeSlip(place: Place): string | null {
  if (SENTENCE.test(place.text) && !DECLARES.test(place.text)) return say("sentence", { n: place.n });
  return blockWords(place) ?? signs(place) ?? cropWords(place) ?? brackets(place);
}
