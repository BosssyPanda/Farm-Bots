// The places on Home Farm while the shop is placing something (owner pick "Catalogue", 2026-12-23): the shop says which places to show
// as glowing wooden pegs (free ones) and which stand taken, the world draws the pegs and reports where each place is on the screen, and
// the shop lays real, focusable buttons over those spots. One value for the page, like shared/equipped.mjs.
let current = [];
const watchers = new Set();
let sink = null;
const putWatchers = new Set();

/** The places to show: `[{ slot, x, y, w, d, h, kind }]` (blocks, as decor PLACES; kind "free" or "standing"). [] shows none. */
export const getPegs = () => current;

export function setPegs(list) {
  const next = Array.isArray(list) ? list : [];
  if (JSON.stringify(next) === JSON.stringify(current)) return;
  current = next;
  for (const w of [...watchers]) {
    const target = w.ref.deref();
    if (!target) watchers.delete(w);
    else w.fn(target, next);
  }
}

export function watchPegs(target, fn) {
  const w = { ref: new WeakRef(target), fn };
  watchers.add(w);
  return () => watchers.delete(w);
}

/** The world reports each shown place's spot in CSS pixels: `[{ slot, kind, x, y }]`; the shop's buttons follow it. */
export function setPegSink(fn) {
  sink = fn;
}
export function sendPegScreens(list) {
  sink?.(list);
}

/** The shop tells the world a thing was just put down in a slot: a small hop of dust there. */
export function announcePut(slot) {
  for (const fn of [...putWatchers]) fn(slot);
}
export function onPut(fn) {
  putWatchers.add(fn);
  return () => putWatchers.delete(fn);
}

// The thing being placed, shown half see-through on the place under the pointer or in focus: { slot, item } or null.
let ghost = null;
const ghostWatchers = new Set();
export const getGhost = () => ghost;
export function setGhost(next) {
  if (JSON.stringify(next) === JSON.stringify(ghost)) return;
  ghost = next;
  for (const w of [...ghostWatchers]) {
    const target = w.ref.deref();
    if (!target) ghostWatchers.delete(w);
    else w.fn(target, next);
  }
}
export function watchGhost(target, fn) {
  const w = { ref: new WeakRef(target), fn };
  ghostWatchers.add(w);
  return () => ghostWatchers.delete(w);
}
