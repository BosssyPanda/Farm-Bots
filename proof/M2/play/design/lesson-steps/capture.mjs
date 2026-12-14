/*
 * Takes the lesson step MOCK-UP pictures. Run it behind the machine's heavy lock (one Chrome, headless):
 *   node proof/M2/play/design/lesson-steps/capture.mjs [backdrops|pictures] [filter, e.g. B,1024: shots of option B or 1024 px]
 * 1. Backdrops: the real island from the running game on port 3100 (Home Farm, first-sprout, golden hour, reduced
 *    motion), with every kit part hidden except the top signs, Tour, Reset view and the help label. No build.
 * 2. Pictures: option-a.html and option-b.html for each step kind, over that backdrop, at 2x pixel density.
 * Output goes to proof/M2/play/work/lesson-steps/ (gitignored).
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, "../../work/lesson-steps");
const GAME = "http://localhost:3100/island/home-farm?challenge=first-sprout";
const SIZES = { 1440: { width: 1440, height: 900 }, 1024: { width: 1024, height: 768 } };
const KEEP = ["island", "level", "coins", "crops", "sky", "sound", "tour", "reset", "help"];
const SHOTS = [
  ["A", "watch", 1440], ["A", "predict", 1440], ["A", "fill", 1440], ["A", "write", 1440],
  ["B", "watch", 1440], ["B", "predict", 1440], ["B", "fill", 1440], ["B", "write", 1440],
  ["A", "predict", 1024],
];
const only = process.argv[2];
const filter = process.argv[3] ? process.argv[3].split(",") : null;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--allow-file-access-from-files"] });
try {
  if (only !== "pictures") {
    for (const w of [1440, 1024]) {
      const context = await browser.newContext({ viewport: SIZES[w], deviceScaleFactor: 2, reducedMotion: "reduce" });
      const page = await context.newPage();
      await page.goto(GAME);
      await page.locator('[role="application"][aria-busy="false"]').waitFor({ timeout: 120_000 });
      const sky = page.getByRole("button", { name: "Sky", exact: true });
      await sky.click();
      await page.getByRole("radio", { name: /golden/i }).click();
      await sky.click();
      await page.mouse.move(SIZES[w].width / 2, SIZES[w].height / 2);
      const keep = KEEP.map((part) => `[data-kit-part="${part}"], [data-kit-part="${part}"] *`).join(", ");
      await page.addStyleTag({ content: `* { visibility: hidden !important; } canvas, ${keep} { visibility: visible !important; }` });
      const found = await page.evaluate((parts) => parts.map((p) => `${p}:${document.querySelectorAll(`[data-kit-part="${p}"]`).length}`), KEEP);
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${OUT}/backdrop-${w}.png` });
      console.log(`backdrop ${w}: kept parts ${found.join(" ")}`);
      await context.close();
    }
  }
  if (only !== "backdrops") {
    for (const [option, kind, w] of SHOTS) {
      if (filter && !filter.includes(option) && !filter.includes(String(w))) continue;
      const context = await browser.newContext({ viewport: SIZES[w], deviceScaleFactor: 2 });
      const page = await context.newPage();
      await page.goto(`${pathToFileURL(resolve(here, `option-${option.toLowerCase()}.html`)).href}?kind=${kind}&w=${w}`);
      await page.waitForFunction(() => document.body.dataset.ready !== undefined, null, { timeout: 15_000 });
      const state = await page.evaluate(() => ({
        ready: document.body.dataset.ready,
        fonts: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family).join(", "),
      }));
      const file = `${OUT}/${w}-option-${option}-${kind}.png`;
      await page.screenshot({ path: file });
      console.log(`${w} ${option} ${kind}: ready=${state.ready} fonts=[${state.fonts}] -> ${file}`);
      await context.close();
    }
  }
} finally {
  await browser.close();
}
