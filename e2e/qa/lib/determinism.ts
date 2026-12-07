import type { BrowserContext } from "@playwright/test";

/**
 * Test-only init script that makes the v1 scene render identically on every load,
 * without editing v1 code (v1 files are read-only for M2 lanes):
 *
 * 1. Math.random is replaced by a seeded mulberry32, so v1's procedural scenery
 *    (clouds, rocks, flowers) is placed the same way every time.
 * 2. Inside requestAnimationFrame callbacks, performance.now() advances exactly
 *    1000/60 ms per rendered frame. v1 measures its own FPS during the first 1.5 s
 *    and drops ambient occlusion and god-rays below 45 fps; with a fixed frame
 *    clock that probe always reads 60 fps, whatever the machine load. Outside
 *    frame callbacks performance.now() stays real, so React and Next keep their
 *    normal scheduling.
 *
 * Used only by baseline and visual-diff specs, never by the app.
 */
export const DETERMINISM_INIT_SCRIPT = `(() => {
  let seed = 0x2f6b1d3a >>> 0;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const realRaf = window.requestAnimationFrame.bind(window);
  const realNow = performance.now.bind(performance);
  let virtualNow = realNow();
  let inFrame = false;
  let queue = [];
  let scheduled = false;
  let nextId = 1;

  performance.now = () => (inFrame ? virtualNow : realNow());

  window.requestAnimationFrame = (callback) => {
    const id = nextId++;
    queue.push({ id, callback });
    if (!scheduled) {
      scheduled = true;
      realRaf(() => {
        scheduled = false;
        virtualNow += 1000 / 60;
        const due = queue;
        queue = [];
        inFrame = true;
        try {
          for (const entry of due) entry.callback(virtualNow);
        } finally {
          inFrame = false;
        }
      });
    }
    return id;
  };

  window.cancelAnimationFrame = (id) => {
    queue = queue.filter((entry) => entry.id !== id);
  };
})();`;

/**
 * Applies the determinism script to every page the context opens.
 * `skipDraws` discards that many numbers from the seeded sequence before the page
 * runs: a control that shows how much the picture changes when only the random
 * scenery placement shifts (three.js itself draws 4 numbers per object ID).
 */
export async function makeDeterministic(
  context: BrowserContext,
  options: { skipDraws?: number } = {},
): Promise<void> {
  await context.addInitScript(DETERMINISM_INIT_SCRIPT);
  const skip = Math.max(0, Math.floor(options.skipDraws ?? 0));
  if (skip > 0) await context.addInitScript(`(() => { for (let i = 0; i < ${skip}; i++) Math.random(); })();`);
}
