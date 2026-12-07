#!/usr/bin/env node
/**
 * Post-hoc analysis of the three.js bump check: informative, not a pass rule
 * (see proof/M2/baseline/README.md). The alignment sweep in
 * e2e/qa/three-bump.pw.ts found no random-sequence shift that lines the new
 * build up with the baseline, so this asks a narrower question: does the bump
 * change any pixel that random scenery placement cannot change?
 *
 * Placement mask: the pixels that differ by more than 16/255 between the
 * unshifted new build and any of its 12 shifted captures, grown by 2 px for
 * edges. Calibration by leave-one-out: build the mask from 11 shifts and count
 * how many changed pixels of the left-out shift fall outside it. That is how far
 * a genuine reshuffle reaches beyond such a mask; the bump's pixels outside the
 * same masks are compared with it.
 *
 * The mask only asks where pixels changed. A lighting or tone change could hide
 * inside it, so the whole-frame colour is compared too: the largest channel-mean
 * shift, the colour-histogram distance and the 32 px block means, for the bump,
 * for the baseline's own run-to-run noise and for each genuine reshuffle. Inside
 * the mask it also compares each capture's mean luma, and the histogram distance
 * between the builds with the distance between arrangements of the new build:
 * a rendering change shows as a gap that no rearrangement closes.
 *
 * Reads proof/M2/baseline/work/v1-1440-run1.png and v1-1440-run2.png (three
 * 0.184.0) and v1-1440-three-skip0..12.png (new build); writes
 * proof/M2/baseline/three-bump-mask.json, screens/v1-1440-three-bump-mask.jpg and
 * screens/v1-1440-three-bump-outside.jpg (the largest clusters of bump pixels
 * outside the mask, baseline left and new build right, enlarged 3x).
 * Usage: node scripts/qa/three-bump-mask.mjs
 */
import sharp from "sharp";
import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";

const OUT = path.join(process.cwd(), "proof", "M2", "baseline");
const WORK = path.join(OUT, "work");
const THRESHOLD = 16;
const MAX_SKIP = 12;
const GROW_PX = 2;
/** Shifts that change less than this share of the median shift diff barely move the scenery. */
const RESHUFFLE_SHARE = 0.1;
const SCALE = 0.5;
const GAP = 8;
const BAND = 32;
const COLORS = { bg: "#17130F", ink: "#F7EFE2", mask: [70, 82, 96], inside: [255, 210, 122], outside: [229, 72, 77] };

async function readRgb(file) {
  if (!existsSync(file)) {
    throw new Error(`missing ${path.relative(process.cwd(), file)}: run e2e/qa/three-bump.pw.ts first`);
  }
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function changed(a, b) {
  if (a.width !== b.width || a.height !== b.height) throw new Error("size mismatch between captures");
  const mask = new Uint8Array(a.width * a.height);
  for (let p = 0, i = 0; p < mask.length; p++, i += 3) {
    const d = Math.max(
      Math.abs(a.data[i] - b.data[i]),
      Math.abs(a.data[i + 1] - b.data[i + 1]),
      Math.abs(a.data[i + 2] - b.data[i + 2]),
    );
    if (d > THRESHOLD) mask[p] = 1;
  }
  return mask;
}

function union(masks, length) {
  const out = new Uint8Array(length);
  for (const mask of masks) for (let p = 0; p < length; p++) out[p] |= mask[p];
  return out;
}

/** Square dilation by `r` pixels, done as a horizontal then a vertical pass. */
function grow(mask, width, height, r) {
  const across = new Uint8Array(mask.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!mask[y * width + x]) continue;
      for (let k = Math.max(0, x - r); k <= Math.min(width - 1, x + r); k++) across[y * width + k] = 1;
    }
  }
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!across[y * width + x]) continue;
      for (let k = Math.max(0, y - r); k <= Math.min(height - 1, y + r); k++) out[k * width + x] = 1;
    }
  }
  return out;
}

const count = (mask) => mask.reduce((sum, v) => sum + v, 0);
const outside = (diff, mask) => diff.reduce((sum, v, p) => sum + (v && !mask[p] ? 1 : 0), 0);
const pct = (n, total) => Math.round((100_000 * n) / total) / 1000;

function stats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return { min: sorted[0], median, max: sorted[sorted.length - 1] };
}

const BLOCK = 32;
const CHANNELS = [0, 1, 2];
const round3 = (n) => Math.round(n * 1000) / 1000;

/**
 * Whole-frame colour, in 0-255 units: the largest shift of a channel mean, the
 * share of each channel's 256-bin histogram that moved (0-100 %), and the
 * largest shift of a 32 px block's channel mean, with the count of blocks that
 * moved by more than the 16/255 threshold.
 */
function colourStats(a, b) {
  const pixels = a.width * a.height;
  const across = Math.ceil(a.width / BLOCK);
  const histA = new Float64Array(768);
  const histB = new Float64Array(768);
  const sums = new Float64Array(6);
  const blocks = new Float64Array(across * Math.ceil(a.height / BLOCK) * 7);
  for (let p = 0, i = 0; p < pixels; p++, i += 3) {
    const k = (Math.floor(p / a.width / BLOCK) * across + Math.floor((p % a.width) / BLOCK)) * 7;
    for (const c of CHANNELS) {
      histA[c * 256 + a.data[i + c]]++;
      histB[c * 256 + b.data[i + c]]++;
      sums[c] += a.data[i + c];
      sums[3 + c] += b.data[i + c];
      blocks[k + c] += a.data[i + c];
      blocks[k + 3 + c] += b.data[i + c];
    }
    blocks[k + 6]++;
  }
  let moved = 0;
  for (let j = 0; j < histA.length; j++) moved += Math.abs(histA[j] - histB[j]);
  let maxBlockShift = 0;
  let blocksOverThreshold = 0;
  for (let k = 0; k < blocks.length; k += 7) {
    const shift = Math.max(...CHANNELS.map((c) => Math.abs(blocks[k + c] - blocks[k + 3 + c]) / blocks[k + 6]));
    maxBlockShift = Math.max(maxBlockShift, shift);
    if (shift > THRESHOLD) blocksOverThreshold++;
  }
  return {
    channelMeanShift: round3(Math.max(...CHANNELS.map((c) => Math.abs(sums[c] - sums[3 + c]) / pixels))),
    histogramMovedPct: round3((100 * moved) / (2 * 3 * pixels)),
    maxBlockShift: round3(maxBlockShift),
    blocksOverThreshold,
  };
}

/** min / median / max of each colourStats field over several comparisons. */
function colourRange(rows) {
  return Object.fromEntries(
    Object.keys(rows[0]).map((key) => {
      const { min, median, max } = stats(rows.map((row) => row[key]));
      return [key, { min: round3(min), median: round3(median), max: round3(max) }];
    }),
  );
}

/** Mean Rec. 709 luma (0-255) of one capture over the pixels where `mask` is set. */
function lumaWithin(img, mask) {
  let sum = 0;
  let n = 0;
  for (let p = 0, i = 0; p < mask.length; p++, i += 3) {
    if (!mask[p]) continue;
    sum += 0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2];
    n++;
  }
  return round3(sum / n);
}

/** Share of the three 256-bin channel histograms that differs between two captures, over `mask` (0-100 %). */
function histogramMovedWithin(a, b, mask) {
  const histA = new Float64Array(768);
  const histB = new Float64Array(768);
  let n = 0;
  for (let p = 0, i = 0; p < mask.length; p++, i += 3) {
    if (!mask[p]) continue;
    n++;
    for (const c of CHANNELS) {
      histA[c * 256 + a.data[i + c]]++;
      histB[c * 256 + b.data[i + c]]++;
    }
  }
  let moved = 0;
  for (let j = 0; j < histA.length; j++) moved += Math.abs(histA[j] - histB[j]);
  return round3((100 * moved) / (2 * 3 * n));
}

/** Signed per-channel mean change from `a` to `b` (0-255), inside the mask and outside it. */
function signedShiftByArea(a, b, mask) {
  const sums = { inside: [0, 0, 0], outside: [0, 0, 0] };
  const counts = { inside: 0, outside: 0 };
  for (let p = 0, i = 0; p < mask.length; p++, i += 3) {
    const area = mask[p] ? "inside" : "outside";
    counts[area]++;
    for (const c of CHANNELS) sums[area][c] += b.data[i + c] - a.data[i + c];
  }
  return {
    inside: sums.inside.map((s) => round3(s / counts.inside)),
    outside: sums.outside.map((s) => round3(s / counts.outside)),
  };
}

/** Every unordered pair of the given capture indices. */
function pairs(indices) {
  return indices.flatMap((i, k) => indices.slice(k + 1).map((j) => [i, j]));
}

/** Dimmed baseline with the placement mask in slate, bump pixels inside it amber, outside it red. */
function overlay(base, mask, bump) {
  const out = Buffer.alloc(base.data.length);
  for (let p = 0, i = 0; p < mask.length; p++, i += 3) {
    let rgb = [base.data[i] * 0.3, base.data[i + 1] * 0.3, base.data[i + 2] * 0.3];
    if (mask[p]) rgb = COLORS.mask;
    if (bump[p]) rgb = mask[p] ? COLORS.inside : COLORS.outside;
    out[i] = rgb[0];
    out[i + 1] = rgb[1];
    out[i + 2] = rgb[2];
  }
  return out;
}

async function composite(panels, labels, width, height) {
  const w = Math.round(width * SCALE);
  const h = Math.round(height * SCALE);
  const total = panels.length * w + (panels.length - 1) * GAP;
  const resized = await Promise.all(
    panels.map((data) => sharp(data, { raw: { width, height, channels: 3 } }).resize(w, h).png().toBuffer()),
  );
  const text = labels
    .map((label, i) => `<text x="${i * (w + GAP) + 8}" y="22">${label}</text>`)
    .join("");
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${BAND}">` +
      `<style>text{font:600 16px sans-serif;fill:${COLORS.ink}}</style>${text}</svg>`,
  );
  return sharp({ create: { width: total, height: h + BAND, channels: 3, background: COLORS.bg } })
    .composite([
      { input: svg, left: 0, top: 0 },
      ...resized.map((input, i) => ({ input, left: i * (w + GAP), top: BAND })),
    ])
    .jpeg({ quality: 85 })
    .toBuffer();
}

const CLUSTER_CELL = 40;
const CROP = 120;
const CROP_ZOOM = 3;
const CROPS = 3;

/** Bump pixels outside the mask, grouped into 40 px cells, largest first, with their bounding boxes. */
function outsideClusters(diff, mask, width) {
  const cells = new Map();
  diff.forEach((v, p) => {
    if (!v || mask[p]) return;
    const x = p % width;
    const y = Math.floor(p / width);
    const key = `${Math.floor(x / CLUSTER_CELL)},${Math.floor(y / CLUSTER_CELL)}`;
    const c = cells.get(key) ?? { px: 0, x0: x, y0: y, x1: x, y1: y };
    cells.set(key, { px: c.px + 1, x0: Math.min(c.x0, x), y0: Math.min(c.y0, y), x1: Math.max(c.x1, x), y1: Math.max(c.y1, y) });
  });
  return [...cells.values()].sort((a, b) => b.px - a.px);
}

async function outsideCrops(clusters, before, after) {
  const size = CROP * CROP_ZOOM;
  const tiles = [];
  for (const c of clusters.slice(0, CROPS)) {
    const left = Math.max(0, Math.min(before.width - CROP, Math.round((c.x0 + c.x1) / 2) - CROP / 2));
    const top = Math.max(0, Math.min(before.height - CROP, Math.round((c.y0 + c.y1) / 2) - CROP / 2));
    for (const img of [before, after]) {
      tiles.push(
        await sharp(img.data, { raw: { width: img.width, height: img.height, channels: 3 } })
          .extract({ left, top, width: CROP, height: CROP })
          .resize(size, size, { kernel: "nearest" })
          .png()
          .toBuffer(),
      );
    }
  }
  const rows = tiles.length / 2;
  return sharp({ create: { width: 2 * size + GAP, height: rows * size + (rows - 1) * GAP, channels: 3, background: COLORS.bg } })
    .composite(tiles.map((input, i) => ({ input, left: (i % 2) * (size + GAP), top: Math.floor(i / 2) * (size + GAP) })))
    .jpeg({ quality: 85 })
    .toBuffer();
}

const baseline = await readRgb(path.join(WORK, "v1-1440-run1.png"));
const baselineRun2 = await readRgb(path.join(WORK, "v1-1440-run2.png"));
const shots = [];
for (let skip = 0; skip <= MAX_SKIP; skip++) shots.push(await readRgb(path.join(WORK, `v1-1440-three-skip${skip}.png`)));
const { width, height } = baseline;
const pixels = width * height;

const shiftDiffs = shots.slice(1).map((shot) => changed(shots[0], shot));
const bump = changed(baseline, shots[0]);
const fullMask = grow(union(shiftDiffs, pixels), width, height, GROW_PX);
const leaveOneOut = shiftDiffs.map((diff, i) => {
  const mask = grow(union(shiftDiffs.filter((_, j) => j !== i), pixels), width, height, GROW_PX);
  return { skipDraws: i + 1, shiftChanged: count(diff), shiftOutside: outside(diff, mask), bumpOutside: outside(bump, mask) };
});
const clusters = outsideClusters(bump, fullMask, width);
const reshuffleCut = RESHUFFLE_SHARE * stats(leaveOneOut.map((row) => row.shiftChanged)).median;
const reshuffles = leaveOneOut.filter((row) => row.shiftChanged >= reshuffleCut);

const result = {
  analysedAt: new Date().toISOString(),
  note: "Post-hoc and informative only: not a pass rule. The pre-registered rule is in three-bump.json.",
  threshold: THRESHOLD,
  growPx: GROW_PX,
  pixels,
  bumpChanged: count(bump),
  placementMaskPx: count(fullMask),
  placementMaskPct: pct(count(fullMask), pixels),
  bumpOutsideMask: outside(bump, fullMask),
  bumpOutsideMaskPct: pct(outside(bump, fullMask), pixels),
  outsideClusters: clusters.slice(0, 10),
  leaveOneOut,
  summary: {
    reshuffleShifts: reshuffles.map((row) => row.skipDraws),
    genuineReshuffleOutside: stats(reshuffles.map((row) => row.shiftOutside)),
    bumpOutside: stats(reshuffles.map((row) => row.bumpOutside)),
  },
  colour: {
    bump: colourStats(baseline, shots[0]),
    baselineNoise: colourStats(baseline, baselineRun2),
    genuineReshuffle: colourRange(reshuffles.map((row) => colourStats(shots[0], shots[row.skipDraws]))),
  },
  scenery: {
    note:
      "Inside the placement mask. Captures 0 and the reshuffle shifts are distinct arrangements of the new build; " +
      "whole-group shifts are left out as near-duplicates of capture 0.",
    lumaBaseline: [lumaWithin(baseline, fullMask), lumaWithin(baselineRun2, fullMask)],
    lumaNewBuild: shots.map((shot) => lumaWithin(shot, fullMask)),
    histogramMovedBaselineVsNew: stats(shots.map((shot) => histogramMovedWithin(baseline, shot, fullMask))),
    histogramMovedWithinNew: stats(
      pairs([0, ...reshuffles.map((row) => row.skipDraws)]).map(([i, j]) =>
        histogramMovedWithin(shots[i], shots[j], fullMask),
      ),
    ),
    signedShiftBump: signedShiftByArea(baseline, shots[0], fullMask),
    signedShiftBaselineNoise: signedShiftByArea(baseline, baselineRun2, fullMask),
  },
};
writeFileSync(path.join(OUT, "three-bump-mask.json"), `${JSON.stringify(result, null, 2)}\n`);

const image = await composite(
  [baseline.data, shots[0].data, overlay(baseline, fullMask, bump)],
  ["three 0.184.0 (baseline)", "three 0.187.0, same seed", "slate: placement can change; amber: bump inside; red: bump outside"],
  width,
  height,
);
writeFileSync(path.join(OUT, "screens", "v1-1440-three-bump-mask.jpg"), image);
writeFileSync(path.join(OUT, "screens", "v1-1440-three-bump-outside.jpg"), await outsideCrops(clusters, baseline, shots[0]));
process.stdout.write(`${JSON.stringify({ ...result, leaveOneOut: undefined, outsideClusters: undefined }, null, 2)}\n`);
