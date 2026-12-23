import { describe, expect, it } from "vitest";
import { signsFor } from "@/lib/ui/signs";

const texts = (list: readonly string[], language: "java" | "sql" = "java", options: { fill?: boolean; room?: number } = {}): string[] => signsFor(list, language, options).map((key) => key.text);

describe("signsFor: groups, never a single answer", () => {
  it("always has ; for Java and SQL", () => {
    expect(texts([""])).toEqual([";"]);
    expect(texts([""], "sql")).toEqual([";"]);
  });
  it("shows a whole group when 1 member is needed", () => {
    expect(texts(["f(x"])).toEqual(["(", ")", ";"]);
    expect(texts(["if (a < b) {"])).toEqual(["(", ")", "{", "}", "<", ">", "=", ";"]);
    expect(texts(["a[0]"])).toEqual(["[", "]", ";"]);
    expect(texts(['say("hi")'])).toEqual(["(", ")", '"', ";"]);
  });
  it("puts ! with < > = when a != can be needed, and with || && always", () => {
    expect(texts(["a != b"])).toEqual(["<", ">", "=", "!", ";"]);
    expect(texts(["a || b"])).toEqual(["||", "&&", "!", ";"].flatMap((x) => (x === "||" ? ["<", ">", "=", x] : [x])).filter((x, i, all) => all.indexOf(x) === i));
  });
  it("shows + alone, or all 5 arithmetic signs when any of - * / % is needed", () => {
    expect(texts(["a + b"])).toEqual(["<", ">", "=", "+", ";"].filter((x) => x === "+" || x === ";"));
    expect(texts(["size - 1"])).toEqual(["+", "-", "*", "/", "%", ";"]);
    expect(texts(["x % 5"])).toEqual(["+", "-", "*", "/", "%", ";"]);
  });
  it("does not read the hyphen of a word or a comment's slashes as arithmetic", () => {
    expect(texts(["re-run it // note"])).toEqual([";"]);
  });
  it("is the same for 2 tasks that read the same: nothing but the visible words decide", () => {
    expect(texts(["moisture < 30"])).toEqual(texts(["moisture < 30"]));
  });
  it("SQL: ( ) ' , * = < > ;", () => {
    expect(texts(["SELECT name, id FROM t WHERE id = 'a' AND (x)"], "sql")).toEqual(["(", ")", "'", ",", "<", ">", "=", ";"]);
    expect(texts(["SELECT * FROM t"], "sql")).toEqual(["*", ";"]);
  });
});

describe("signsFor: a Fill gets the whole set, and the cap drops the end of the priority list", () => {
  it("a Fill's keys do not depend on the step's words", () => {
    expect(texts(["a"], "java", { fill: true, room: 40 })).toEqual(texts(["completely different words ( ) { }"], "java", { fill: true, room: 40 }));
    expect(texts([""], "sql", { fill: true, room: 40 })).toEqual(texts(["SELECT *"], "sql", { fill: true, room: 40 }));
  });
  it("the whole Java set, in order, when there is room", () => {
    expect(texts([""], "java", { fill: true, room: 40 })).toEqual(["(", ")", "{", "}", "[", "]", "<", ">", "=", "||", "&&", "!", "+", "-", "*", "/", "%", '"', ";"]);
  });
  it("at 12 keys whole groups are dropped from the end, ; and ( ) always stay", () => {
    const keys = texts([""], "java", { fill: true, room: 12 });
    expect(keys.length).toBeLessThanOrEqual(12);
    expect(keys).toContain(";");
    expect(keys).toContain("(");
    expect(texts(["x"], "java", { room: 4 })).toContain(";");
  });
});
