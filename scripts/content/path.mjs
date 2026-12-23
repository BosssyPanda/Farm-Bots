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
const WATCH_CALL = /\.watch\(\s*"([^"]+)"/;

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
    const read = /\}(?:\.length|\[(\d+)\])/.exec(plain);
    if (read === null) return plain;
    let open = read.index;
    for (let depth = 1; depth > 0 && open > 0;) {
      open -= 1;
      if (plain[open] === "}") depth += 1;
      if (plain[open] === "{") depth -= 1;
    }
    const array = plain.slice(open, read.index + 1);
    const items = itemsOf(array);
    const value = read[1] === undefined ? String(items.length) : items[Number(read[1])];
    if (!array.startsWith("{") || array.includes("\u2026") || value === undefined) return plain;
    plain = plain.slice(0, open) + value + plain.slice(read.index + read[0].length);
  }
}

function ownTag(step) {
  if (step.k === "return" && step.g !== undefined && step.g.length <= LONGEST_VALUE && READABLE.test(step.g)) return `gives back ${step.g}`;
  if (step.t !== undefined) {
    const test = plainTest(step.t.as);
    return test.length <= LONGEST_TEST ? `${test} is ${step.t.a}` : String(step.t.a);
  }
  if (step.v === undefined || step.v.length !== 1) return null;
  const [{ n, to }] = step.v;
  return to.length <= LONGEST_VALUE && READABLE.test(to) ? `${n} = ${to}` : null;
}

/**
 * The trace with the line of each call before the lines of the called method: the engine notes that line only when the call is
 * done, but a player follows the jump from there.
 */
function withCallLines(steps) {
  const out = [];
  let depth = 0;
  steps.forEach((step, at) => {
    const after = at === 0 ? -1 : steps[at - 1].i;
    for (let level = depth; level < step.d; level += 1) {
      const back = steps.slice(at).find((later) => later.d === level);
      if (back !== undefined) out.push({ f: back.f, l: back.l, i: after, entry: true });
    }
    depth = step.d;
    out.push(step);
  });
  return out;
}

/** trace: {steps, more}; run: the envelope's run (its frames); files: [{name, content}]. Null when the trace was cut short. */
export function watchPath(trace, run, files) {
  if (trace === null || trace === undefined || trace.more) return null;
  const steps = withCallLines(trace.steps.filter((step) => step.k !== "end" && step.k !== "stop"));
  const lineText = files.map((file) => file.content.split("\n"));
  const entries = [];
  let frame = -1;
  let watched = null;
  for (const step of steps) {
    const acted = step.i > frame;
    if (acted) watched = null; // the frame shows the watched values itself
    frame = Math.max(frame, step.i);
    let tag = step.entry ? null : ownTag(step);
    const watch = step.entry ? null : WATCH_CALL.exec(lineText[step.f]?.[step.l - 1] ?? "");
    if (watch !== null && !acted) {
      const value = run.frames[frame + 1]?.w?.[watch[1]];
      if (value !== undefined) watched = `${watch[1]} = ${value}`;
      tag = watched;
    }
    // An action's own line is lit by its frame: it comes again only to say what the action gave ("moisture = 20").
    if (acted && tag === null) continue;
    entries.push({ after: frame, line: step.l, file: step.f, tag: tag ?? watched });
  }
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
