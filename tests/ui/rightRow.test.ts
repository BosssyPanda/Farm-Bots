// The row of right answers (founder: "More sparkles and a higher sound with each right answer in the row. No extra XP, so
// 1 mistake never costs anything."): the count, the sparkles (14, 18, 22, 26, 30, then it stays) and the tone (1 step higher each).
import { beforeEach, describe, expect, it } from "vitest";
import { MAX_ROW, breakRow, currentRow, rightFirstTry, rightLate, sparksFor, toneFor } from "@/lib/stores/rightRow";
import { SPARK_COUNT } from "@/components/world/blocky/shared/smallWin.mjs";

beforeEach(() => breakRow());

describe("the row", () => {
  it("grows with each right answer on the first try, up to 5 and then stays", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(() => rightFirstTry())).toEqual([1, 2, 3, 4, 5, 5, 5]);
  });
  it("starts at nothing after a wrong try, silently, and the next right answer is the 1st again", () => {
    rightFirstTry();
    rightFirstTry();
    breakRow();
    expect(currentRow()).toBe(0);
    expect(rightFirstTry()).toBe(1);
  });
  it("counts a right answer that was not on the first try as the 1st, never higher", () => {
    rightFirstTry();
    rightFirstTry();
    expect(rightLate()).toBe(1);
    expect(currentRow()).toBe(1);
  });
});

describe("the sparkles and the tone", () => {
  it("gives 14, 18, 22, 26 and 30 sparks for the 1st to the 5th, and stays at 30", () => {
    expect([1, 2, 3, 4, 5, 6, 9].map(sparksFor)).toEqual([14, 18, 22, 26, 30, 30, 30]);
    expect(sparksFor(1)).toBe(SPARK_COUNT);
    expect(sparksFor(0)).toBe(14);
  });
  it("names 1 tone per step of the row, the first being the plain right tone", () => {
    expect([1, 2, 3, 4, 5, 8].map(toneFor)).toEqual(["right", "right2", "right3", "right4", "right5", "right5"]);
    expect(MAX_ROW).toBe(5);
  });
});
