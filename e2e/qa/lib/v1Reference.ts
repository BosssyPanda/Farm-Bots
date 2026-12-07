import type { Browser } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { REFERENCE_FILE_NAME } from "./noiseFloor";
import { openV1 } from "./v1Page";

/**
 * Shared by v1-reference.pw.ts (records) and v1-regression.pw.ts (checks):
 * the same widths, the same capture and the same files, so the two always
 * compare like with like. Pixel diffs of v1 are only meaningful between
 * captures on the same three version (proof/M2/baseline/README.md).
 */

export const BASELINE_DIR = path.join(process.cwd(), "proof", "M2", "baseline");
export const REFERENCE_JSON = path.join(BASELINE_DIR, REFERENCE_FILE_NAME);
/** The three version the reference is recorded on (founder ruling 2026-12-07: keep 0.187.0). */
export const REFERENCE_THREE = "0.187.0";
export const REFERENCE_RUNS = 3;
/** A pixel counts as changed when a colour channel moves by more than this (0-255), as in the baseline. */
export const DIFF_THRESHOLD = 16;

export interface Viewport {
  width: number;
  height: number;
}

export const VIEWPORTS: readonly Viewport[] = [
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

/** Reference capture `run` (1-based) at `width`, relative to BASELINE_DIR. Git-ignored (proof/M2/.gitignore). */
export const referenceRunFile = (width: number, run: number): string => `work/ref0187-${width}-run${run}.png`;
/** The largest pair's changed pixels in red over the first capture, relative to BASELINE_DIR. */
export const referenceNoiseFile = (width: number): string => `work/ref0187-${width}-noise.png`;

export const sha256 = (data: Buffer): string => createHash("sha256").update(data).digest("hex");

export function installedThree(): string {
  const pkg: unknown = JSON.parse(readFileSync(path.join(process.cwd(), "node_modules/three/package.json"), "utf8"));
  const version = typeof pkg === "object" && pkg !== null ? Reflect.get(pkg, "version") : undefined;
  if (typeof version !== "string") throw new Error("node_modules/three/package.json has no version");
  return version;
}

export interface Capture {
  png: Buffer;
  /** Console errors and uncaught exceptions while the page was open. */
  errors: string[];
}

/**
 * One deterministic capture of v1 in a fresh context: seeded Math.random, fixed
 * 60 Hz frame clock and reduced motion (see determinism.ts), as in the baseline.
 */
export async function captureV1(browser: Browser, baseURL: string, viewport: Viewport): Promise<Capture> {
  const opened = await openV1(browser, baseURL, { width: viewport.width, height: viewport.height, deterministic: true });
  try {
    const png = await opened.page.screenshot({ type: "png", animations: "disabled", caret: "hide" });
    return { png, errors: [...opened.errors] };
  } finally {
    await opened.context.close();
  }
}
