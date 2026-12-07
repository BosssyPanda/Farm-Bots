import { test, expect, type Browser, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { diffPngs, sideBySide } from "./lib/imageDiff";
import { sampleMachine } from "./lib/machine";
import {
  judgeCapture,
  parseReferenceRecord,
  type CaptureJudgement,
  type ReferenceRecord,
  type ReferenceViewport,
} from "./lib/noiseFloor";
import { BASELINE_DIR, REFERENCE_JSON, VIEWPORTS, captureV1, installedThree, sha256 } from "./lib/v1Reference";

/**
 * v1 regression guard on three 0.187.0. Captures v1 once per width (1024, 1440,
 * 1920 px) exactly as the reference was captured and checks it against
 * proof/M2/baseline/reference-0187.json (recorded by v1-reference.pw.ts): a width
 * passes when its smallest diff to the three reference captures is within that
 * width's noise floor and the page logs 0 console errors. It guards the [ui]
 * helper's Tailwind and legacy.css move, which must leave v1 pixel-identical.
 *
 * Writes proof/M2/play/qa/v1-regression.json, proof/M2/play/qa/screens/v1-regression-<width>.jpg
 * (closest reference | this capture | changed pixels in red) and the raw capture
 * proof/M2/play/work/v1-regression-<width>.png (git-ignored).
 * Run after `next build`, under the heavy-job lock:
 *   FB_V1_REGRESSION=1 lockf -k -t 1800 /Users/ps/Developer/.farm-bots-heavy.lock npx playwright test e2e/qa/v1-regression.pw.ts
 * With the flag set it fails, never skips, while the reference is missing,
 * changed or recorded on another three version. Retire it at cutover, when v1
 * leaves "/".
 *
 * Dormant: founder ruling 2026-12-08 (breadth-first) defers pixel-level visual
 * regression, so the reference was not recorded and the [ui] CSS move ships on a
 * smoke check. Without FB_V1_REGRESSION=1 the test skips, so `npm run qa:e2e`
 * stays meaningful.
 */

const ENABLED = process.env.FB_V1_REGRESSION === "1";

const PLAY = path.join(process.cwd(), "proof", "M2", "play");
const OUT = path.join(PLAY, "qa");
const SCREENS = path.join(OUT, "screens");
const WORK = path.join(PLAY, "work");
const TIMEOUT_MS = 600_000;
const RECORD_COMMAND = "FB_RECORD_REF0187=1 npx playwright test e2e/qa/v1-reference.pw.ts (before the [ui] CSS move)";

interface WidthResult extends CaptureJudgement {
  width: number;
  height: number;
  /** Diff to each reference capture, in run order, in pixels. */
  diffs: number[];
  consoleErrors: string[];
  capture: string;
  composite: string;
}

const git = (args: string[]): string => execFileSync("git", args, { encoding: "utf8" }).trim();
const relative = (file: string): string => path.relative(process.cwd(), file);

/** The reference PNGs of one width, each checked against the sha256 recorded with it. */
function referencePngs(viewport: ReferenceViewport): Buffer[] {
  return viewport.runs.map((run) => {
    const file = path.join(BASELINE_DIR, run.file);
    if (!existsSync(file)) throw new Error(`${relative(file)} is missing: re-record with ${RECORD_COMMAND}`);
    const png = readFileSync(file);
    if (sha256(png) !== run.sha256) throw new Error(`${relative(file)} changed since the reference was recorded`);
    return png;
  });
}

/** Reads and checks the reference; throws on anything that would make the comparison meaningless. */
function loadReference(): ReferenceRecord {
  if (!existsSync(REFERENCE_JSON)) throw new Error(`${relative(REFERENCE_JSON)} is missing: record it with ${RECORD_COMMAND}`);
  const record = parseReferenceRecord(JSON.parse(readFileSync(REFERENCE_JSON, "utf8")));
  const three = installedThree();
  if (record.three !== three) {
    throw new Error(`the reference is on three ${record.three}, the build on ${three}: v1 diffs only hold within one version`);
  }
  const widths = record.viewports.map((v) => v.width).join(", ");
  if (widths !== VIEWPORTS.map((v) => v.width).join(", ")) throw new Error(`the reference covers ${widths} px only`);
  const noisy = record.viewports.filter((v) => v.consoleErrors.length > 0).map((v) => v.width);
  if (noisy.length > 0) throw new Error(`the reference logged console errors at ${noisy.join(", ")} px: re-record it`);
  return record;
}

/** Closest reference | this capture | its changed pixels in red, as one JPEG. */
async function renderComposite(
  page: Page,
  ref: Buffer,
  png: Buffer,
  result: CaptureJudgement,
  threshold: number,
): Promise<Buffer> {
  const closest = await diffPngs(page, ref, png, { threshold, withImage: true });
  if (!closest.diffPngBase64) throw new Error("diffPngs returned no image");
  return sideBySide(page, [ref, png, Buffer.from(closest.diffPngBase64, "base64")], {
    labels: [
      `reference run ${result.bestRef + 1}`,
      "this capture",
      `changed by > ${threshold}/255 (red): ${result.best} px, floor ${result.floor} px`,
    ],
  });
}

async function checkWidth(
  browser: Browser,
  baseURL: string,
  page: Page,
  record: ReferenceRecord,
  viewport: ReferenceViewport,
): Promise<WidthResult> {
  const refs = referencePngs(viewport);
  const { png, errors } = await captureV1(browser, baseURL, viewport);
  const capture = path.join(WORK, `v1-regression-${viewport.width}.png`);
  writeFileSync(capture, png);
  const diffs: number[] = [];
  for (const ref of refs) diffs.push((await diffPngs(page, ref, png, { threshold: record.threshold })).tolerantDiff);
  const judgement = judgeCapture(diffs, viewport.noiseFloor);
  const composite = path.join(SCREENS, `v1-regression-${viewport.width}.jpg`);
  writeFileSync(composite, await renderComposite(page, refs[judgement.bestRef], png, judgement, record.threshold));
  return {
    width: viewport.width,
    height: viewport.height,
    diffs,
    ...judgement,
    consoleErrors: [...new Set(errors)],
    capture: relative(capture),
    composite: relative(composite),
  };
}

test("v1 on three 0.187.0 still matches its reference at 1024, 1440 and 1920 px", async ({ browser, baseURL }) => {
  test.skip(!ENABLED, "pixel-level v1 regression is deferred (founder ruling 2026-12-08): set FB_V1_REGRESSION=1 to run it");
  test.setTimeout(TIMEOUT_MS);
  if (!baseURL) throw new Error("playwright.config.ts sets no baseURL");
  const record = loadReference();
  const machineStart = sampleMachine(false);
  mkdirSync(SCREENS, { recursive: true });
  mkdirSync(WORK, { recursive: true });
  const scratch = await browser.newContext();
  const page = await scratch.newPage();
  const results: WidthResult[] = [];
  for (const viewport of record.viewports) results.push(await checkWidth(browser, baseURL, page, record, viewport));
  await scratch.close();

  const report = {
    checkedAt: new Date().toISOString(),
    commit: git(["rev-parse", "--short", "HEAD"]),
    three: installedThree(),
    reference: { file: relative(REFERENCE_JSON), capturedAt: record.capturedAt, commit: record.commit },
    threshold: record.threshold,
    rule: record.rule,
    viewports: results,
    pass: results.every((r) => r.pass && r.consoleErrors.length === 0),
    machineStart,
    machineEnd: sampleMachine(false),
  };
  writeFileSync(path.join(OUT, "v1-regression.json"), `${JSON.stringify(report, null, 2)}\n`);

  for (const r of results) {
    expect.soft(r.consoleErrors, `console errors at ${r.width} px`).toEqual([]);
    expect
      .soft(r.pass, `${r.width} px: closest reference differs by ${r.best} px, noise floor ${r.floor} px (${r.composite})`)
      .toBe(true);
  }
});
