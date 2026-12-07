import { test, expect, type Browser, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { diffPngs } from "./lib/imageDiff";
import { sampleMachine } from "./lib/machine";
import {
  capturePairs,
  noiseFloor,
  parseReferenceRecord,
  type ReferencePair,
  type ReferenceViewport,
} from "./lib/noiseFloor";
import {
  BASELINE_DIR,
  DIFF_THRESHOLD,
  REFERENCE_JSON,
  REFERENCE_RUNS,
  REFERENCE_THREE,
  VIEWPORTS,
  captureV1,
  installedThree,
  referenceNoiseFile,
  referenceRunFile,
  sha256,
  type Capture,
  type Viewport,
} from "./lib/v1Reference";

/**
 * The v1 reference on three 0.187.0 that the regression guard compares with
 * (proof/M2/baseline/README.md: from the bump on, v1 is compared only with
 * 0.187.0 captures). Captures v1 at 1024, 1440 and 1920 px, three times each in
 * fresh contexts. The noise floor per width is the largest pairwise diff: on
 * 0.187.0 two same-seed captures can differ by up to 26 px at 1440 px, and two
 * runs can understate that.
 *
 * Writes, adding files only (nothing the M2.1 baseline recorded is touched):
 * - proof/M2/baseline/work/ref0187-<width>-run<n>.png and ref0187-<width>-noise.png (git-ignored)
 * - proof/M2/baseline/reference-0187.json
 *
 * Record it once, after `next build` and BEFORE the [ui] helper's phase-2 files
 * (app/legacy.css, postcss.config.mjs and the rest) are applied, under the heavy-job lock:
 *   FB_RECORD_REF0187=1 lockf -k -t 1800 /Users/ps/Developer/.farm-bots-heavy.lock npx playwright test e2e/qa/v1-reference.pw.ts
 * Skipped unless FB_RECORD_REF0187=1, so `npm run qa:e2e` never re-records it: a
 * rerun after the move would record the moved styles as the reference. With the
 * flag set it still refuses when a phase-2 file exists or three is not 0.187.0.
 *
 * Not recorded: founder ruling 2026-12-08 (breadth-first) defers pixel-level
 * visual regression, so the [ui] CSS move ships on a smoke check instead.
 */

const RECORD = process.env.FB_RECORD_REF0187 === "1";
const QUIET = process.env.FB_QUIET_WINDOW === "1";
const TIMEOUT_MS = 900_000;
/** Files the [ui] helper's Tailwind and legacy.css move adds: the reference must predate them. */
const PHASE2_FILES = ["app/legacy.css", "postcss.config.mjs"];
const RULE =
  `A new capture passes at a width when its smallest diff (pixels changed by more than ${DIFF_THRESHOLD}/255) to ` +
  `the ${REFERENCE_RUNS} reference captures is at most that width's noise floor, the largest pairwise diff among ` +
  "them, and the page logs 0 console errors. Fixed before the first reference run.";
const METHOD =
  "openV1 deterministic (seeded Math.random, fixed 60 Hz frame clock, reduced motion), a fresh browser context " +
  "per capture, installed Chrome headless, device pixel ratio 1, PNG screenshot with animations disabled and the " +
  "caret hidden, diffed in the browser by e2e/qa/lib/imageDiff.ts.";

const git = (args: string[]): string => execFileSync("git", args, { encoding: "utf8" }).trim();
const fromBaseline = (relative: string): string => path.join(BASELINE_DIR, relative);

async function captureRuns(browser: Browser, baseURL: string, viewport: Viewport): Promise<Capture[]> {
  const captures: Capture[] = [];
  for (let run = 1; run <= REFERENCE_RUNS; run++) {
    const capture = await captureV1(browser, baseURL, viewport);
    writeFileSync(fromBaseline(referenceRunFile(viewport.width, run)), capture.png);
    captures.push(capture);
  }
  return captures;
}

async function diffPairs(page: Page, captures: readonly Capture[]): Promise<ReferencePair[]> {
  const pairs: ReferencePair[] = [];
  for (const [a, b] of capturePairs(captures.length)) {
    const diff = await diffPngs(page, captures[a].png, captures[b].png, { threshold: DIFF_THRESHOLD });
    pairs.push({ a: a + 1, b: b + 1, tolerantDiff: diff.tolerantDiff, tolerantPct: diff.tolerantPct });
  }
  return pairs;
}

/** Saves the largest pair's changed pixels in red, for a look at where the noise sits. */
async function saveNoiseImage(
  page: Page,
  captures: readonly Capture[],
  pairs: readonly ReferencePair[],
  width: number,
): Promise<void> {
  const worst = pairs.reduce((max, pair) => (pair.tolerantDiff > max.tolerantDiff ? pair : max));
  const diff = await diffPngs(page, captures[worst.a - 1].png, captures[worst.b - 1].png, {
    threshold: DIFF_THRESHOLD,
    withImage: true,
  });
  if (!diff.diffPngBase64) throw new Error("diffPngs returned no image for the noise pair");
  writeFileSync(fromBaseline(referenceNoiseFile(width)), Buffer.from(diff.diffPngBase64, "base64"));
}

async function recordWidth(browser: Browser, baseURL: string, page: Page, viewport: Viewport): Promise<ReferenceViewport> {
  const captures = await captureRuns(browser, baseURL, viewport);
  const pairs = await diffPairs(page, captures);
  await saveNoiseImage(page, captures, pairs, viewport.width);
  return {
    width: viewport.width,
    height: viewport.height,
    runs: captures.map((capture, i) => ({ file: referenceRunFile(viewport.width, i + 1), sha256: sha256(capture.png) })),
    pairs,
    noiseFloor: noiseFloor(pairs),
    consoleErrors: [...new Set(captures.flatMap((capture) => capture.errors))],
  };
}

test("v1 reference on three 0.187.0: three captures per width and their noise floor", async ({ browser, baseURL }) => {
  test.skip(!RECORD, "records the v1 reference on three 0.187.0: set FB_RECORD_REF0187=1 before the [ui] CSS move lands");
  test.setTimeout(TIMEOUT_MS);
  const applied = PHASE2_FILES.filter((file) => existsSync(path.join(process.cwd(), file)));
  expect(applied, `the reference must predate the [ui] CSS move, but ${applied.join(", ")} already exist`).toEqual([]);
  expect(installedThree(), "the reference is recorded on three 0.187.0 only").toBe(REFERENCE_THREE);
  if (!baseURL) throw new Error("playwright.config.ts sets no baseURL");

  const capturedAt = new Date().toISOString();
  const machineStart = sampleMachine(QUIET);
  mkdirSync(fromBaseline("work"), { recursive: true });
  const scratch = await browser.newContext();
  const page = await scratch.newPage();
  const viewports: ReferenceViewport[] = [];
  for (const viewport of VIEWPORTS) viewports.push(await recordWidth(browser, baseURL, page, viewport));
  await scratch.close();

  const record = {
    capturedAt,
    commit: git(["rev-parse", "--short", "HEAD"]),
    three: installedThree(),
    threshold: DIFF_THRESHOLD,
    rule: RULE,
    method: METHOD,
    viewports,
    machineStart,
    machineEnd: sampleMachine(QUIET),
  };
  parseReferenceRecord(record);
  writeFileSync(REFERENCE_JSON, `${JSON.stringify(record, null, 2)}\n`);

  for (const viewport of viewports) {
    expect.soft(viewport.consoleErrors, `console errors at ${viewport.width} px`).toEqual([]);
  }
});
