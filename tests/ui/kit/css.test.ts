import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const CSS = readFileSync(path.join(process.cwd(), "components/screens/kit/kit.module.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Every box-shadow, text-shadow and drop-shadow() layer in the file, as lists of its plain lengths. */
function shadowLengths(css: string): number[][] {
  const layers: number[][] = [];
  const declarations = css.matchAll(/(box-shadow|text-shadow|filter)\s*:\s*([^;}]+)/g);
  for (const [, property, value] of declarations) {
    if (property === undefined || value === undefined) continue;
    const text = property === "filter" ? [...value.matchAll(/drop-shadow\(([^)]*(?:\([^)]*\)[^)]*)*)\)/g)].map((m) => m[1] ?? "").join(",") : value;
    const stripped = text.replace(/(?:rgba?|var)\([^)]*\)/g, "");
    for (const layer of stripped.split(",")) {
      const lengths = [...layer.matchAll(/(?:^|\s)(-?\d+(?:\.\d+)?)(?:px)?(?=\s|$)/g)].map((m) => Number(m[1]));
      if (lengths.length > 0) layers.push(lengths);
    }
  }
  return layers;
}

describe("kit.module.css", () => {
  it("Go to my farm and Later take no click before they can be seen: they stand where Run stood a moment ago", () => {
    // Opacity alone leaves a button that can be pressed; a second quick click on Got it went to the farm unseen (2026-12-24).
    for (const name of ["fly-row-in", "fly-row-show"]) expect(CSS).toMatch(new RegExp(`@keyframes ${name} \\{ from \\{[^}]*visibility: hidden`));
    const delays = [...CSS.matchAll(/\.fly-row \{[^}]*animation: (fly-row-\w+) [^;]*?(\d+)ms both/g)].map((m) => [m[1], Number(m[2])]);
    expect(delays).toEqual([["fly-row-show", 600], ["fly-row-in", 1600], ["fly-row-show", 600]]);
  });

  it("wraps long code lines in the static code view instead of clipping them (coordinator note, Update 5)", () => {
    expect(CSS).toMatch(/\.ln \{[^}]*min-height: var\(--lh\)/);
    expect(CSS).not.toMatch(/\.ln \{[^}]*[^-]height: var\(--lh\)/);
    expect(CSS).toMatch(/\.tx \{[^}]*white-space: pre-wrap/);
    expect(CSS).toMatch(/\.tx \{[^}]*overflow-wrap: anywhere/);
  });

  it("has no backdrop-filter and no blur", () => {
    expect(CSS).not.toMatch(/backdrop-filter/);
    expect(CSS).not.toMatch(/blur\(/);
  });

  it("has no shadow with a blur radius above 0", () => {
    const layers = shadowLengths(CSS);
    expect(layers.length).toBeGreaterThan(10);
    for (const lengths of layers) {
      const blur = lengths[2] ?? 0;
      expect(blur, `shadow layer ${lengths.join(" ")}`).toBe(0);
    }
  });

  it("keeps the kit's focus ring, the under-1280 rule and both reduced-motion rules", () => {
    expect(CSS).toMatch(/\.root :focus-visible\s*\{[^}]*outline: 3px solid var\(--ink\)[^}]*box-shadow: 0 0 0 3px #FFF6E3/);
    expect(CSS).toMatch(/@media \(max-width: 1279\.98px\)/);
    expect(CSS).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    expect(CSS).toMatch(/\.reduce \.run:active:not\(\[aria-disabled='true'\]\)/);
  });

  it("uses the kit's colours", () => {
    for (const colour of ["#2B1D14", "#FAF4E6", "#B7BDC4", "#8A5A3E", "#2F7D3A", "#FFD27A"]) expect(CSS).toContain(colour);
  });

  it("follows the motion policy on <html>: the OS rule only until a setting applies, Reduce from data-motion, Full beats the OS", () => {
    const blocks = [...CSS.matchAll(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/g)].map((match) => match[1] ?? "");
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) {
      const selectors = [...block.matchAll(/([^{}]+)\{/g)].flatMap((match) => (match[1] ?? "").split(",").map((part) => part.trim()));
      expect(selectors.length).toBeGreaterThan(0);
      for (const selector of selectors) expect(selector).toMatch(/^:global\(html:not\(\[data-motion\]\)\) /);
    }
    expect(CSS).toMatch(/:global\(html\[data-motion='reduce'\]\) \.run:active:not\(\[aria-disabled='true'\]\)/);
    expect(CSS).toMatch(/:global\(html\[data-motion='reduce'\]\) \.veil-bar i/);
  });
});

