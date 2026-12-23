import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cardsFromRaw, type ExplainCard, type RawCard } from "@/lib/ui/explainCards";
import { islandCards } from "@/lib/ui/islandCards";
import { charParts, codeSize, groupOf, layoutGroup, placeMarks, wiresOf } from "@/lib/ui/explainLayout";

const HOME_FARM_CONCEPTS = ["B1.1.1", "B1.1.2", "B1.1.3", "B1.1.4", "B2.1.1", "B2.1.2", "B2.1.3", "B2.1.4", "B2.3.1", "B2.3.2", "B2.3.3", "B2.3.4"];
const CARD_DIR = join(process.cwd(), "lib/ui/cards");
const ISLAND_FILES = readdirSync(CARD_DIR).filter((name) => name.endsWith(".json")).sort();
/** Every card of every island's data file, as the island page hands them to the kit. */
const EXPLAIN_CARDS: readonly ExplainCard[] = ISLAND_FILES.flatMap((name) => cardsFromRaw(JSON.parse(readFileSync(join(CARD_DIR, name), "utf8")) as RawCard[]));
/** An own "New code" card (a challenge's or a lesson step's) is found by its challenge id or step id; the 112 others by topic. */
const isOwn = (card: ExplainCard): boolean => card.title === "New code";
const BY_TOPIC = new Map(EXPLAIN_CARDS.filter((card) => !isOwn(card)).map((card) => [card.topic, card]));
const explainCardFor = (topic: string): ExplainCard | null => BY_TOPIC.get(topic) ?? null;

describe("the Bossy explains cards (design.md change 3)", () => {
  it("are 112 topic cards in 9 data files, one per island, each topic once, 2 to 4 parts each, plus 11 own New code cards on Home Farm (1 to 4 parts)", async () => {
    expect(ISLAND_FILES).toHaveLength(9);
    expect(EXPLAIN_CARDS.filter((card) => !isOwn(card))).toHaveLength(112);
    expect(EXPLAIN_CARDS.filter(isOwn)).toHaveLength(11);
    expect(BY_TOPIC.size).toBe(112);
    for (const card of EXPLAIN_CARDS) {
      expect(card.parts.length).toBeGreaterThanOrEqual(isOwn(card) ? 1 : 2);
      expect(card.parts.length).toBeLessThanOrEqual(4);
    }
    const home = await islandCards("home-farm");
    expect(Object.keys(home).filter((key) => HOME_FARM_CONCEPTS.includes(key))).toEqual(HOME_FARM_CONCEPTS);
    expect(Object.keys(home).filter((key) => !HOME_FARM_CONCEPTS.includes(key))).toEqual(["store-the-reading", "split-the-harvest", "valve-check", "threshold-flag", "field-grader", "the-long-rows", "sum-the-row", "sweep-the-field", "harvest-til-done", "count-the-digits", "B2.3.2/tweak"]);
    expect(Object.keys(await islandCards("market-town")).sort()).toEqual(["B2.2.1", "B2.2.2", "B2.4.1", "B2.4.2", "B2.4.3"]);
    expect(explainCardFor("B2.3.3")?.title).toBe("The for loop");
    expect(explainCardFor("B9.9.9")).toBeNull();
  });

  it("hold the approved words: every part is found in its code, the sentences are not empty and carry no stray spaces", () => {
    for (const card of EXPLAIN_CARDS) {
      expect(card.title.trim()).toBe(card.title);
      for (const part of card.parts) {
        expect(part.say.trim()).toBe(part.say);
        expect(part.say.length).toBeGreaterThan(5);
        if (part.marks.length === 1 && !isOwn(card)) expect(card.code[part.marks[0]?.line ?? 0]?.slice(part.marks[0]?.from, part.marks[0]?.to)).toBe(part.part);
      }
    }
  });

  it("may open with 1 or 2 plain sentences that say what this is: short, whole, nothing in code marks", () => {
    for (const card of EXPLAIN_CARDS) {
      if (card.intro === null) continue;
      expect(card.intro, card.topic).toBe(card.intro.trim());
      expect(card.intro.length, card.topic).toBeLessThanOrEqual(170);
      expect(card.intro, card.topic).toMatch(/^[A-Z0-9"].*[.!]$/);
      expect(card.intro, card.topic).not.toMatch(/`|\bI\b/);
      expect(card.intro.split(/[.!] /).length, card.topic).toBeLessThanOrEqual(3);
    }
  });

  it("choose by hand the place of a part that stands twice in the code", () => {
    const place = (topic: string, name: string) => {
      const card = explainCardFor(topic);
      return card?.parts.find((part) => part.part === name)?.marks[0];
    };
    expect(place("B2.2.1", "ArrayList<Integer>")).toEqual({ line: 0, from: 0, to: 18 });
    expect(place("A1.3.6", "target")).toEqual({ line: 0, from: 4, to: 10 });
    expect(place("A4.3.3", "actual")).toEqual({ line: 0, from: 6, to: 12 });
    expect(place("A4.3.3", "predicted")).toEqual({ line: 1, from: 6, to: 15 });
    expect(place("A4.3.4", "points")).toEqual({ line: 0, from: 6, to: 12 });
  });

  it("keep the Home Farm shapes: the 3 that are not one stretch of text are a bracket, 3 words and 2 braces", () => {
    const both = explainCardFor("B2.3.1")?.parts[3];
    expect(both?.part).toBe("Both lines");
    expect(both?.marks).toEqual([]);
    expect(both?.bracket).toEqual([0, 1]);
    const chain = explainCardFor("B2.3.2");
    expect(chain?.parts[3]?.marks.map((mark) => chain.code[mark.line]?.slice(mark.from, mark.to))).toEqual(["if", "else if", "else"]);
    const loop = explainCardFor("B2.3.3");
    expect(loop?.parts[3]?.marks.map((mark) => loop.code[mark.line]?.slice(mark.from, mark.to))).toEqual(["{", "}"]);
    expect(chain?.code.length).toBe(7);
    for (const card of EXPLAIN_CARDS) {
      for (const part of card.parts) for (const mark of part.marks) expect(card.code[mark.line]?.slice(mark.from, mark.to)).not.toBe("");
    }
  });

  it("keep the founder's sentences whole", () => {
    expect(explainCardFor("B1.1.1")?.parts[0]?.say).toBe("Asks if the left number is smaller. Equal does not count. The sign > asks if it is bigger.");
    expect(explainCardFor("B2.3.2")?.parts[3]?.say).toBe("Only 1 block runs: the first true test wins, the rest are skipped.");
  });
});

describe("the layout rules", () => {
  it("colours each letter by the innermost part on it", () => {
    const card = explainCardFor("B1.1.1");
    if (card === null) throw new Error("no card");
    const row = charParts(card)[0] ?? [];
    expect(row[card.code[0]?.indexOf("<") ?? 0]).toBe(0);
    expect(row[card.code[0]?.indexOf("30") ?? 0]).toBe(1);
    expect(row[card.code[0]?.indexOf("moisture") ?? 0]).toBe(2);
    expect(row[0]).toBe(-1);
    expect(placeMarks(card).filter((mark) => mark.depth === 1).map((mark) => mark.part)).toEqual([0, 1]);
  });

  it("puts each sentence under the code line its wire starts on, wires left to right, brackets last", () => {
    const card = explainCardFor("B2.3.1");
    if (card === null) throw new Error("no card");
    expect(groupOf(card, 0).map((wire) => wire.part)).toEqual([0]);
    expect(groupOf(card, 1).map((wire) => wire.part)).toEqual([1, 2, 3]);
    const loop = explainCardFor("B2.3.3");
    if (loop === null) throw new Error("no card");
    expect(groupOf(loop, 0).map((wire) => wire.part)).toEqual([0, 1, 2]);
    expect(groupOf(loop, 2).map((wire) => wire.part)).toEqual([3]);
    for (const each of EXPLAIN_CARDS) expect(each.code.flatMap((_, line) => groupOf(each, line))).toHaveLength(each.parts.length);
  });

  it("leaves a nested part's wire where no mark inside it is, or at the end of its underline", () => {
    const card = explainCardFor("B2.3.2");
    if (card === null) throw new Error("no card");
    const wires = wiresOf(card);
    expect(wires[2]?.hook).toBe(true);
    expect(wires[2]?.col).toBeLessThan(wires[2]?.mark?.from ?? 0);
    expect(wires[3]?.mark?.line).toBe(4);
    const edge = wiresOf(explainCardFor("B1.1.1") ?? card)[2];
    expect(edge?.hook).toBe(false);
    expect(edge?.col).toBeLessThan(13);
  });

  it("never lets a slip reach the wire of a slip below it, on any card", () => {
    for (const card of EXPLAIN_CARDS) {
      card.code.forEach((_, line) => {
        const wires = groupOf(card, line);
        const anchors = wires.map((wire) => (wire.mark === null ? null : wire.col * 10));
        for (const width of [300, 352, 480]) {
          const { slips } = layoutGroup(wires, anchors, { width, minSlip: 160 });
          const drops = slips.filter((slip) => slip.dropX !== null);
          drops.forEach((slip, k) => {
            expect(slip.dropX).toBeLessThanOrEqual(slip.width);
            for (const later of drops.slice(k + 1)) expect(later.dropX ?? 0).toBeGreaterThan(slip.width);
          });
        }
      });
    }
  });

  it("shrinks the code only as far as the widest line needs", () => {
    const card = explainCardFor("B1.1.4");
    if (card === null) throw new Error("no card");
    expect(codeSize(card, 700, 17, 12)).toBe(17);
    expect(codeSize(card, 340, 17, 12)).toBeLessThan(17);
    expect(codeSize(card, 100, 17, 12)).toBe(12);
  });
});
