#!/usr/bin/env node
/**
 * `npm run budget`, after `next build` (AGENTS.md 6.3): first-load JS per page
 * route at most 300 KB gz, total CSS at most 35 KB gz. v1's "/" (until cutover)
 * and the /dev/** tools (404 in production) are printed but not enforced.
 * Method and definitions: scripts/qa/lib/budget.mjs.
 * Exit 0: every enforced budget met. Exit 1: an enforced budget is over.
 * Exit 2: the build could not be measured (no .next, or an unreadable manifest).
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { evaluateBudgets, formatReport, measureBuild } from "./qa/lib/budget.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXIT_PASS = 0;
const EXIT_OVER_BUDGET = 1;
const EXIT_UNMEASURED = 2;

function main() {
  let measured;
  try {
    measured = measureBuild(path.join(ROOT, ".next"));
  } catch (error) {
    process.stderr.write(`budget: cannot measure the build: ${error instanceof Error ? error.message : String(error)}\n`);
    return EXIT_UNMEASURED;
  }
  const result = evaluateBudgets(measured);
  process.stdout.write(formatReport(result, measured));
  return result.pass ? EXIT_PASS : EXIT_OVER_BUDGET;
}

process.exitCode = main();
