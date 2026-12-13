// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  WCAG_AA_TEXT,
  contrastRatio,
  listContrastPairs,
  listUsagePairs,
  meetsRuling,
  parseHexColor,
  relativeLuminance,
  roundRatio,
} from "@/lib/design/contrast";
import { deriveTheme } from "@/lib/design/theme.mjs";
import tokens from "@/lib/design/tokens.json";

describe("WCAG contrast maths", () => {
  it("gives 21:1 for black on white and 1:1 for a colour on itself", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 10);
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 10);
    expect(contrastRatio("#E0653C", "#E0653C")).toBe(1);
  });

  it("uses the sRGB transfer function, including the linear segment", () => {
    expect(relativeLuminance("#FFFFFF")).toBeCloseTo(1, 12);
    expect(relativeLuminance("#0A0A0A")).toBeCloseTo(10 / 255 / 12.92, 12);
    // Reference value: #767676 on white is the classic 4.54:1 AA grey.
    expect(roundRatio(contrastRatio("#767676", "#FFFFFF"))).toBe(4.54);
  });

  it("rejects anything that is not #RRGGBB", () => {
    expect(parseHexColor("#E0653c")).toEqual([224, 101, 60]);
    for (const bad of ["E0653C", "#FFF", "#GG0000", "ivory", ""]) {
      expect(() => parseHexColor(bad)).toThrow(/Not a #RRGGBB colour/);
    }
  });
});

describe("ruled contrast pairs (tokens.json, AGENTS.md 6.4)", () => {
  const pairs = listContrastPairs();

  it("checks exactly the five ruled pairs", () => {
    expect(pairs.map((pair) => [pair.id, pair.required])).toEqual([
      ["ink/surface", 14.9],
      ["muted/surface", 6.6],
      ["accent/surface", 4.94],
      ["accent-ink/accent", 5.46],
      ["err-text/surface", 7.51],
    ]);
  });

  it.each(listContrastPairs().map((pair) => [pair.id, pair] as const))(
    "%s meets its ruled minimum at two decimals and WCAG AA unrounded",
    (_id, pair) => {
      expect(roundRatio(pair.ratio)).toBeGreaterThanOrEqual(pair.required);
      expect(pair.ratio).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
      expect(meetsRuling(pair)).toBe(true);
    },
  );

  it("would catch a palette change that lowers a ruled ratio", () => {
    const pair = pairs.find((candidate) => candidate.id === "muted/surface");
    expect(pair).toBeDefined();
    if (!pair) return;
    expect(meetsRuling({ ...pair, ratio: contrastRatio("#A89985", tokens.ui.surface) })).toBe(false);
  });
});

describe("component pairings", () => {
  it.each(listUsagePairs().map((pair) => [`${pair.foreground}/${pair.background}`, pair] as const))(
    "%s reaches its WCAG minimum",
    (_id, pair) => {
      expect(pair.ratio).toBeGreaterThanOrEqual(pair.minimum);
    },
  );

  it("derives each badge tint from its status colour over surface-2", () => {
    const tints = deriveTheme(tokens).tints;
    expect(tints.map((tint) => [tint.name, tint.text])).toEqual([
      ["ok-tint", "ok-text"],
      ["err-tint", "err-text"],
      ["focus-tint", "focus"],
    ]);
    for (const tint of tints) {
      const [r, g, b] = parseHexColor(tint.hex);
      const [sr, sg, sb] = parseHexColor(tokens.ui[tint.source as keyof typeof tokens.ui]);
      const [br, bg, bb] = parseHexColor(tokens.ui["surface-2"]);
      expect(r).toBe(Math.round(sr * 0.16 + br * 0.84));
      expect(g).toBe(Math.round(sg * 0.16 + bg * 0.84));
      expect(b).toBe(Math.round(sb * 0.16 + bb * 0.84));
    }
  });

  it("throws on a pairing that names an unknown colour", () => {
    expect(() => contrastRatio("#FFFFFF", "surface")).toThrow(/Not a #RRGGBB colour/);
  });
});
