// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/sortTrace.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The sorting demo's script, with no three.js in it: the real trace of the bubble sort that is written on the clipboard
// (screen.js), and the clock that decides when every step happens. The demo plays exactly this trace; nothing here knows
// about meshes, so tools/market-demo-check.mjs can compare it with an independent bubble sort.
//
//   boolean swapped = true;
//   while (swapped) { swapped = false;
//     for (int i = 0; i < 11; i++) { if (stacks[i] > stacks[i + 1]) { drone.swap(i, i + 1); swapped = true; } } }
//
// Every pass walks all 11 neighbour pairs (the loop never shortens), and the loop ends after the first pass with no swap.

export function bubbleTrace(start) {
  const a = start.slice();
  const steps = [];
  let passes = 0;
  let swaps = 0;
  let swapped = true;
  while (swapped) {
    swapped = false;
    passes += 1;
    for (let i = 0; i < a.length - 1; i++) {
      const swap = a[i] > a[i + 1];
      steps.push({ n: steps.length, pass: passes, i, swap, left: a[i], right: a[i + 1], swapsBefore: swaps });
      if (swap) {
        const x = a[i];
        a[i] = a[i + 1];
        a[i + 1] = x;
        swaps += 1;
        swapped = true;
      }
    }
  }
  return { steps, passes, swaps, compares: steps.length, final: a, start: start.slice() };
}

// Seconds per step. Pass 1 is the teaching pass: 0.55 s for a comparison, 0.7 s when it ends in a swap. Every later pass
// runs a fixed fraction of that, falling pass by pass until the last passes are a blur; the fractions are scaled together
// so the whole sort takes `sortSeconds`. Between passes there is a short breath (longest after pass 1) to place the gold.
const COMPARE_S = 0.55;
const SWAP_S = 0.7;
const MIN_STEP = 0.04;
const FRACTION = (pass) => (pass === 1 ? 1 : 0.55 * Math.pow(0.7, pass - 2));
const BREATH = (pass) => (pass === 1 ? 0.32 : Math.max(0.04, 0.2 * Math.pow(0.6, pass - 2)));

export function planTimes(trace, sortSeconds = 16.9) {
  const total = (k) => {
    let t = 0;
    for (const s of trace.steps) {
      const f = s.pass === 1 ? 1 : FRACTION(s.pass) * k;
      t += Math.max(MIN_STEP, (s.swap ? SWAP_S : COMPARE_S) * f);
    }
    for (let p = 1; p <= trace.passes; p++) t += BREATH(p);
    return t;
  };
  let lo = 0.05;
  let hi = 3;
  for (let n = 0; n < 40; n++) {
    const mid = (lo + hi) / 2;
    if (total(mid) > sortSeconds) hi = mid;
    else lo = mid;
  }
  const k = (lo + hi) / 2;
  let t = 0;
  const timed = [];
  const passEnds = [];
  for (const s of trace.steps) {
    const f = s.pass === 1 ? 1 : FRACTION(s.pass) * k;
    const dur = Math.max(MIN_STEP, (s.swap ? SWAP_S : COMPARE_S) * f);
    timed.push({ ...s, t0: t, dur });
    t += dur;
    const last = trace.steps[s.n + 1];
    if (!last || last.pass !== s.pass) {
      passEnds.push({ pass: s.pass, t });
      t += BREATH(s.pass);
    }
  }
  return { steps: timed, passEnds, length: t };
}
