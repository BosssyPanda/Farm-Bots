// @vitest-environment node
import { describe, expect, it } from "vitest";
import { crashFile, plainCrash } from "@/lib/client/crashWords";

describe("a crash in a test, as the engine words it", () => {
  it.each([
    ["Runtime error on another hidden test. For the tokens [] your code threw ArrayIndexOutOfBoundsException (Index 0 out of bounds for length 0) at line 3 of Strategy.java.",
      "Runtime error on another hidden test. For the tokens [] line 3 of Strategy.java crashed: it asks for index 0, but the list is empty."],
    ["Runtime error. For half(0) your code threw ArithmeticException (/ by zero) at line 8 of Strategy.java.", "Runtime error. For half(0) line 8 of Strategy.java crashed: division by zero."],
    ["Runtime error. For the 3 by 1 field your code threw IllegalStateException (Tile (1, 0) already has CORN: harvest it first.) at line 9 of Strategy.java.",
      "Runtime error. For the 3 by 1 field line 9 of Strategy.java crashed. Tile (1, 0) already has CORN: harvest it first."],
    ["Runtime error. For pop() your code threw EmptyStackException at line 4 of Barn.java.", "Runtime error. For pop() line 4 of Barn.java crashed: the stack is empty, so nothing can come off it."],
  ])("%s", (text, plain) => {
    expect(plainCrash(text)).toBe(plain);
    expect(crashFile(text)).toBe(/of (\w+\.java)/.exec(text)?.[1]);
  });

  it("leaves every other sentence alone", () => {
    const text = "Wrong result. For half(4) your method returned 3; the right answer is 2.";
    expect(plainCrash(text)).toBe(text);
    expect(crashFile(text)).toBeNull();
  });
});
