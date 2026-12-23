/**
 * "Java does not know this word": what is really wrong, read from the player's own code. "Check the spelling" is right only for a
 * word that is spelled wrong; most natural slips spell it right and leave something out: the drone. in front, the quotes, the new,
 * the ( ). Every rule answers only when the code proves it; null leaves the word to runNote.ts.
 */
import { classesIn, bareCode, madeIn, methodAt, methodsIn, type CodeFile } from "./code";
import { editDistance } from "../wordRepair";
import { say } from "./sentences";

/** The line of a complaint: `text` as typed, `line` without its notes and the insides of its texts, `all` the whole file the same way. */
export interface Place {
  readonly n: number;
  readonly text: string;
  readonly line: string;
  readonly all: string;
  readonly file: CodeFile;
  readonly files: readonly CodeFile[];
}

type Owner = "drone" | "farm" | "drone.scan()";
const CALLS: Readonly<Record<Owner, readonly string[]>> = {
  drone: ["moveNorth", "moveSouth", "moveEast", "moveWest", "x", "y", "harvest", "scan", "rest", "water", "plant", "move", "watch"],
  farm: ["width", "height", "tick", "prices", "crops", "grid", "tileAt"],
  "drone.scan()": ["ripe", "moisture"],
};
/** The calls of a list and a map, for the variable they need in front. */
const LIST_CALLS: ReadonlySet<string> = new Set(["get", "set", "add", "size", "remove", "contains", "containsKey", "put", "clear"]);
const TEXT_CALLS: ReadonlySet<string> = new Set(["charAt", "indexOf", "substring", "equals", "length", "toUpperCase", "toLowerCase", "isEmpty"]);
const CROPS: ReadonlySet<string> = new Set(["WHEAT", "CORN", "CARROT", "PUMPKIN", "SUNFLOWER", "BERRY", "PETAL", "MELON", "CLOVER", "GOURD"]);
const GATES: ReadonlySet<string> = new Set(["AND", "OR", "NOT", "XOR", "NAND", "NOR", "XNOR"]);
const NUMBERS: readonly string[] = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** Where Java keeps what a program must import. */
const IMPORTS: Readonly<Record<string, string>> = {
  File: "java.io.File", FileWriter: "java.io.FileWriter", FileNotFoundException: "java.io.FileNotFoundException", IOException: "java.io.IOException",
  Scanner: "java.util.Scanner", ArrayList: "java.util.ArrayList", HashMap: "java.util.HashMap", HashSet: "java.util.HashSet", LinkedList: "java.util.LinkedList", Random: "java.util.Random", Arrays: "java.util.Arrays",
};
/** Java's own words a line of code can hold, for one that is misspelled: pblic, rturn, bolean, wile. */
const JAVA: readonly string[] = ["public", "private", "protected", "static", "final", "void", "class", "return", "while", "boolean", "String", "double", "int", "char", "long", "else", "for", "new", "catch", "throw", "import", "extends", "this", "super"];
/** 1 letter wrong, left out or too many, 2 letters swapped, or in a longer word 2 of these. */
const isNear = (name: string, word: string): boolean =>
  name !== word && (editDistance(name, word) <= (word.length > 5 ? 2 : 1) || (name.length === word.length && editDistance(name, word) === 2 && [...name].sort().join("") === [...word].sort().join("")));
const onlyNear = (name: string, words: readonly string[]): string | null => {
  // string for String is a matter of capital letters (runNote.ts).
  if (name.length < 3 || words.some((word) => word.toLowerCase() === name.toLowerCase())) return null;
  const near = [...new Set(words)].filter((word) => isNear(name, word));
  return near.length === 1 ? near[0] : null;
};
export const nearJava = (name: string): string | null => onlyNear(name, JAVA);
/** What each kind of value can do, for a call that is misspelled. */
const CAN: Readonly<Record<string, readonly string[]>> = {
  ArrayList: ["get", "set", "add", "size", "remove", "contains", "indexOf", "clear", "isEmpty"], LinkedList: ["add", "remove", "size", "get", "isEmpty", "contains"],
  HashSet: ["add", "remove", "contains", "size", "isEmpty", "clear"], HashMap: ["put", "get", "containsKey", "remove", "size", "keySet", "values", "isEmpty"],
  String: ["charAt", "indexOf", "substring", "equals", "length", "toUpperCase", "toLowerCase", "isEmpty", "contains"], StringBuilder: ["append", "toString", "reverse", "length", "insert"],
  Scanner: ["nextInt", "nextLine", "nextDouble", "hasNext", "hasNextInt", "hasNextLine", "close", "next"], FileWriter: ["write", "close"],
};
/** Names that start with a capital: crop.WHEAT is a matter of capital letters (runNote.ts). */
const TYPES_KNOWN: ReadonlySet<string> = new Set(["crop", "direction", "math", "system", "integer", "string", "drone", "farm", "tile"]);
const own = <T>(record: Readonly<Record<string, T>>, key: string): T | undefined => (Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined);

/** What a kind of value has in place of the word a beginner tries; {o} is the variable, {a} what stood between the ( ). */
const INSTEAD: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  array: { size: "{o}.length", count: "{o}.length", get: "{o}[{a}]" },
  ArrayList: { length: "{o}.size()", count: "{o}.size()", push: "{o}.add({a})", append: "{o}.add({a})", has: "{o}.contains({a})" },
  HashSet: { length: "{o}.size()", count: "{o}.size()", has: "{o}.contains({a})", get: "{o}.contains({a})", push: "{o}.add({a})" },
  HashMap: { length: "{o}.size()", count: "{o}.size()", has: "{o}.containsKey({a})", contains: "{o}.containsKey({a})" },
  String: { size: "{o}.length()", count: "{o}.length()", get: "{o}.charAt({a})" },
  StringBuilder: { add: "{o}.append({a})", push: "{o}.append({a})", size: "{o}.length()", count: "{o}.length()" },
  PrintStream: { printline: "System.out.println({a})", printLine: "System.out.println({a})", write: "System.out.println({a})", log: "System.out.println({a})" },
};

/** javac's type in the words of the lessons: "java.util.ArrayList<java.lang.Integer>" is an ArrayList. */
export function typeWords(type: string): string {
  const short = type.replace(/\b(?:[a-z]\w*\.)+(?=[A-Z])/g, "").replace(/<.*>/, "");
  if (/\[\]\[\]$/.test(short)) return "an array of arrays";
  if (short.endsWith("[]")) return "an array";
  if (/^(?:int|long|double|float|short|byte)$/.test(short)) return "a number";
  const plain = own({ String: "a text", char: "a letter", boolean: "true or false", Crop: "a crop", Tile: "a tile" }, short);
  return plain ?? `${/^[AEIOU]/.test(short) ? "an" : "a"} ${short}`;
}
const kindOf = (type: string): string => (type.endsWith("[]") ? "array" : type.replace(/\b(?:[a-z]\w*\.)+(?=[A-Z])/g, "").replace(/<.*>/, ""));

/** What stands between the ( ) of `name(...)` on the line as typed; null when there is no such call. */
function argsOf(text: string, name: string): string | null {
  const call = new RegExp(`(?<![\\w])${name}\\s*\\(((?:[^()]|\\([^()]*\\))*)\\)`).exec(text);
  return call === null ? null : call[1].trim();
}

/** Whether a text belongs where the word stands: given to a String, handed to equals, returned by a String method, joined to a text. */
function wantsText({ line, all, n }: Place, name: string): boolean {
  if (new RegExp(`\\bequals\\(\\s*${name}\\s*\\)|"\\s*\\+\\s*${name}\\b|\\b${name}\\s*\\+\\s*"`).test(line)) return true;
  if (new RegExp(`^return\\s+${name}\\s*;`).test(line)) return methodAt(all, n)?.type === "String";
  const given = new RegExp(`^(String\\s+)?([A-Za-z_]\\w*)\\s*(?:=|==|!=)\\s*${name}\\s*;?$`).exec(line);
  if (given !== null) return given[1] !== undefined || madeIn(all).some((made) => made.name === given[2] && made.type === "String");
  const compared = new RegExp(`\\b([A-Za-z_]\\w*)\\s*(?:==|!=)\\s*${name}\\b`).exec(line);
  return compared !== null && madeIn(all).some((made) => made.name === compared[1] && made.type === "String");
}

/** Words that Java knows on some value: one of these in other capital letters is a matter of spelling (runNote.ts). */
const KNOWN_CALLS: readonly string[] = [...Object.values(CALLS).flat(), ...TEXT_CALLS, "size", "add", "get", "set", "remove", "contains", "containsKey", "put", "clear", "nextInt", "hasNext", "write", "close"];

/** The word is right, but the variable in front is of another kind. */
function wrongOwner({ n, text, files }: Place, owner: string, type: string, name: string): string | null {
  const kind = kindOf(type);
  if (KNOWN_CALLS.some((call) => call !== name && call.toLowerCase() === name.toLowerCase())) return null;
  if (kind === "array" && name === "length") return null;
  if (["Drone", "Farm", "Tile"].includes(kind)) {
    // drone.ripe(): a word of the tile. Any other word is a matter of spelling.
    const behind = (Object.keys(CALLS) as Owner[]).find((key) => CALLS[key].includes(name));
    return behind === undefined ? null : say("behind", { n, owner, name, other: behind, right: `${behind}.${name}(${argsOf(text, name) ?? ""})` });
  }
  const right = own(own(INSTEAD, kind) ?? {}, name);
  const words = typeWords(type);
  if (right !== undefined) return say("has", { n, owner, type: words, name, right: right.replace("{o}", owner).replace("{a}", argsOf(text, name) ?? "") });
  if (kind === "array") return say("hasOnly", { n, owner, name });
  // A method of the player's own class with nearly this name.
  const theirs = files.filter((file) => classesIn([file]).has(kind)).flatMap((file) => methodsIn(bareCode(file.content)).map((method) => method.name));
  const near = theirs.find((each) => each !== name && each.toLowerCase() === name.toLowerCase()) ?? onlyNear(name, [...theirs, ...(own(CAN, kind) ?? [])]);
  return near !== null ? say("isIt", { n, name, right: near }) : say("hasNot", { n, owner, type: words, name });
}

/** A name of another class: an attribute or a method that needs its object in front. */
function ofAnotherClass(place: Place, name: string, isCall: boolean): string | null {
  const here = classesIn([place.file]);
  for (const file of place.files) {
    const bare = bareCode(file.content);
    for (const type of classesIn([file]).keys()) {
      if (here.has(type)) continue;
      const known = isCall ? methodsIn(bare).some((method) => method.name === name) : madeIn(bare).some((made) => made.field && made.name === name);
      if (!known) continue;
      const variable = [...madeIn(place.all)].reverse().find((made) => made.type === type && (made.field || (made.line <= place.n && place.n <= made.until)))?.name;
      const isStatic = isCall ? methodsIn(bare).some((method) => method.name === name && method.isStatic) : madeIn(bare).some((made) => made.field && made.name === name && /\bstatic\b/.test(bare.split("\n")[made.line - 1]));
      const behind = `.${name}${isCall ? `(${argsOf(place.text, name) ?? ""})` : ""}`;
      if (isStatic) return say("alone", { n: place.n, name, owner: type, right: `${type}${behind}` });
      // With no such object in sight there is no code to promise.
      return variable === undefined ? say("aloneOther", { n: place.n, name, type }) : say("aloneField", { n: place.n, name, type, right: `${variable}${behind}` });
    }
  }
  return null;
}

/** The variable of the player that fits the word as it stands: a name cut short, a letter off; null for none or several. */
export function nearName({ n, all }: Place, name: string): string | null {
  if (name.length < 2) return null;
  const seen = new Set(madeIn(all).filter((made) => made.field || (made.line <= n && n <= made.until)).map((made) => made.name));
  // Seed for seed is a matter of capital letters (runNote.ts).
  if ([...seen].some((made) => made.toLowerCase() === name.toLowerCase())) return null;
  const near = [...seen].filter((made) => made !== name && ((made.length > 1 && (made.startsWith(name) || name.startsWith(made))) || (name.length > 2 && made.toLowerCase().endsWith(name.toLowerCase())) || (name.length > 3 && editDistance(name, made) <= (name.length > 5 ? 2 : 1))));
  return near.length === 1 ? near[0] : null;
}

function unknownCall(place: Place, name: string, owner: string | null, type: string | null): string | null {
  const { n, text, all, files } = place;
  if (/^(?:elseif|elif|elsif)$/i.test(name)) return say("elseIf", { n, name });
  if (GATES.has(name.toUpperCase())) return say("gates", { n, word: name });
  const args = argsOf(text, name) ?? "";
  if (owner !== null && type !== null) return wrongOwner(place, owner, type, name);
  const java = owner === null ? nearJava(name) : null;
  if (java !== null && /^(?:while|for|catch)$/.test(java)) return say("isIt", { n, name, right: java });
  if (classesIn(files).has(name) || own(IMPORTS, name) !== undefined) return say("make", { n, name, right: `${name}(${args})` });
  const hasDrone = !/\bclass\s+\w/.test(all) || /\bDrone\s+drone\b/.test(all);
  // farm.moisture() is the whole field, an array: moisture()[0], moisture().length.
  const whole = new RegExp(`\\b${name}\\s*\\(\\s*\\)\\s*(?:\\[|\\.length\\b)`).test(place.line);
  const behind = whole ? "farm" : (Object.keys(CALLS) as Owner[]).find((key) => CALLS[key].includes(name));
  // int width = width();: a word of the farm without its owner, not a number with ( ).
  const ours = hasDrone && behind !== undefined && !new RegExp(`\\.\\s*${name}\\s*\\(`).test(place.line);
  const variable = madeIn(all).find((made) => made.name === name);
  if (ours && args === "" && variable !== undefined) return say("alone", { n, name, owner: behind, right: `${behind}.${name}()` });
  if (variable !== undefined) {
    if (variable.type.endsWith("[]")) return say("place", { n, name, right: `${name}[${args}]` });
    if (/^(?:ArrayList|HashMap|LinkedList)\b/.test(variable.type)) return say("aloneList", { n, name, right: `${name}.get(${args})` });
    if (/^(?:int|double|long)$/.test(variable.type)) return say("notPlace", { n, name });
  }
  if (new RegExp(`\\.\\s*${name}\\s*\\(`).test(place.line)) return null;
  if (ours) return say("alone", { n, name, owner: behind, right: `${behind}.${name}(${args})` });
  if (name === "print" || name === "println") return say("alone", { n, name, owner: "System.out", right: `System.out.${name}(${args})` });
  if (["min", "max", "abs", "sqrt", "pow"].includes(name)) return say("alone", { n, name, owner: "Math", right: `Math.${name}(${args})` });
  const kinds = name === "append" ? /^StringBuilder$/ : LIST_CALLS.has(name) ? /^(?:ArrayList|HashMap|HashSet|LinkedList)\b/ : TEXT_CALLS.has(name) ? /^String$/ : null;
  if (kinds !== null) {
    const fit = [...new Set(madeIn(all).filter((made) => kinds.test(made.type) && (made.field || (made.line <= n && n <= made.until))).map((made) => made.name))];
    if (fit.length === 1) return say("alone", { n, name, owner: fit[0], right: `${fit[0]}.${name}(${args})` });
  }
  if (TEXT_CALLS.has(name)) return say("aloneText", { n, name });
  const elsewhere = ofAnotherClass(place, name, true);
  if (elsewhere !== null) return elsewhere;
  const written = methodsIn(all).map((method) => method.name);
  const spelled = [...written, ...KNOWN_CALLS].some((each) => each.toLowerCase() === name.toLowerCase() || editDistance(each, name) <= 2);
  return written.length > 0 && !spelled ? say("noMethod", { n, name }) : null;
}

function unknownName(place: Place, name: string, owner: string | null, type: string | null): string | null {
  const { n, line, all, files } = place;
  const written = NUMBERS.indexOf(name.toLowerCase());
  if (written >= 0) return say("numberWord", { n, name, right: written });
  if (owner !== null && type !== null) {
    // drone.plant.WHEAT;
    if (kindOf(type) === "Drone" && name === "plant") return say("needs", { n, name, right: "plant(Crop.WHEAT)" });
    const isMethod = TEXT_CALLS.has(name) && kindOf(type) === "String" && name !== "length";
    const theirs = files.some((file) => classesIn([file]).has(kindOf(type)) && methodsIn(bareCode(file.content)).some((method) => method.name === name));
    if (isMethod || theirs) return say("brackets", { n, name });
    return own(own(INSTEAD, kindOf(type)) ?? {}, name) !== undefined ? wrongOwner(place, owner, type, name) : null;
  }
  const from = own(IMPORTS, name);
  if (from !== undefined && new RegExp(`\\b${name}\\s*\\.`).test(line) && /\bclass\s+\w/.test(all)) return say("import", { n, name, right: from });
  // A name of the program that is only misspelled, or ended above, comes before "a text needs quotes".
  const asText = wantsText(place, name);
  const spelled = asText ? nearName(place, name) : null;
  const own0 = madeIn(all).some((each) => each.name === name);
  if (asText && !own0 && spelled === null) return say("text", { n, name });
  if (classesIn(files).has(name) && !new RegExp(`\\b${name}\\s*\\.`).test(line)) return say("make", { n, name, right: `${name}( )` });
  // In the method total() a total that is used more than once is a variable of its own: its type is missing, or it is misspelled above.
  const inside = methodAt(all, n);
  const itsOwn = inside?.name === name && (nearName(place, name) !== null || (inside.body.match(new RegExp(`\\b${name}\\b(?!\\s*\\()`, "g")) ?? []).length > 1);
  if (!itsOwn && methodsIn(all).some((method) => method.name === name)) return say(new RegExp(`^${name}\\s*=(?!=)`).test(line) ? "methodName" : "brackets", { n, name });
  const made = madeIn(all).filter((each) => each.name === name && !each.field);
  if (made.some((each) => each.line < n && each.until < n && each.until > each.line && methodAt(all, each.line)?.line === methodAt(all, n)?.line)) return say("ended", { n, name });
  const later = made.find((each) => each.line > n && methodAt(all, each.line)?.line === methodAt(all, n)?.line);
  if (later !== undefined) return say("later", { n, name, made: later.line });
  const near = nearName(place, name);
  // needed = 4 - lowestNeeded; and needed again below: a variable of its own whose type is missing, not lowestNeeded cut short.
  const uses = (inside?.body ?? all).match(new RegExp(`\\b${name}\\b(?!\\s*\\()`, "g"))?.length ?? 0;
  const ownName = near !== null && !isNear(name, near) && uses > 1 && new RegExp(`^${name}\\s*=(?!=)`).test(line);
  if (ownName) return null;
  if (near !== null) return say(new RegExp(`^${name}\\s*=(?!=)`).test(line) ? "near" : "isIt", { n, name, right: near });
  const elsewhere = ofAnotherClass(place, name, false);
  if (elsewhere !== null) return elsewhere;
  // sum = sum + x; or count++; with no sum and no count before it.
  if (new RegExp(`^${name}\\s*(?:=(?!=).*(?<!\\.\\s*)\\b${name}\\b(?!\\s*\\()|[+\\-*/]=|\\+\\+|--)`).test(line)) return say("first", { n, name });
  const java = nearJava(name);
  if (java !== null) return say("isIt", { n, name, right: java });
  // A word of the task that is no name of this program: nothing it could be a misspelling of.
  const names = [...madeIn(all).map((each) => each.name), ...methodsIn(all).map((method) => method.name)];
  const given = new RegExp(`^(?:for\\s*\\(\\s*)?${name}\\s*=(?!=)`).test(line) || CROPS.has(name.toUpperCase()) || TYPES_KNOWN.has(name.toLowerCase());
  return names.length > 0 && !given && !names.some((each) => each.toLowerCase() === name.toLowerCase()) ? say("notHere", { n, name }) : null;
}

/** The sentence for javac's "cannot find symbol", or null when the code does not show what is missing. */
export function unknownSlip(message: string, place: Place): string | null {
  const symbol = /^\s*symbol:\s+(variable|method|class)\s+([A-Za-z_$][\w$]*)/m.exec(message);
  if (symbol === null) return null;
  const [, kind, name] = symbol;
  const at = /^\s*location:\s+variable (\w+) of type (\S.*?)\s*$/m.exec(message);
  const owner = at === null ? null : at[1];
  const type = at === null ? null : at[2];
  if (kind === "method") return unknownCall(place, name, owner, type);
  if (kind === "variable") return unknownName(place, name, owner, type);
  // set leftCount = ...;  a word of the task in front of a line that is right without it.
  const front = new RegExp(`^${name}\\s+([a-z]\\w*)\\s*(?:=(?!=)|\\()`).exec(place.line);
  if (front !== null && /^[a-z]/.test(name) && (madeIn(place.all).some((made) => made.name === front[1] && made.line < place.n) || /\.$/.test(front[1]))) return say("extraWord", { n: place.n, name });
  const from = own(IMPORTS, name);
  if (from !== undefined && !classesIn(place.files).has(name) && /\bclass\s+\w/.test(place.all)) return say("import", { n: place.n, name, right: from });
  // Animl for a class of the program, bolean for a word of Java.
  const right = classesIn(place.files).has(name) ? null : (onlyNear(name, [...classesIn(place.files).keys()]) ?? nearJava(name));
  return right === null ? null : say("isIt", { n: place.n, name, right });
}

/** plant seed;   moveEast;   A word of Bossy without the drone. and without its ( ). */
export function wordAlone({ n, line, text, all }: Place): string | null {
  if (/\bclass\s+\w/.test(all) && !/\bDrone\s+drone\b/.test(all)) return null;
  const word = /^([A-Za-z]+)(?: +([\w."]+))?\s*;?$/.exec(line);
  if (word === null) return null;
  const behind = (Object.keys(CALLS) as Owner[]).find((key) => CALLS[key].includes(word[1]));
  const filled = ["plant", "move", "watch", "tileAt"].includes(word[1]);
  if (behind === undefined || filled !== (word[2] !== undefined)) return null;
  const typed = filled ? (/^[A-Za-z]+ +([^;]+?)\s*;?$/.exec(text.replace(/\s*\/\/.*$/, ""))?.[1] ?? "") : "";
  const value = word[1] === "plant" && CROPS.has(typed.toUpperCase()) ? `Crop.${typed.toUpperCase()}` : typed;
  return say("alone", { n, name: word[1], owner: behind, right: `${behind}.${word[1]}(${value})` });
}
