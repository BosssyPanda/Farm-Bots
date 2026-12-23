// @vitest-environment node
// "Java words" (order java-words): the list of words the cards teach, who knows which, and the search.
import { describe, expect, it } from "vitest";
import { WORD_GROUPS, allWords, searchWords, wordsFor } from "@/lib/ui/javaWords";
import { createEmptySave } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";

const NOW = Date.UTC(2026, 11, 23, 8, 0, 0);
const base = (): Save => createEmptySave("words", NOW);
const doneStep = (save: Save, id: string): Save => ({ ...save, steps: { ...save.steps, records: { ...save.steps.records, [id]: { done: true, solvedOnTry: 1, xpPaid: 5, answerShown: false, skipped: null } } } });

describe("the words", () => {
  it("has no word twice, an example and a topic for each, and a line of at most 12 plain words", () => {
    const all = allWords();
    expect(new Set(all.map((w) => w.word)).size).toBe(all.length);
    for (const w of all) {
      expect(w.example.length).toBeGreaterThan(0);
      expect(w.topic).toMatch(/^[AB]\d/);
      expect(w.line.split(/\s+/).length).toBeLessThanOrEqual(12);
      expect(w.marks.length).toBeGreaterThan(0);
      for (const [from, to] of w.marks) expect(w.example.slice(from, to).length).toBeGreaterThan(0);
    }
    expect(all.length).toBeGreaterThanOrEqual(90);
  });

  it("holds each group at 3 to 14 words", () => {
    const all = allWords();
    for (const group of WORD_GROUPS) {
      const count = all.filter((w) => w.group === group.id).length;
      expect(count, group.name).toBeGreaterThanOrEqual(3);
      expect(count, group.name).toBeLessThanOrEqual(14);
    }
  });

  it("marks the word itself in the example", () => {
    const find = (word: string) => allWords().find((w) => w.word === word);
    const forWord = find("for");
    expect(forWord).toBeDefined();
    const [from, to] = forWord?.marks[0] ?? [0, 0];
    expect(forWord?.example.slice(from, to)).toBe("for");
  });
});

describe("what a player knows", () => {
  it("shows no word to a new player, only the count of words that wait", () => {
    const { known, waiting } = wordsFor(base());
    expect(known).toEqual([]);
    expect(waiting).toBe(allWords().length);
  });

  it("shows the words of a topic once its first step is done, and never the later ones", () => {
    const save = doneStep(base(), "B2.3.3/watch");
    const { known, waiting } = wordsFor(save);
    expect(known.map((w) => w.word)).toContain("for");
    expect(known.every((w) => w.topic === "B2.3.3")).toBe(true);
    expect(waiting).toBe(allWords().length - known.length);
    expect(known.map((w) => w.word)).not.toContain("while");
  });
});

describe("the order the game teaches", () => {
  it("gives drone.moveEast, drone.plant and Crop to the first lesson (B2.3.1), not to a later syllabus number", () => {
    const { known } = wordsFor(doneStep(base(), "B2.3.1/watch"));
    const names = known.map((w) => w.word);
    expect(names).toEqual(expect.arrayContaining(["drone.moveEast", "drone.plant", "Crop"]));
    expect(known.every((w) => w.topic === "B2.3.1")).toBe(true);
  });
});

describe("search", () => {
  it("finds a word by its name, its line and plain English", () => {
    const all = allWords();
    expect(searchWords(all, "for")[0]?.word).toBe("for");
    expect(searchWords(all, "repeat").map((w) => w.word)).toEqual(expect.arrayContaining(["for", "while"]));
    expect(searchWords(all, "remainder")[0]?.word).toBe("%");
    expect(searchWords(all, "zzzz")).toEqual([]);
    expect(searchWords(all, "")).toBe(all);
  });
});
