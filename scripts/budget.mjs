#!/usr/bin/env node
/**
 * `npm run budget`, after `next build` (AGENTS.md 6.3; founder rulings 2026-12-13): first-load JS
 * per page route at most 150 KB gz on / and /title (the title screen) and 300 KB gz elsewhere, total CSS at most 35 KB gz,
 * and the editor files a first use loads (public/monaco/vs) at most 1,200 KB gz. Loads after the
 * first are checked in a browser: e2e/qa/scripts.pw.ts. v1's page at /classic (kept until the founder removes it)
 * and the /dev/** tools (404 in production) are printed but not enforced.
 * Method and definitions: scripts/qa/lib/budget.mjs.
 * Exit 0: every enforced budget met. Exit 1: an enforced budget is over.
 * Exit 2: the build could not be measured (no .next, an unreadable manifest, or no editor file).
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { evaluateBudgets, formatReport, measureBuild, measureEditor } from "./qa/lib/budget.mjs";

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
  let editor;
  try {
    editor = measureEditor(path.join(ROOT, "public"));
  } catch (error) {
    process.stderr.write(`budget: cannot measure the editor: ${error instanceof Error ? error.message : String(error)}\n`);
    return EXIT_UNMEASURED;
  }
  process.stdout.write(`Editor files: ${editor.files.join(", ")}\n`);
  const result = evaluateBudgets({ ...measured, editorBytes: editor.bytes });
  process.stdout.write(formatReport(result, measured));
  return result.pass ? EXIT_PASS : EXIT_OVER_BUDGET;
}

process.exitCode = main();
