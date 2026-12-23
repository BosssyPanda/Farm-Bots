import { describe, expect, it } from "vitest";
import { signsFor, type SignLanguage, type SignTask } from "@/lib/ui/signs";

const row = (task: Partial<SignTask>, language: SignLanguage = "java"): string => signsFor({ start: "", finished: null, ...task }, language).map((key) => key.text).join(" ");

describe("the row of code signs: only what the task still asks for (owner pick 2026-12-23)", () => {
  it("compares the finished code with the code it hands over", () => {
    expect(row({ start: "drone.moveEast();", finished: "drone.moveEast();\ndrone.plant(Crop.WHEAT);" })).toBe("( ) ;");
    expect(row({ start: "Crop first = drone.harvest();", finished: "Crop first = drone.harvest();\nCrop second = drone.harvest();" })).toBe("( ) = ;");
    expect(row({ start: "for (int i = 0; i < 3; i++) {\n}", finished: "for (int i = 0; i < 3; i++) {\n    total = total + i;\n}" })).toBe("= + ;");
  });

  it("shows a whole group for 1 needed sign, so it never points at the answer", () => {
    expect(row({ finished: "return a % 2;" })).toBe("+ - * / % ;");
    expect(row({ finished: "if (a && b) { }" })).toBe("( ) { } || && ! ;");
    expect(row({ finished: "ok = a <= 3;" })).toBe("< > = ;");
    expect(row({ finished: "ok = a == 3;" })).toBe("< > = ! ;");
  });

  it("keeps = for giving a value and + for adding on their own, and shows no key twice", () => {
    expect(row({ finished: "int total = 0;" })).toBe("= ;");
    expect(row({ finished: "count++;" })).toBe("+ ;");
    expect(row({ finished: "x = a < b;\ny = c - d + e;" })).toBe("< > = + - * / % ;");
  });

  it("reads no comments", () => {
    expect(row({ start: "// a { b } [ c ] && d", finished: "// a { b } [ c ] && d\ndrone.rest();" })).toBe("( ) ;");
    expect(row({ start: "-- 'a' = 'b'", finished: "-- 'a' = 'b'\nSELECT name FROM patch" }, "sql")).toBe("");
  });

  it("counts the signs of the last hint too when it shows code", () => {
    const start = "boolean notHot = false;";
    expect(row({ start, finished: "boolean notHot = t <= 35;", hints: ["Think.", "boolean notHot = ________(t > 35);"] })).toBe("( ) < > = ;");
    expect(row({ start, finished: "boolean notHot = t <= 35;", hints: ["Think (hard)."] })).toBe("< > = ;");
  });

  it("before the finished code is known, only the hints speak", () => {
    expect(row({ hints: ["drone.plant(________);"] })).toBe("( ) ;");
    expect(row({})).toBe("");
  });

  it("a Fill has a row only when a blank asks for a sign, and then only that group", () => {
    expect(row({ blanks: ["moveEast", "CARROT"] })).toBe("");
    expect(row({ blanks: ["while", ">"] })).toBe("< > =");
    expect(row({ blanks: ["&&", "3"] })).toBe("|| && !");
    expect(row({ blanks: ["i++"] })).toBe("+");
    expect(row({ blanks: ["mid - 1"] })).toBe("+ - * / %");
  });

  it("a Fix also shows what stands in the code, so the row does not say where the mistake is", () => {
    const start = "int[] a = { 1 };\nif (a[0] < 1) { b = 2 * 3; }";
    expect(row({ start, finished: "int[] a = { 1 };\nif (a[0] <= 1 && c) { b = 2 * 3; }" })).toBe("|| && ! ;");
    expect(row({ start, finished: "int[] a = { 1 };\nif (a[0] <= 1 && c) { b = 2 * 3; }", fix: true })).toBe("( ) { } [ ] < > = || && ! + - * / % ;");
  });

  it("a database task has the signs of SQL", () => {
    expect(row({ finished: "SELECT name, id FROM patch WHERE crop = 'Corn'" }, "sql")).toBe("' , < > =");
    expect(row({ finished: "SELECT COUNT(*) FROM harvest WHERE patch_id > 2;" }, "sql")).toBe("( ) * _ < > = ;");
  });

  it("the row of the picked picture: Threshold Flag", () => {
    const start = "int moisture = farm.moisture()[0];\nint temperature = farm.moisture()[1];\nboolean needsWater = false;\nboolean inRange = false;\nboolean notHot = false;";
    const finished = start.replace("needsWater = false", "needsWater = moisture < 30 || temperature > 35").replace("inRange = false", "inRange = moisture >= 30 && moisture <= 60").replace("notHot = false", "notHot = !(temperature > 35)");
    expect(row({ start, finished })).toBe("( ) < > = || && ! ;");
  });
});
