import type { Page } from "@playwright/test";

/**
 * Accessibility scans for the play-lane specs. The summary has the shape of
 * proof/M2/baseline/baseline.json's axe section (axe 4.14.1, default WCAG 2
 * A/AA rule set), so every later scan compares one-to-one with the v1 baseline:
 * counts are violated rules per impact, and each rule is listed as
 * "<impact>: <rule id> (<elements>)".
 */

export type AxeImpact = "critical" | "serious" | "moderate" | "minor";

const IMPACTS: readonly AxeImpact[] = ["critical", "serious", "moderate", "minor"];
/** How a rule axe could not decide is listed when axe gives it no impact (as in baseline.pw.ts). */
const UNKNOWN_IMPACT = "unknown";

/** The part of axe-core's AxeResults the summary reads; real results satisfy it. */
export interface AxeRuleLike {
  id: string;
  impact?: string | null;
  nodes: readonly unknown[];
}

export interface AxeResultsLike {
  violations: readonly AxeRuleLike[];
  incomplete: readonly AxeRuleLike[];
  passes: readonly AxeRuleLike[];
}

export interface AxeSummary {
  /** Violated rules per impact. */
  critical: number;
  serious: number;
  moderate: number;
  minor: number;
  /** One "<impact>: <rule id> (<elements>)" line per violated rule, in axe's order. */
  rules: string[];
  /** Rules axe passed outright. */
  passes: number;
  /** Rules axe could not decide (e.g. text contrast over the WebGL canvas): each needs a human check. */
  incomplete: string[];
}

/** A CSS selector, or several (each scanned or skipped on its own). */
export type AxeSelectors = string | readonly string[];

export interface AxeScope {
  include?: AxeSelectors;
  exclude?: AxeSelectors;
}

const isImpact = (value: string | null | undefined): value is AxeImpact =>
  IMPACTS.some((impact) => impact === value);

const line = (impact: string, rule: AxeRuleLike): string => `${impact}: ${rule.id} (${rule.nodes.length})`;

/** Counts and lists the results. A violation without a known impact is an error, never left uncounted. */
export function summarizeAxe(results: AxeResultsLike): AxeSummary {
  const violations = results.violations.map((rule) => {
    if (!isImpact(rule.impact)) {
      throw new Error(`axe violation "${rule.id}" has no known impact (${String(rule.impact)}): it cannot be counted`);
    }
    return { rule, impact: rule.impact };
  });
  const count = (impact: AxeImpact): number => violations.filter((v) => v.impact === impact).length;
  return {
    critical: count("critical"),
    serious: count("serious"),
    moderate: count("moderate"),
    minor: count("minor"),
    rules: violations.map((v) => line(v.impact, v.rule)),
    passes: results.passes.length,
    incomplete: results.incomplete.map((rule) => line(rule.impact ?? UNKNOWN_IMPACT, rule)),
  };
}

const asList = (selectors: AxeSelectors | undefined): readonly string[] =>
  selectors === undefined ? [] : typeof selectors === "string" ? [selectors] : selectors;

/**
 * Runs axe on the page as it is now (default rule set, every frame) and
 * returns the summary. `include` limits the scan to those elements; `exclude`
 * skips elements, e.g. a canvas axe cannot read. Each selector is passed on its
 * own: AxeBuilder reads an array as a path into nested frames.
 */
export async function runAxe(page: Page, scope: AxeScope = {}): Promise<AxeSummary> {
  const { AxeBuilder } = await import("@axe-core/playwright");
  const builder = new AxeBuilder({ page });
  for (const selector of asList(scope.include)) builder.include(selector);
  for (const selector of asList(scope.exclude)) builder.exclude(selector);
  return summarizeAxe(await builder.analyze());
}
