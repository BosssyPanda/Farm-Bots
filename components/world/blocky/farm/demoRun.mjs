// A small recorded run in the shape of farm.d.mts (FarmStep), for pictures and the screen builder's first try: Bossy works row 2 east,
// harvesting and replanting, the sprinkler pulses, the cart rolls, the press thumps, the silo fills, and a full pumpkin row pays its wave.
// `at` is seconds of the film at speed 1; `bossy` is where he stands from then on. Deterministic: no random numbers.
export const DEMO_OPEN = { crops: ['WHEAT', 'CORN', 'CARROT', 'PUMPKIN', 'SUNFLOWER'], machines: ['seed-hopper', 'sprinkler', 'row-cart', 'packing-press', 'bin-silo'] };

const ROW = ['WHEAT', 'WHEAT', 'WHEAT', 'CORN', 'CORN', 'CARROT', 'CARROT', 'PUMPKIN', 'PUMPKIN', 'SUNFLOWER', 'SUNFLOWER', 'SUNFLOWER'];
const KIND = ['WHEAT', 'WHEAT', 'WHEAT', 'CORN', 'CORN', 'CARROT', 'CARROT', 'PUMPKIN', 'PUMPKIN', 'SUNFLOWER', 'SUNFLOWER', 'SUNFLOWER'];

/** The field the run starts on: row 2 and row 5 ripe, the others in every stage, moisture in 4 steps. */
export function demoField() {
  const tiles = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 12; x++) {
    const stage = y === 2 || y === 5 ? 3 : (x * 3 + y * 5) % 4;
    const crop = y === 5 ? 'PUMPKIN' : KIND[x];
    tiles.push({ crop, stage, moisture: [10, 35, 60, 90][(x + y * 2) % 4], number: undefined });
  }
  return { width: 12, height: 8, tiles };
}

/** The steps with their times, plus where Bossy stands. */
export function demoSteps() {
  const steps = []; const bossy = [];
  let t = 0.5, tick = 0;
  for (let x = 0; x < 12; x++) {
    bossy.push({ at: t, x, y: 2, dur: 0.24 });
    t += 0.26; tick += 1;
    steps.push({ at: t, step: { kind: 'harvest', t: tick, x, y: 2, crop: ROW[x], coins: { WHEAT: 2, CORN: x % 2 === 0 ? 8 : 4, CARROT: 3, PUMPKIN: 8, SUNFLOWER: 6 }[ROW[x]], bonus: ROW[x] === 'CORN' && x % 2 === 0 ? 'checkerboard' : null } });
    steps.push({ at: t + 0.12, step: { kind: 'plant', t: tick + 1, x, y: 2, crop: ROW[x] } });
    t += 0.14; tick += 2;
    if (x === 2 || x === 6 || x === 10) { steps.push({ at: t, step: { kind: 'sprinkler', t: tick, x, y: 2 } }); t += 0.34; tick += 2; }
    if (x === 4) steps.push({ at: t, step: { kind: 'cart', t: tick, x: 4, picked: true } });
    if (x === 8) steps.push({ at: t, step: { kind: 'cart', t: tick, x: 9, picked: true } });
  }
  bossy.push({ at: t + 0.2, x: 3, y: 5, dur: 0.9 });
  t += 1.2;
  steps.push({ at: t, step: { kind: 'pack', t: tick, crops: 12, packs: 2, coins: 10 } }); t += 0.7;
  steps.push({ at: t, step: { kind: 'silo', t: tick, bins: [3, 6, 2, 8, 1, 5, 4, 7] } }); t += 0.5;
  for (let x = 7; x <= 8; x++) { bossy.push({ at: t, x, y: 5, dur: 0.2 }); t += 0.22; steps.push({ at: t, step: { kind: 'harvest', t: tick, x, y: 5, crop: 'PUMPKIN', coins: x === 8 ? 28 : 8, bonus: x === 8 ? 'row' : null } }); t += 0.16; }
  steps.push({ at: t + 0.1, step: { kind: 'cart', t: tick, x: 11, picked: false } });
  return { steps, bossy, length: t + 1.2 };
}
