// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, shared/demo.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The scripted demo run (BRIEF.md section 6). It does not run player code: it plays a fixed sequence
// and announces each step on the bus, so the world, the page and the sound react as they will to real runs.
// Code-card lines: 1 comment, 2 for row, 3 for col, 4 plant, 5 moveEast, 6 }, 7 moveSouth, 8 }, 9 comment,
// 10 while harvest, 11 moveEast, 12 }.

import { Timeline, ease } from './util.mjs';

const PLANT_STEP = 0.125; // 8 tiles per second
const HARVEST_STEP = 0.1; // 10 tiles per second
const ROWS = 3;

export function createDemo(ctx) {
  const tl = new Timeline();
  const bus = ctx.bus;
  const f = ctx.field;
  let running = false;
  let wheat = 0;
  const tileX = (c) => f.x0 + c + 0.5;
  const tileZ = (r) => f.z0 + r + 0.5;

  function run() {
    if (running) return;
    running = true;
    wheat = 0;
    tl.clear();
    const bossy = ctx.world.bossy;
    bus.emit('run:start', {});
    bus.emit('count', { wheat });
    bus.emit('run:line', { line: 1 });
    bossy.cheer(false);
    bossy.moveTo(tileX(0), tileZ(0), 0.6, ease.inOutCubic);

    let t = 1.0;
    // ---- plant three rows, west to east
    tl.at(t - 0.05, () => bus.emit('run:phase', { phase: 'plant' }));
    for (let r = 0; r < ROWS; r++) {
      const rowStart = t;
      tl.at(rowStart, () => {
        bus.emit('run:line', { line: 2 });
        bossy.moveTo(tileX(f.cols - 1), tileZ(r), (f.cols - 1) * PLANT_STEP, ease.linear);
      });
      for (let c = 0; c < f.cols; c++) {
        tl.at(rowStart + c * PLANT_STEP, () => {
          bus.emit('run:line', { line: 4 });
          bossy.dip();
          bus.emit('tile:plant', { c, r, x: tileX(c), z: tileZ(r), step: c });
        });
        tl.at(rowStart + c * PLANT_STEP + PLANT_STEP * 0.5, () => bus.emit('run:line', { line: 5 }));
      }
      t = rowStart + f.cols * PLANT_STEP;
      if (r < ROWS - 1) {
        tl.at(t, () => {
          bus.emit('run:line', { line: 7 });
          bossy.moveTo(tileX(0), tileZ(r + 1), 0.5, ease.inOutCubic);
        });
        t += 0.56;
      }
    }

    // ---- the wheat ripens under a golden wave
    tl.at(t + 0.15, () => bus.emit('run:line', { line: 9 }));
    tl.at(t + 0.3, () => bus.emit('run:phase', { phase: 'grow' }));
    t += 0.3 + 1.6 + 0.45;

    // ---- harvest, snaking back
    tl.at(t - 0.05, () => bus.emit('run:phase', { phase: 'harvest' }));
    for (let i = 0; i < ROWS; i++) {
      const r = ROWS - 1 - i;
      const eastward = i % 2 === 1;
      const rowStart = t;
      const from = eastward ? 0 : f.cols - 1;
      const to = eastward ? f.cols - 1 : 0;
      tl.at(rowStart, () => {
        bus.emit('run:line', { line: 10 });
        bossy.moveTo(tileX(to), tileZ(r), (f.cols - 1) * HARVEST_STEP, ease.linear);
      });
      for (let k = 0; k < f.cols; k++) {
        const c = from + (eastward ? k : -k);
        tl.at(rowStart + k * HARVEST_STEP, () => {
          wheat += 1;
          bus.emit('run:line', { line: k % 2 === 0 ? 10 : 11 });
          bus.emit('tile:harvest', { c, r, x: tileX(c), z: tileZ(r), step: k });
          bus.emit('count', { wheat });
        });
      }
      t = rowStart + f.cols * HARVEST_STEP;
      if (i < ROWS - 1) {
        tl.at(t, () => bossy.moveTo(tileX(to), tileZ(r - 1), 0.28, ease.inOutCubic));
        t += 0.32;
      }
    }

    // ---- the win moment
    tl.at(t + 0.1, () => bus.emit('run:line', { line: 12 }));
    tl.at(t + 0.4, () => {
      bus.emit('run:line', { line: null });
      bus.emit('run:phase', { phase: 'win' });
      bus.emit('run:win', {});
      bossy.moveTo(tileX(5), tileZ(1), 0.5, ease.inOutCubic);
    });
    tl.at(t + 1.0, () => bossy.victoryLoop(1.6, 2.6, () => bossy.cheer(true)));
    tl.at(t + 9.4, () => {
      bossy.cheer(false);
      bossy.moveTo(tileX(0), tileZ(0), 1.2, ease.inOutCubic);
      running = false;
      bus.emit('run:end', {});
    });
    demo.length = t + 9.4;
  }

  const demo = {
    run,
    update(dt) {
      tl.update(dt);
    },
    get running() {
      return running;
    },
    length: 23,
    // Jump the timeline forward (used to take pictures of a given moment).
    skip(seconds) {
      const step = 1 / 30;
      for (let s = 0; s < seconds; s += step) ctx.stepOnce(step);
    },
  };
  return demo;
}
