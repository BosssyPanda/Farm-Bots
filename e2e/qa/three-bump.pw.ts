import { test, expect, type Browser, type Page } from "@playwright/test";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { diffPngs, sideBySide, type DiffResult } from "./lib/imageDiff";
import { sampleMachine } from "./lib/machine";
import { openV1 } from "./lib/v1Page";

/**
 * Bootstrap commit 2 check: does the new three.js render v1 like the M2.1
 * baseline (three 0.184.0)? 0 console errors required.
 *
 * A plain pixel diff cannot answer that. three draws 4 numbers from Math.random
 * for every object ID, so a version that creates a different number of objects
 * shifts the seeded sequence v1 uses to scatter wheat: every stalk moves while
 * the rendering stays the same. (First run: 5.86 % of pixels changed; shifting
 * the sequence by 4 or 8 draws on one build changes 5.80 %.)
 *
 * So this check aligns the two sequences. The scatter draws a fixed number of
 * values per element, so a shift by whole groups only moves the first and last
 * element. The new build is captured with the sequence shifted by 0-12 draws:
 * - against its own unshifted capture, the shifts that change almost nothing are
 *   the whole-group shifts, and their largest diff is the period floor;
 * - against the baseline, the smallest diff marks the alignment of the builds.
 * Rule, fixed before the first sweep: pass when the unshifted diff is within the
 * noise floor, or when the aligned diff is within twice the period floor (the
 * offset left after alignment can be one or two whole groups). Otherwise the
 * founder decides between keeping the new version and pinning 0.184.0.
 *
 * Needs work/v1-1440-run1.png from baseline.pw.ts. Writes work/v1-1440-three-skip<n>.png
 * (git-ignored), three-bump.json and screens/v1-1440-three-bump.jpg
 * (baseline | same seed | best shift | best-shift diff in red).
 * scripts/qa/three-bump-mask.mjs analyses the saved captures further (post-hoc).
 * Run after `next build`, under the heavy-job lock:
 *   FB_THREE_BUMP=1 npx playwright test e2e/qa/three-bump.pw.ts
 * It is a one-off record that fails by design (see proof/M2/baseline/README.md),
 * so it is skipped unless FB_THREE_BUMP=1 is set.
 */

const OUT = path.join(process.cwd(), "proof", "M2", "baseline");
const WORK = path.join(OUT, "work");
const BEFORE = path.join(WORK, "v1-1440-run1.png");
const MAX_SKIP = 12;
/** A same-build shift is a whole-group shift when it changes less than this share of the median shift diff. */
const WHOLE_GROUP_SHARE = 0.1;
/** The offset left after alignment can be up to this many whole groups. */
const PERIOD_FLOOR_FACTOR = 2;
const RULE =
  "Pass when the unshifted diff is within the noise floor, or when the best-aligned diff (new build, sequence " +
  `shifted 0-${MAX_SKIP} draws) is within max(noise floor, ${PERIOD_FLOOR_FACTOR} x period floor). Period floor: the ` +
  "largest same-build diff among shifts that change less than " +
  `${WHOLE_GROUP_SHARE * 100} % of the median same-build shift diff. Fixed before the first sweep.`;

type DiffNumbers = Pick<DiffResult, "tolerantDiff" | "tolerantPct">;

interface SweepRow {
  skipDraws: number;
  vsBaseline: DiffNumbers;
  /** Against the unshifted capture of the same build; null for the unshifted capture itself. */
  vsSameBuild: DiffNumbers | null;
}

interface Alignment {
  reshuffleLevel: number;
  wholeGroupShifts: number[];
  periodFloor: number;
  alignedLimit: number;
  best: SweepRow;
}

interface BaselineFile {
  three: string;
  viewports: { width: number; noise: Omit<DiffResult, "diffPngBase64"> }[];
}

const installedThree = (): string =>
  (JSON.parse(readFileSync(path.join(process.cwd(), "node_modules/three/package.json"), "utf8")) as { version: string })
    .version;
const toNumbers = (d: DiffResult): DiffNumbers => ({ tolerantDiff: d.tolerantDiff, tolerantPct: d.tolerantPct });
const skipFile = (skip: number): string => path.join(WORK, `v1-1440-three-skip${skip}.png`);

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

async function capture1440(browser: Browser, baseURL: string, rngSkip: number, errors: string[]): Promise<Buffer> {
  const opened = await openV1(browser, baseURL, { width: 1440, height: 900, deterministic: true, rngSkip });
  const png = await opened.page.screenshot({ type: "png", animations: "disabled", caret: "hide" });
  errors.push(...opened.errors);
  await opened.context.close();
  return png;
}

/** Captures the new build at every shift, diffing each against the baseline and the unshifted capture. */
async function sweepShifts(
  browser: Browser,
  baseURL: string,
  page: Page,
  before: Buffer,
  errors: string[],
): Promise<SweepRow[]> {
  const rows: SweepRow[] = [];
  let unshifted: Buffer | null = null;
  for (let skip = 0; skip <= MAX_SKIP; skip++) {
    const png = await capture1440(browser, baseURL, skip, errors);
    writeFileSync(skipFile(skip), png);
    const vsBaseline = toNumbers(await diffPngs(page, before, png));
    const vsSameBuild = unshifted ? toNumbers(await diffPngs(page, unshifted, png)) : null;
    if (!unshifted) unshifted = png;
    rows.push({ skipDraws: skip, vsBaseline, vsSameBuild });
  }
  return rows;
}

function analyse(rows: SweepRow[], noiseFloor: number): Alignment {
  const sameBuild = rows.flatMap((row) =>
    row.vsSameBuild ? [{ skipDraws: row.skipDraws, diff: row.vsSameBuild.tolerantDiff }] : [],
  );
  const reshuffleLevel = median(sameBuild.map((s) => s.diff));
  const wholeGroup = sameBuild.filter((s) => s.diff < WHOLE_GROUP_SHARE * reshuffleLevel);
  const periodFloor = Math.max(0, ...wholeGroup.map((s) => s.diff));
  return {
    reshuffleLevel,
    wholeGroupShifts: wholeGroup.map((s) => s.skipDraws),
    periodFloor,
    alignedLimit: Math.max(noiseFloor, PERIOD_FLOOR_FACTOR * periodFloor),
    best: rows.reduce((a, b) => (b.vsBaseline.tolerantDiff < a.vsBaseline.tolerantDiff ? b : a)),
  };
}

test("v1 at 1440 px on the new three.js matches the baseline once the random sequence is aligned", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(900_000);
  test.skip(process.env.FB_THREE_BUMP !== "1", "one-off three 0.184.0 -> 0.187.0 record: set FB_THREE_BUMP=1 to re-run it");
  test.skip(!existsSync(BEFORE), "work/v1-1440-run1.png is missing: run e2e/qa/baseline.pw.ts first");
  const baseline = JSON.parse(readFileSync(path.join(OUT, "baseline.json"), "utf8")) as BaselineFile;
  const floor = baseline.viewports.find((v) => v.width === 1440)?.noise;
  if (!floor) throw new Error("baseline.json has no 1440 px noise floor");

  const machineStart = sampleMachine(false);
  const errors: string[] = [];
  const before = readFileSync(BEFORE);
  const scratch = await browser.newContext();
  const page = await scratch.newPage();
  const rows = await sweepShifts(browser, baseURL!, page, before, errors);
  const alignment = analyse(rows, floor.tolerantDiff);

  const three = installedThree();
  const aligned = readFileSync(skipFile(alignment.best.skipDraws));
  const alignedDiff = await diffPngs(page, before, aligned, { withImage: true });
  if (alignedDiff.diffPngBase64) {
    const composite = await sideBySide(
      page,
      [before, readFileSync(skipFile(0)), aligned, Buffer.from(alignedDiff.diffPngBase64, "base64")],
      {
        labels: [
          `three ${baseline.three} (baseline)`,
          `three ${three}, same seed`,
          `three ${three}, best shift (skip ${alignment.best.skipDraws})`,
          "best shift: changed by > 16/255 (red)",
        ],
      },
    );
    writeFileSync(path.join(OUT, "screens", "v1-1440-three-bump.jpg"), composite);
  }
  await scratch.close();

  const unshifted = rows[0].vsBaseline;
  const withinNoiseFloor = unshifted.tolerantDiff <= floor.tolerantDiff;
  const withinAlignedFloor =
    alignment.wholeGroupShifts.length > 0 && alignment.best.vsBaseline.tolerantDiff <= alignment.alignedLimit;
  const uniqueErrors = [...new Set(errors)];
  const result = {
    checkedAt: new Date().toISOString(),
    threeBefore: baseline.three,
    threeAfter: three,
    rule: RULE,
    noiseFloor: { tolerantDiff: floor.tolerantDiff, tolerantPct: floor.tolerantPct, threshold: floor.threshold },
    sweep: rows,
    reshuffleLevel: alignment.reshuffleLevel,
    wholeGroupShifts: alignment.wholeGroupShifts,
    periodFloor: alignment.periodFloor,
    alignedLimit: alignment.alignedLimit,
    bestAlignment: { skipDraws: alignment.best.skipDraws, ...alignment.best.vsBaseline },
    consoleErrors: uniqueErrors,
    withinNoiseFloor,
    withinAlignedFloor,
    machineStart,
    machineEnd: sampleMachine(false),
  };
  writeFileSync(path.join(OUT, "three-bump.json"), `${JSON.stringify(result, null, 2)}\n`);

  expect(uniqueErrors).toEqual([]);
  expect(
    withinNoiseFloor || withinAlignedFloor,
    `unshifted ${unshifted.tolerantDiff} px vs noise floor ${floor.tolerantDiff}; aligned (skip ` +
      `${alignment.best.skipDraws}) ${alignment.best.vsBaseline.tolerantDiff} px vs limit ${alignment.alignedLimit}`,
  ).toBe(true);
});
