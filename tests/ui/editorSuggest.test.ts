import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { conceptOfTask, gameOrder } from "@/lib/editor/metCards";
import { MAX_SUGGESTIONS, buildSource, contextAt, insideCommentOrString, suggest, type CardLike, type SuggestSource } from "@/lib/editor/suggest";

const CARD_DIR = join(process.cwd(), "lib/ui/cards");
const cardsByConcept = new Map<string, CardLike>();
for (const file of readdirSync(CARD_DIR).filter((name) => name.endsWith(".json"))) {
  for (const card of JSON.parse(readFileSync(join(CARD_DIR, file), "utf8")) as Array<{ topic?: string; code: string[]; parts: CardLike["parts"] }>) {
    if (card.topic !== undefined && /^[A-Z]\d/.test(card.topic)) cardsByConcept.set(card.topic, card);
  }
}
const order = gameOrder();
const sourceUpTo = (index: number, given: string[] = []): SuggestSource => buildSource({ cards: order.slice(0, index + 1).flatMap((entry) => cardsByConcept.get(entry.concept) ?? []), given });
const names = (source: SuggestSource): Set<string> => new Set([...source.words, ...[...source.members.values()].flatMap((byName) => [...byName.keys()])]);
const ask = (source: SuggestSource, before: string, full = before): string[] => suggest(source, before, full).items.map((item) => item.name);

describe("names the player has met", () => {
  it("covers the catalog: the game order has the lessons and the cards are found", () => {
    expect(order.length).toBeGreaterThanOrEqual(100);
    expect(cardsByConcept.size).toBeGreaterThanOrEqual(100);
  });
  it("no name from a later lesson, for every topic of the game", () => {
    // The independent check: the first lesson whose card code writes the name.
    const firstSeen = new Map<string, number>();
    order.forEach((entry, at) => {
      const card = cardsByConcept.get(entry.concept);
      if (card === undefined) return;
      for (const name of names(buildSource({ cards: [card], given: [] }))) if (!firstSeen.has(name)) firstSeen.set(name, at);
    });
    order.forEach((_, at) => {
      for (const name of names(sourceUpTo(at))) expect(firstSeen.get(name), `${name} at lesson ${at}`).toBeLessThanOrEqual(at);
    });
  });
  it("the first lessons know only the first lessons' words", () => {
    const first = order.findIndex((entry) => cardsByConcept.has(entry.concept));
    const early = names(sourceUpTo(first));
    const later = names(sourceUpTo(order.length - 1));
    expect(later.size).toBeGreaterThan(early.size);
    expect([...later].filter((name) => !early.has(name)).length).toBeGreaterThan(5);
  });
  it("a name in the code the task hands over counts as met", () => {
    const source = sourceUpTo(0, ["drone.moveEast();\nfarm.width();"]);
    expect(ask(source, "drone.move")).toEqual(["moveEast"]);
    expect(ask(source, "farm.wi")).toEqual(["width"]);
  });
  it("a task id belongs to its concept", () => {
    expect(conceptOfTask("B2.3.1/fix")).toBe("B2.3.1");
    expect(conceptOfTask("sum-the-row")).toBe("B2.3.3");
  });
});

describe("the list", () => {
  const source = buildSource({
    cards: [{ code: ["drone.plant(Crop.WHEAT);", "if (drone.scan().moisture() < 30) {", "    drone.moveEast();", "}", "int total = farm.width();"], parts: [{ part: "drone.moveEast();", say: "Moves Bossy 1 tile east." }] }],
    given: [],
  });
  it("opens after a dot with every name that receiver showed, at most 6", () => {
    expect(ask(source, "drone.").sort()).toEqual(["moveEast", "plant", "scan"]);
    expect(ask(source, "drone.sc")).toEqual(["scan"]);
    expect(ask(source, "drone.scan().")).toEqual(["moisture"]);
    expect(MAX_SUGGESTIONS).toBe(6);
  });
  it("opens after 2 letters of a word, never after 1", () => {
    expect(ask(source, "i")).toEqual([]);
    expect(ask(source, "in")).toEqual(["int"]);
    expect(ask(source, "dro")).toEqual(["drone"]);
    expect(ask(source, "    Cr")).toEqual(["Crop"]);
  });
  it("offers the player's own variables", () => {
    expect(ask(source, "int apples = 3;\napp", "int apples = 3;\napp")).toEqual(["apples"]);
    expect(ask(source, "int fruitCount = 1;\nfru", "int fruitCount = 1;\nfru")).toEqual(["fruitCount"]);
    // the word being typed is not its own declaration
    expect(ask(source, "int tot", "int tot")).not.toContain("tot");
  });
  it("brings () for a command that takes nothing and a caret inside for one that takes a value", () => {
    expect(suggest(source, "drone.moveE", "drone.moveE").items[0]).toMatchObject({ insert: "moveEast()", snippet: false, say: "Moves Bossy 1 tile east." });
    expect(suggest(source, "drone.pla", "drone.pla").items[0]).toMatchObject({ insert: "plant($0)", snippet: true });
  });
  it("a fully typed first entry adds nothing, so Enter makes a new line", () => {
    expect(suggest(source, "drone.moveEast", "drone.moveEast").items[0]).toMatchObject({ name: "moveEast", insert: "moveEast" });
  });
  it("never a name from a lesson not met, and never an unknown receiver's members", () => {
    expect(ask(source, "drone.harvest")).toEqual([]);
    expect(ask(source, "banana.")).toEqual([]);
    expect(ask(source, "drone.move")).not.toContain("moveWest");
  });
  it("is quiet in a comment and in a text in quotes", () => {
    expect(ask(source, "// drone.mo")).toEqual([]);
    expect(ask(source, 'String s = "drone.mo')).toEqual([]);
    expect(ask(source, "/* drone.mo")).toEqual([]);
    expect(ask(source, "x = 1; // done\ndrone.mo")).toEqual(["moveEast"]);
    expect(insideCommentOrString('say("hi"); dr')).toBe(false);
    expect(contextAt("drone.")).toEqual({ kind: "member", receiver: "drone", prefix: "" });
    expect(contextAt("3.5")).toBeNull();
  });
  it("gives a line of help only when the cards say one", () => {
    expect(suggest(source, "drone.sc", "drone.sc").items[0]?.say).toBeNull();
  });
});

describe("the database editor", () => {
  const sql = buildSource({ language: "sql", cards: [{ code: ["SELECT name FROM patch WHERE acres > 10;"], parts: [] }], given: [], sqlWords: new Set(["SELECT", "FROM", "WHERE", "JOIN"]), extra: ["patch", "acres", "name"] });
  it("offers the SQL words met and the task's tables and columns, not words from later", () => {
    expect(ask(sql, "SEL")).toEqual(["SELECT"]);
    expect(ask(sql, "SELECT ac")).toEqual(["acres"]);
    expect(ask(sql, "SELECT * FROM pa")).toEqual(["patch"]);
    expect(ask(sql, "JO")).toEqual([]);
  });
  it("is quiet in a comment and a text", () => {
    expect(ask(sql, "-- SEL")).toEqual([]);
    expect(ask(sql, "WHERE name = 'ac")).toEqual([]);
  });
});

describe("the line of help beside a name", () => {
  const card: CardLike = { code: ["drone.plant(Crop.WHEAT);", "for (int x = 0; x < 3; x++) {", "    drone.moveEast();", "}"], parts: [{ part: "drone.moveEast()", say: "Moves Bossy 1 tile east, to the right. Every moveEast line is 1 more tile." }] };
  const lines = new Map([["drone.plant", "Puts a crop into the soil on Bossy's tile."], ["drone.moveEast", "Moves Bossy 1 tile east."], ["drone.x", "The column Bossy stands in."], ["drone.water", "Not met yet."]]);
  it("is the short line of the Java words list, else the card's; a loop's own x gets no line about Bossy's column", () => {
    const source = buildSource({ cards: [card], given: [], lines });
    expect(source.says.get("plant")).toBe("Puts a crop into the soil on Bossy's tile.");
    expect(source.says.get("moveEast")).toBe("Moves Bossy 1 tile east.");
    expect(source.says.has("x")).toBe(false);
    expect(source.says.has("water")).toBe(false);
    expect(buildSource({ cards: [card], given: [] }).says.get("moveEast")).toContain("Every moveEast line");
  });
});

