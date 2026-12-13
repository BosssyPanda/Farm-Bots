#!/usr/bin/env node
/**
 * The paired views of brief-ui-w5-kitprep item 4b: for ready, running and passed, the approved sample picture
 * on the left and ours on the right, at the same height (500 px), each under a label. ImageMagick 7 (`magick`).
 *
 *   node scripts/ui/pairs.mjs
 *
 * Reads  proof/M2/play/work/lane/kit-final/1440-<state>.jpg (look-samples 6362a5d, 800 x 500)
 *        proof/M2/play/ui/work/kit-island/1440-<state>.png  (e2e/ui/kitIsland.pw.ts at 1440 x 900)
 * Writes proof/M2/play/ui/work/composed/pairs/1440-<state>-pair.png
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const APPROVED_DIR = path.join(ROOT, "proof", "M2", "play", "work", "lane", "kit-final");
const OURS_DIR = path.join(ROOT, "proof", "M2", "play", "ui", "work", "kit-island");
const OUT_DIR = path.join(ROOT, "proof", "M2", "play", "ui", "work", "composed", "pairs");
const STATES = ["1-ready", "2-running", "3-passed"];
const WIDTH_PX = 800;
const HEIGHT_PX = 500;
const LABEL_PX = 44;
const GAP_PX = 16;
const LABEL_POINTS = 19;
const FONT = "/System/Library/Fonts/Supplemental/Arial Bold.ttf";
const INK = "#2B1D14";
const PAPER = "#FFF6E3";
const GAP_COLOUR = "#FFFFFF";

function need(file) {
  if (!existsSync(file)) throw new Error(`pairs: ${path.relative(ROOT, file)} is missing`);
  return file;
}

/** One column: the label bar, then the picture fitted to WIDTH_PX x HEIGHT_PX. */
function column(label, picture) {
  return [
    "(",
    "(", "-size", `${WIDTH_PX}x${LABEL_PX}`, `xc:${INK}`, "-font", FONT, "-pointsize", String(LABEL_POINTS),
    "-fill", PAPER, "-gravity", "center", "-annotate", "+0+0", label, ")",
    "(", picture, "-resize", `${WIDTH_PX}x${HEIGHT_PX}!`, ")",
    "-append", ")",
  ];
}

need(FONT);
mkdirSync(OUT_DIR, { recursive: true });
for (const state of STATES) {
  const approved = need(path.join(APPROVED_DIR, `1440-${state}.jpg`));
  const ours = need(path.join(OURS_DIR, `1440-${state}.png`));
  const out = path.join(OUT_DIR, `1440-${state}-pair.png`);
  const name = state.slice(2);
  execFileSync("magick", [
    ...column(`Approved sample, ${name} (look-samples 6362a5d)`, approved),
    "(", "-size", `${GAP_PX}x${LABEL_PX + HEIGHT_PX}`, `xc:${GAP_COLOUR}`, ")",
    ...column(`Ours, ${name}: /dev/island/home-farm at 1440 x 900, FIXTURE run`, ours),
    "+append", "+repage", "-depth", "8", out,
  ]);
  process.stdout.write(`pairs: wrote ${path.relative(ROOT, out)}\n`);
}
