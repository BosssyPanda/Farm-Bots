// Heuristic, line-by-line explainer for the player's Strategy code. Not a real
// Java parser — it pattern-matches the beginner constructs this game uses and
// returns a plain-English note per line, so a learner can read what their own
// (or a given) program does. Wording mirrors lib/curriculum.ts.

export interface CodeExplanation {
  code: string;
  note: string;
  indent: number;
}

const DIRECTIONS: Record<string, string> = { east: "east", west: "west", north: "north", south: "south" };

function explainLine(line: string): string {
  const s = line.trim();

  if (s === "" || s === "{") return "";
  if (s === "}") return "end of this block";
  if (s.startsWith("//")) return s.replace(/^\/\/\s?/, "note: ");

  // method headers
  let m = s.match(/^public\s+void\s+run\s*\(/);
  if (m) return "the main method — this runs when you press Run";
  m = s.match(/^(?:public\s+|private\s+|static\s+)*(int|double|boolean|String|void|char)(\[\])?\s+(\w+)\s*\(([^)]*)\)\s*\{?$/);
  if (m && s.includes("(")) return `your helper method "${m[3]}" — takes (${m[4] || "nothing"}) and gives back ${m[1] === "void" ? "nothing" : "a " + m[1]}`;

  // control flow
  m = s.match(/^for\s*\(\s*(?:int\s+)?(\w+)\s*=\s*([^;]+);\s*([^;]+);\s*([^)]+)\)/);
  if (m) return `repeat: start ${m[1].trim()} at ${m[2].trim()}, keep going while ${m[3].trim()}, change with ${m[4].trim()}`;
  m = s.match(/^while\s*\(\s*(.+?)\s*\)\s*\{?$/);
  if (m) return `keep repeating while ${m[1]} is true`;
  m = s.match(/^\}?\s*else\s+if\s*\(\s*(.+?)\s*\)\s*\{?$/);
  if (m) return `otherwise, if ${m[1]} …`;
  if (/^\}?\s*else\s*\{?$/.test(s)) return "otherwise (when the if was false) …";
  m = s.match(/^if\s*\(\s*(.+?)\s*\)\s*\{?$/);
  if (m) return `only do the next part when ${m[1]}`;

  // drone actions
  m = s.match(/drone\.move(East|West|North|South)\s*\(/i);
  if (m) return `step the drone ${DIRECTIONS[m[1].toLowerCase()]}`;
  m = s.match(/drone\.move\s*\(\s*Direction\.(\w+)/i);
  if (m) return `move the drone ${m[1].toLowerCase()}`;
  m = s.match(/drone\.plant\s*\(\s*Crop\.(\w+)/i);
  if (m) return `plant ${m[1]} on the current tile`;
  if (/drone\.harvest\s*\(/.test(s)) return "harvest the current tile (if it's ripe)";
  m = s.match(/drone\.watch\s*\(\s*"([^"]+)"/);
  if (m) return `show "${m[1]}" in the Inspector so you can watch it change`;
  m = s.match(/System\.out\.println\s*\(\s*(.+?)\s*\)\s*;?$/);
  if (m) return `print ${m[1]} to the console`;

  // statements
  m = s.match(/^(int|double|boolean|String|char)(\[\])?\s+(\w+)\s*=\s*(.+?);?$/);
  if (m) return `make a ${m[1]}${m[2] ? " array" : ""} called ${m[3]} = ${m[4]}`;
  m = s.match(/^(\w+)\s*\+=\s*(.+?);?$/);
  if (m) return `add ${m[2]} into ${m[1]}`;
  m = s.match(/^(\w+)\s*\+\+\s*;?$/);
  if (m) return `add 1 to ${m[1]}`;
  m = s.match(/^(\w+)\s*--\s*;?$/);
  if (m) return `subtract 1 from ${m[1]}`;
  m = s.match(/^(\w+\[[^\]]+\])\s*=\s*(.+?);?$/);
  if (m) return `set ${m[1]} to ${m[2]} (edit the array in place)`;
  m = s.match(/^(\w+)\s*=\s*(.+?);?$/);
  if (m) return `set ${m[1]} to ${m[2]}`;
  m = s.match(/^return\s+(.+?);?$/);
  if (m) return `hand back ${m[1]}`;
  if (/^break\s*;?$/.test(s)) return "stop the loop early";
  if (/^continue\s*;?$/.test(s)) return "skip to the next loop pass";

  return ""; // no note — the line still shows
}

/** Explain each line of the editable Strategy source. Skips empty notes' lines from clutter. */
export function explainStrategy(source: string): CodeExplanation[] {
  const out: CodeExplanation[] = [];
  for (const rawLine of source.replace(/\t/g, "    ").split("\n")) {
    if (rawLine.trim() === "") continue;
    const indent = rawLine.length - rawLine.trimStart().length;
    out.push({ code: rawLine.trimEnd(), note: explainLine(rawLine), indent });
  }
  return out;
}
