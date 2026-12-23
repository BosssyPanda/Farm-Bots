/*
 * The one rule that decides whether a typed word is a small typo of a known word (owner pick "1 Bossy fixes it", 2026-12-23;
 * rules in the autocorrect RULES.md, 2 and 6). Pure: no React, no I/O. Used by the Fill blanks and by the database screens.
 *   - 1 edit when the known word has up to 5 letters, 2 edits when it has 6 or more; an edit is a wrong, missing, extra or
 *     swapped letter. A typed word under 3 letters is only ever repaired for its capitals.
 *   - A wrong capital letter costs half an edit. Two words within half an edit of the best one: ask. Three or more: nothing.
 */
export type WordDecision =
  | { readonly kind: "fix"; readonly to: string }
  | { readonly kind: "ask"; readonly options: readonly [string, string] }
  | { readonly kind: "none" };

/** The edits a word of this length may be away from what was typed. */
export function editLimit(target: string): number {
  return target.length <= 5 ? 1 : 2;
}

/** Edit distance between two words with a swap of 2 neighbours as 1 edit (capitals compared as they are). */
export function editDistance(a: string, b: string): number {
  const rows: number[][] = [];
  for (let i = 0; i <= a.length; i += 1) {
    rows.push(new Array<number>(b.length + 1).fill(0));
    rows[i]![0] = i;
  }
  for (let j = 0; j <= b.length; j += 1) rows[0]![j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      let best = Math.min(rows[i - 1]![j]! + 1, rows[i]![j - 1]! + 1, rows[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) best = Math.min(best, rows[i - 2]![j - 2]! + 1);
      rows[i]![j] = best;
    }
  }
  return rows[a.length]![b.length]!;
}

/** The words in `candidates` that `typed` may be a typo of, best first, each with its cost in edits (a wrong capital letter counts half). */
export function nearWords(typed: string, candidates: Iterable<string>): { word: string; cost: number }[] {
  const lower = typed.toLowerCase();
  const seen = new Set<string>();
  const out: { word: string; cost: number }[] = [];
  for (const word of candidates) {
    if (seen.has(word)) continue;
    seen.add(word);
    if (word === typed) continue;
    const edits = editDistance(lower, word.toLowerCase());
    if (typed.length < 3 ? edits !== 0 : edits > editLimit(word)) continue;
    out.push({ word, cost: edits + (casesDiffer(typed, word) ? 0.5 : 0) });
  }
  return out.sort((a, b) => a.cost - b.cost || a.word.localeCompare(b.word));
}

/** True when some letter that both words share by position holds a different capital (the word as a whole is not the same). */
function casesDiffer(typed: string, word: string): boolean {
  if (typed.toLowerCase() === word.toLowerCase()) return typed !== word;
  // different spelling: compare the capitals of the letters that line up from the start
  const n = Math.min(typed.length, word.length);
  for (let i = 0; i < n; i += 1) if (typed[i] !== word[i] && typed[i]!.toLowerCase() === word[i]!.toLowerCase()) return true;
  return false;
}

/** The decision for one typed word. The caller has already ruled out a typed word that is itself known. */
export function decideWord(typed: string, candidates: Iterable<string>): WordDecision {
  const near = nearWords(typed, candidates);
  const best = near[0];
  if (best === undefined) return { kind: "none" };
  const group = near.filter((entry) => entry.cost - best.cost <= 0.5);
  if (group.length === 1) return { kind: "fix", to: best.word };
  if (group.length === 2) return { kind: "ask", options: [group[0]!.word, group[1]!.word] };
  return { kind: "none" };
}
