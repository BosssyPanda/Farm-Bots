/**
 * The lines a Watch lights between 2 actions of Bossy. An action (a move, plant, harvest or scan) lights its own line with
 * its frame; the lines in between, such as the for line that is asked again or the if that is false, had no light, and those
 * are the ones a beginner must see. They come from the engine tool's trace, one step per executed line (lib/debug/trace.ts
 * names the fields).
 *
 * A path is a list of [after, line, tag?, file?]: `after` is the index of the frame the line follows (-1: before the first
 * action); `tag` says what the line did, a test with its numbers ("0 < 3 is true"), the value a variable got ("count = 2") or
 * what a method gives back ("gives back 3"), null for nothing to say; `file` is named only in a program of several files.
 */
const LONGEST_TEST = 26;
const LONGEST_VALUE = 16;
/** Values a beginner can read: a number, true or false, a text, a letter, an array, a crop. An object's class name is not one. */
const READABLE = /^(?:-?\d[\d.]*(?:E-?\d+)?|true|false|"[^]*"|'[^]*'|\{[^]*\}|[A-Z][A-Z_]*)$/;
const WATCH_CALL = /\.watch\(\s*"([^"]+)"\s*,\s*(.*)\)\s*;/;

/** The items of "{1, {2, 3}, 4}", split at its own commas. */
function itemsOf(array) {
  const items = [];
  let depth = 0;
  let item = "";
  for (const char of array.slice(1, -1)) {
    if (char === "{") depth += 1;
    if (char === "}") depth -= 1;
    if (char === "," && depth === 0) {
      items.push(item.trim());
      item = "";
    } else item += char;
  }
  return item.trim() === "" ? items : [...items, item.trim()];
}

/**
 * A test in the numbers a player compares: the engine puts whole values in, so "5 < {2, 7, 4}.length" becomes "5 < 3" and
 * "{2, 7, 4}[1] > 3" becomes "7 > 3"; a text's length() and charAt() too. A value the engine cut short stays as it is.
 */
export function plainTest(text) {
  let plain = text.replace(/"([^"\\\u2026]*)"\.length\(\)/g, (all, word) => String(word.length)).replace(/"([^"\\\u2026]*)"\.charAt\((\d+)\)/g, (all, word, at) => (word[at] === undefined ? all : `'${word[at]}'`));
  for (;;) {
    const read = /\}(?:\.length|\[(\d+)(?:\s*([+-])\s*(\d+))?\])/.exec(plain);
    if (read === null) return plain;
    let open = read.index;
    for (let depth = 1; depth > 0 && open > 0;) {
      open -= 1;
      if (plain[open] === "}") depth += 1;
      if (plain[open] === "{") depth -= 1;
    }
    const array = plain.slice(open, read.index + 1);
    const items = itemsOf(array);
    const value = read[1] === undefined ? String(items.length) : items[Number(read[1]) + (read[2] === "-" ? -1 : 1) * Number(read[3] ?? 0)];
    if (!array.startsWith("{") || array.includes("\u2026") || value === undefined) return plain;
    plain = plain.slice(0, open) + value + plain.slice(read.index + read[0].length);
  }
}

/** The value of a short expression from the variables' values: total   3   i + 1   prices[i]   grid[row][col + 1]; undefined for anything else. */
function valueOf(text, vars) {
  const code = text.trim();
  if (/^-?\d+$/.test(code)) return code;
  if (/^\w+$/.test(code)) return vars.get(code);
  const sum = /^(\w+)\s*([+-])\s*(\d+)$/.exec(code);
  if (sum !== null) {
    const from = valueOf(sum[1], vars);
    return /^-?\d+$/.test(from ?? "") ? String(Number(from) + (sum[2] === "-" ? -1 : 1) * Number(sum[3])) : undefined;
  }
  const place = /^(\w+)((?:\[[^[\]]+\])+)$/.exec(code);
  if (place === null) return undefined;
  let value = vars.get(place[1]);
  for (const [, index] of place[2].matchAll(/\[([^[\]]+)\]/g)) {
    const at = valueOf(index, vars);
    if (value === undefined || !value.startsWith("{") || value.includes("\u2026") || at === undefined) return undefined;
    value = itemsOf(value)[Number(at)];
  }
  return value;
}

/** An object in a test stands there as its class's name ("0 < Tractor.fuel()"): no word of the program, and no number. */
const isObject = (word, source) => /[a-z]/.test(word) && !new RegExp(`\\b${word}\\b`).test(source);

/**
 * The engine puts a text's letters into a test without quotes: 0 < CORN.length(), P.equals("P"). Where the program asks a text, its length
 * and its letters become the values a player compares, and the text itself gets its quotes.
 */
function withTexts(as, q, vars) {
  let plain = as;
  for (const [, name, method] of q.matchAll(/(\w+(?:\[[^[\]]+\])?)\.(length|charAt|equals)\(/g)) {
    const text = valueOf(name, vars);
    if (text === undefined || text.includes("\u2026")) continue;
    const at = plain.indexOf(`${text}.${method}(`);
    if (at < 0) continue;
    const rest = plain.slice(at + text.length);
    const letter = /^\.charAt\((\d+)\)/.exec(rest);
    if (method === "length") plain = plain.slice(0, at) + text.length + rest.slice(".length()".length);
    else if (method === "equals") plain = `${plain.slice(0, at)}"${text}"${rest}`;
    else if (letter !== null && text[letter[1]] !== undefined) plain = `${plain.slice(0, at)}'${text[letter[1]]}'${rest.slice(letter[0].length)}`;
  }
  // A text from a list the engine cut short: its quotes are still missing.
  return plain.replace(/(^|[^"\w])(\w[\w ]*)\.equals\(/g, (all, before, word) => (q.includes(`${word}.equals(`) ? all : `${before}"${word}".equals(`));
}

/**
 * A test as the player reads it: with its numbers where every value is one, a method of an object with what it just gave back
 * ("0 < 4"), and where an object or an empty list is left ("Node.next != null") the player's own words ("current.next != null").
 */
function testText({ q, as }, given, vars) {
  let plain = withTexts(plainTest(as), q, vars);
  for (const [method, value] of given) plain = plain.replace(new RegExp(`\\b[A-Z]\\w*\\.${method}\\([^()]*\\)`, "g"), value);
  const words = plain.replace(/"[^"]*"|'[^']*'/g, "").match(/\b[A-Z]\w*/g) ?? [];
  return plain.includes("[]") || words.some((word) => isObject(word, q)) ? q : plain;
}

/** The variable a line gives a value: int count = 0;   this.left = left;   total += x;   i++; */
const SETS = /^(?:(?:final\s+)?[A-Za-z_][\w<>,[\] ]*\s+)?(?:this\.)?([A-Za-z_]\w*)\s*(?:[+\-*/%]?=(?!=)|\+\+|--)/;

function ownTag(step, given, vars, line) {
  if (step.k === "return" && step.g !== undefined && step.g.length <= LONGEST_VALUE && READABLE.test(step.g)) return `gives back ${step.g}`;
  if (step.t !== undefined) {
    const test = testText(step.t, given, vars);
    return test.length <= LONGEST_TEST ? `${test} is ${step.t.a}` : String(step.t.a);
  }
  const values = step.v ?? [];
  const name = SETS.exec(line.trim())?.[1];
  const value = values.find((each) => each.n === name) ?? (values.length === 1 ? values[0] : undefined);
  if (value === undefined) return null;
  const { n, to } = value;
  return to.length <= LONGEST_VALUE && READABLE.test(to) ? `${n} = ${to}` : null;
}

/** A line's code without its texts and notes: a word in them is no call. */
export const codeOf = (line) => (line ?? "").replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/\/\/.*$/, "");

/**
 * How deep each step runs, constructors counted: the engine notes no way in and out of a constructor, so its steps (m "new") stand at
 * the depth of the line that made the object. Here they lie 1 deeper, and what a constructor calls lies deeper again.
 */
function depthsOf(steps, code) {
  const makers = []; // the constructors that run now: {d, f}
  return steps.map((step, at) => {
    while (makers.length > 0 && makers[makers.length - 1].d > step.d) makers.pop();
    const top = makers[makers.length - 1];
    if (step.m === "new") {
      const known = makers.findLastIndex((each) => each.d === step.d && each.f === step.f);
      if (known >= 0) makers.length = known + 1;
      else makers.push({ d: step.d, f: step.f });
    } else if (top !== undefined && top.d === step.d) {
      while (makers.length > 0 && makers[makers.length - 1].d === step.d) makers.pop();
    } else if (top !== undefined && steps[at - 1].m === "new" && steps[at - 1].d === top.d) {
      // A method right after a constructor's step: called by the constructor, or by the line that made the object (new Loader(drone).run()).
      const before = steps[at - 1];
      const back = steps.slice(at).find((later) => later.d === top.d);
      const inside = (before.k === "call" && calls(code(before), step)) || (back !== undefined && back.m === "new" && back.f === top.f);
      if (!inside) while (makers.length > 0 && makers[makers.length - 1].d === top.d) makers.pop();
    }
    return step.d + makers.length;
  });
}

export const calls = (line, step) => (step.m === "new" ? /\bnew\s+[A-Z]\w*\s*[(<]/ : new RegExp(`\\b${step.m}\\s*\\(`)).test(line);

/**
 * The trace with the line of each call before the lines of the called method. The engine notes a call that is a whole statement before
 * it runs, and a value, a test or a new object only when it is there; a player follows the jump from the line in every case. A line is
 * put in only where the engine noted none, never the line after the call: it has not run yet.
 */
export function withCallLines(steps, code) {
  const depths = depthsOf(steps, code);
  const out = [];
  const last = []; // the last step of each level
  const open = []; // the line that called out of each level
  steps.forEach((step, at) => {
    const now = depths[at];
    const before = at === 0 ? 0 : depths[at - 1];
    // Deeper, or a second method of the same line: total(half(3)), fib(n - 1) + fib(n - 2).
    const next = at > 0 && now === before && now > 0 && (steps[at - 1].k === "return" || steps[at - 1].m !== step.m || steps[at - 1].f !== step.f);
    const from = next ? now - 1 : Math.min(before, now);
    for (let level = from; level < now; level += 1) {
      const noted = last[level];
      const callee = level === now - 1 ? step : null;
      let line;
      if (noted !== undefined && noted.k === "call" && !noted.done && callee !== null && calls(code(noted), callee)) line = noted;
      else line = steps.find((later, k) => k >= at && depths[k] === level && !steps.slice(at, k).some((_, j) => depths[at + j] < level));
      if (line === undefined) continue;
      // Noted before it runs: its value is not there yet (drone.watch("position", red.position())).
      if (line === noted) noted.asks = true;
      if (line !== noted || steps[at - 1] !== noted) out.push({ f: line.f, l: line.l, i: at === 0 ? -1 : steps[at - 1].i, entry: true });
      open[level] = line;
    }
    const mark = open[now] !== undefined && open[now].f === step.f && open[now].l === step.l ? { ...step, done: true } : step;
    last.length = now;
    open.length = now;
    last[now] = steps[at];
    if (mark.done) steps[at] = last[now] = mark;
    out.push(steps[at]);
  });
  return out;
}

/** The block { } that opens after `at` in a text: [first, last] character. */
function blockFrom(text, at) {
  const open = text.indexOf("{", at);
  let depth = 0;
  for (let i = open; i >= 0 && i < text.length; i += 1) {
    if (text[i] === "{") depth += 1;
    if (text[i] === "}" && (depth -= 1) === 0) return [open, i];
  }
  return null;
}

/**
 * The trace with the line that failed and its catch line, before the first line of the catch block: the engine notes a line when it is
 * done, and a line that fails never is. Only for a try block of plain lines, where the next line is the one that failed.
 */
function withFailedLines(steps, files) {
  const jumps = files.flatMap((file, f) => {
    const text = file.content.split("\n").map(codeOf).join("\n");
    const lineAt = (at) => text.slice(0, at).split("\n").length;
    return [...text.matchAll(/\btry\s*\{/g)].flatMap((match) => {
      const tried = blockFrom(text, match.index);
      const caught = tried === null ? null : /^\s*catch\s*\([^)]*\)\s*\{/.exec(text.slice(tried[1] + 1));
      if (caught === null || text.slice(tried[0] + 1, tried[1]).includes("{")) return [];
      const start = tried[1] + 1 + caught.index;
      const handled = blockFrom(text, start);
      const rows = text.split("\n");
      const lines = [];
      for (let l = lineAt(tried[0]) + 1; l < lineAt(tried[1]); l += 1) if (rows[l - 1].trim() !== "") lines.push(l);
      return handled === null ? [] : [{ f, lines, last: lineAt(tried[1]), at: lineAt(start + caught[0].search(/\bcatch\b/)), from: lineAt(handled[0]), to: lineAt(handled[1]) }];
    });
  });
  const out = [];
  steps.forEach((step, at) => {
    const jump = jumps.find((each) => each.f === step.f && step.l > each.from && step.l < each.to);
    const before = steps[at - 1];
    const already = jump !== undefined && before !== undefined && before.f === step.f && before.d === step.d && before.l > jump.from && before.l < jump.to;
    if (jump !== undefined && !already) {
      const done = before !== undefined && before.f === step.f && jump.lines.includes(before.l) ? before.l : 0;
      const failed = jump.lines.find((line) => line > done);
      const i = before === undefined ? -1 : before.i;
      if (failed !== undefined) out.push({ f: step.f, l: failed, d: step.d, i, entry: true });
      out.push({ f: step.f, l: jump.at, d: step.d, i, entry: true });
    }
    out.push(step);
  });
  return out;
}

/**
 * The tag of each step, with the values of the moment it runs. For a watch line the frames only know the last value before Bossy's next
 * action, so in a loop without an action ("cycle" 1, 2, 3) it comes from the variable itself, or from what the called method just gave back.
 */
function tagsOf(steps, run, code) {
  const vars = []; // per depth: what each variable holds
  const shown = new Map(); // what each watch showed last
  let given = new Map(); // what the methods since the last test or watch gave back
  let frame = -1;
  const label = (step) => (step.entry || step.asks ? null : WATCH_CALL.exec(code(step, true)));
  const watchTag = (step, at, [, name, asked]) => {
    const method = /^(?:\w+\.)*(\w+)\([^()]*\)$/.exec(asked)?.[1];
    const next = steps.slice(at + 1).findIndex((each) => each.i > frame);
    const again = steps.slice(at + 1, next < 0 ? undefined : at + 1 + next).some((each) => label(each)?.[1] === name);
    const value = valueOf(asked, vars[step.d] ?? new Map()) ?? (method === undefined ? undefined : given.get(method)) ?? (again ? undefined : (run.frames[frame + 1]?.w?.[name] ?? shown.get(name)));
    if (value === undefined) return null;
    // The frames hold numbers, so a double of 6.0 stands there as 6: the same word on both lines.
    const plain = String(value).replace(/^(-?\d+)\.0$/, "$1");
    shown.set(name, plain);
    return `${name} = ${plain}`;
  };
  return steps.map((step, at) => {
    const acted = step.i > frame;
    for (let f = frame + 1; f <= step.i; f += 1) for (const [name, value] of Object.entries(run.frames[f]?.w ?? {})) shown.set(name, value);
    frame = Math.max(frame, step.i);
    if (step.entry) return null;
    vars.length = Math.min(vars.length, step.d + 1);
    if (step.m !== "new") for (const { n, to } of step.v ?? []) (vars[step.d] ??= new Map()).set(n, to);
    if (step.asks) return null;
    const watch = label(step);
    const tag = watch === null ? ownTag(step, given, vars[step.d] ?? new Map(), code(step)) : acted ? null : watchTag(step, at, watch);
    if (step.k === "return" && step.g !== undefined && READABLE.test(step.g)) given.set(step.m, step.g);
    else if (watch !== null || step.t !== undefined) given = new Map();
    return tag;
  });
}

/** trace: {steps, more}; run: the envelope's run (its frames); files: [{name, content}]. Null when the trace was cut short. */
export function watchPath(trace, run, files) {
  if (trace === null || trace === undefined || trace.more) return null;
  const lineText = files.map((file) => file.content.split("\n"));
  /** The code on a step's line, without its texts (or, for a watch line, with them). */
  const code = (step, whole = false) => (whole ? (lineText[step.f]?.[step.l - 1] ?? "") : codeOf(lineText[step.f]?.[step.l - 1]));
  const steps = withFailedLines(withCallLines(trace.steps.filter((step) => step.k !== "end" && step.k !== "stop"), code), files);
  const tags = tagsOf(steps, run, code);
  const entries = [];
  let frame = -1;
  steps.forEach((step, at) => {
    const acted = step.i > frame;
    frame = Math.max(frame, step.i);
    const tag = tags[at];
    // An action's own line is lit by its frame: it comes again only to say what the action gave ("moisture = 20").
    if (!acted || tag !== null) entries.push({ after: frame, line: step.l, file: step.f, tag });
  });
  const path = [];
  for (const entry of entries) {
    const last = path[path.length - 1];
    if (last !== undefined && last.after === entry.after && last.line === entry.line && last.file === entry.file) {
      last.tag = entry.tag ?? last.tag;
      continue;
    }
    path.push(entry);
  }
  return path.map(({ after, line, tag, file }) => {
    if (files.length > 1) return [after, line, tag, files[file].name];
    return tag === null ? [after, line] : [after, line, tag];
  });
}
