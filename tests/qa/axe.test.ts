// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { WCAG22_AA_TAGS, summarizeAxe, type AxeResultsLike } from "@/e2e/qa/lib/axe";

/**
 * runAxe's summary has the shape of proof/M2/baseline/baseline.json's axe
 * section, so later scans compare one-to-one with the v1 baseline.
 */

const ROOT = path.resolve(__dirname, "..", "..");
const rule = (id: string, impact: string | null, nodes: number): AxeResultsLike["violations"][number] => ({
  id,
  impact,
  nodes: Array.from({ length: nodes }, () => ({})),
});

const results: AxeResultsLike = {
  violations: [rule("color-contrast", "serious", 3), rule("button-name", "critical", 1), rule("region", "moderate", 2)],
  incomplete: [rule("aria-prohibited-attr", "serious", 2), rule("frame-tested", null, 1)],
  passes: [rule("document-title", null, 1), rule("html-has-lang", null, 1)],
};

describe("axe summary", () => {
  it("counts violations by impact and lists each rule with its node count", () => {
    expect(summarizeAxe(results)).toEqual({
      critical: 1,
      serious: 1,
      moderate: 1,
      minor: 0,
      rules: ["serious: color-contrast (3)", "critical: button-name (1)", "moderate: region (2)"],
      incomplete: ["serious: aria-prohibited-attr (2)", "unknown: frame-tested (1)"],
      passes: 2,
    });
  });

  it("has exactly the keys of the v1 baseline's axe section", () => {
    const baseline = JSON.parse(readFileSync(path.join(ROOT, "proof/M2/baseline/baseline.json"), "utf8")) as {
      axe: Record<string, unknown>;
    };
    expect(Object.keys(summarizeAxe(results)).sort()).toEqual(Object.keys(baseline.axe).sort());
  });

  it("refuses a violation without an impact instead of leaving it uncounted", () => {
    expect(() => summarizeAxe({ ...results, violations: [rule("mystery", null, 1)] })).toThrow(/mystery/);
  });
});

describe("WCAG 2.2 AA tags", () => {
  it("are the A and AA tags of WCAG 2.0, 2.1 and 2.2, the set the route smoke spec scans", () => {
    expect(WCAG22_AA_TAGS).toEqual(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]);
  });
});
