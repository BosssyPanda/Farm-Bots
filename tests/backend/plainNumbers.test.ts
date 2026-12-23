// @vitest-environment node
import { describe, expect, it } from "vitest";
import { plainNumbers } from "@/lib/client/plainNumbers";

describe("plainNumbers", () => {
  it("shows a long without its L, in sentences, calls and lists", () => {
    expect(plainNumbers("For trimCost(29) your method returned 13L; the right answer is 61L.")).toBe("For trimCost(29) your method returned 13; the right answer is 61.");
    expect(plainNumbers("sumTo(-5L)")).toBe("sumTo(-5)");
    expect(plainNumbers("{1L, 2L}")).toBe("{1, 2}");
  });
  it("leaves words and other numbers alone", () => {
    for (const text of ["XL", "a5L", "2.5", "0x1L", "A1.2.3L", "HL 12"]) expect(plainNumbers(text)).toBe(text);
  });
});
