import { describe, expect, it } from "vitest";
import { askLine, fixLines, type Fix } from "@/lib/client/fixNote";

const fix = (over: Partial<Fix>): Fix => ({ file: "Strategy.java", line: 2, col: 5, endCol: 13, from: "movEast", to: "moveEast", ...over });

describe("fixNote", () => {
  it("says a changed word", () => {
    expect(fixLines([fix({})], "line")).toEqual(["Small typo fixed in line 2: movEast is now moveEast."]);
    expect(fixLines([fix({ from: "size", to: "size()" })], "line")).toEqual(["Small typo fixed in line 2: size is now size()."]);
  });
  it("says what was missing", () => {
    expect(fixLines([fix({ from: "", to: ";" })], "line")).toEqual(["Small typo fixed in line 2: a ; was missing at the end."]);
    expect(fixLines([fix({ from: "", to: ")" })], "line")).toEqual(["Small typo fixed in line 2: a ) was missing."]);
  });
  it("says a blank", () => {
    expect(fixLines([fix({ line: 2, from: "harvst", to: "harvest" })], "blank")).toEqual(["Small typo fixed in blank 2: harvst is now harvest."]);
  });
  it("gives one line per fix, in order", () => {
    expect(fixLines([fix({ line: 1 }), fix({ line: 3, from: "", to: ")" })], "line")).toHaveLength(2);
    expect(fixLines([], "line")).toEqual([]);
  });
  it("asks with the two words", () => {
    const ask = { file: "Strategy.java", line: 2, col: 5, endCol: 12, from: "moveEst", options: ["moveEast", "moveWest"] as [string, string] };
    expect(askLine(ask)).toBe("Line 2: did you mean moveEast or moveWest?");
    expect(askLine(ask, "blank")).toBe("Blank 2: did you mean moveEast or moveWest?");
  });
});
