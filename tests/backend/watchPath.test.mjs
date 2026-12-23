// @vitest-environment node
// The lines a Watch lights between 2 actions of Bossy (scripts/content/path.mjs), from the engine tool's trace.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { plainTest, watchPath } from "../../scripts/content/path.mjs";

const lock = (island) => JSON.parse(readFileSync(`content/islands/${island}/step-keys.lock.json`, "utf8")).steps;
const file = (content, name = "Strategy.java") => [{ name, content }];
const frames = (...watches) => ({ frames: watches.map((w) => ({ w })) });

describe("watchPath", () => {
  it("lights the for line each time it is asked, with its numbers, and the last time it is false", () => {
    // The committed key of The Loop Repeats: plant and move are frames 0 to 5, everything else lies in between.
    expect(lock("home-farm")["B2.3.3/watch"].key.path).toEqual([
      [-1, 1, "0 < 3 is true"], [-1, 2, "i = 0"],
      [1, 1, "1 < 3 is true"], [1, 2, "i = 1"],
      [3, 1, "2 < 3 is true"], [3, 2, "i = 2"],
      [5, 1, "3 < 3 is false"],
    ]);
  });

  it("lights an if that is false, so the player sees why the line under it does not run", () => {
    expect(lock("home-farm")["B2.3.2/watch"].key.path).toEqual([[0, 5, "ripe = true"], [0, 6, "tile.ripe() is true"], [3, 11, "ripe = false"], [3, 12, "tile.ripe() is false"]]);
  });

  it("an action's own line comes again only to say what it gave; a value that is an object says nothing", () => {
    const trace = { more: false, steps: [
      { f: 0, l: 1, d: 0, m: "run", k: "set", v: [{ n: "moisture", to: "20" }], i: 0 },
      { f: 0, l: 2, d: 0, m: "run", k: "set", v: [{ n: "tile", to: "TileImpl" }], i: 1 },
      { f: 0, l: 3, d: 0, m: "run", k: "call", i: 2 },
      { f: 0, l: 3, d: 0, m: "run", k: "end", i: 3 },
    ] };
    expect(watchPath(trace, frames({}, {}, {}, {}), file("int moisture = drone.scan().moisture();\nTile tile = drone.scan();\ndrone.moveEast();"))).toEqual([[0, 1, "moisture = 20"]]);
  });

  it("lights the line of a call before the lines of the method, and again when the method gives back", () => {
    const trace = { more: false, steps: [
      { f: 0, l: 6, d: 1, m: "half", k: "return", v: [{ n: "number", to: "6" }], g: "3", i: -1 },
      { f: 0, l: 1, d: 0, m: "run", k: "set", v: [{ n: "moves", to: "3" }], i: -1 },
      { f: 0, l: 2, d: 0, m: "run", k: "call", i: 0 },
    ] };
    expect(watchPath(trace, frames({}, {}), file("int moves = half(6);\ndrone.moveEast();"))).toEqual([[-1, 1], [-1, 6, "gives back 3"], [-1, 1, "moves = 3"]]);
  });

  it("names the file in a program of several files, and gives nothing for a trace that was cut short", () => {
    const files = [{ name: "Barn.java", content: "class Barn {}" }, { name: "Strategy.java", content: "int a = 1;\ndrone.moveEast();" }];
    const steps = [{ f: 1, l: 1, d: 0, m: "run", k: "set", v: [{ n: "a", to: "1" }], i: -1 }, { f: 1, l: 2, d: 0, m: "run", k: "call", i: 0 }];
    expect(watchPath({ more: false, steps }, frames({}, {}), files)).toEqual([[-1, 1, "a = 1", "Strategy.java"]]);
    expect(watchPath({ more: true, steps }, frames({}, {}), files)).toBeNull();
    expect(watchPath(null, frames({}, {}), files)).toBeNull();
  });

  it("puts the numbers a player compares into a test", () => {
    expect(plainTest("5 < {2, 7, 4}.length")).toBe("5 < 3");
    expect(plainTest("{2, 7, 4}[1] > 3")).toBe("7 > 3");
    expect(plainTest("{{1, 2}, {3, 4}}[1][0] == {{1, 2}, {3, 4}}.length")).toBe("3 == 2");
    expect(plainTest('0 < "CORN".length()')).toBe("0 < 4");
    expect(plainTest("\"CORN\".charAt(1) == 'O'")).toBe("'O' == 'O'");
    expect(plainTest("{}.length == 0")).toBe("0 == 0");
    expect(plainTest("{1, 2}[5] == 1")).toBe("{1, 2}[5] == 1");
    expect(plainTest("{1, 2, 3\u2026}.length < 4")).toBe("{1, 2, 3\u2026}.length < 4");
  });

  it("every Watch of the game has a path whose lines and files exist, and no tag is longer than the paper takes", () => {
    let watches = 0;
    for (const island of readdirSync("content/islands")) {
      const steps = JSON.parse(readFileSync(`lib/content/steps/${island}.generated.json`, "utf8"));
      const walk = (o) => {
        if (Array.isArray(o)) return o.forEach(walk);
        if (o === null || typeof o !== "object") return undefined;
        if (o.kind !== "watch" || !Array.isArray(o.files)) return Object.values(o).forEach(walk);
        watches += 1;
        expect(o.key.path, o.id).toBeDefined();
        let before = -1;
        for (const [after, line, tag = null, name = null] of o.key.path) {
          const source = o.files.find((each) => each.name === (name ?? o.files[0].name));
          expect(source?.content.split("\n")[line - 1], `${o.id} line ${line}`).toBeTruthy();
          expect(after).toBeGreaterThanOrEqual(before);
          expect(after).toBeLessThan(o.key.run.frames.length);
          expect((tag ?? "").length, `${o.id}: ${tag}`).toBeLessThanOrEqual(35);
          before = after;
        }
        return undefined;
      };
      walk(steps);
    }
    expect(watches).toBe(196);
  });
});
