// The skin Bossy wears, one value for the whole page (save.cosmetics.equipped; null = Foreman Classic). The save's reader
// (lib/ui/skinSync.ts) writes it; every Bossy made by createBossy reads it when it is made and follows each change at once.
// A subscriber is held weakly (by the object it dresses), so a Bossy taken out of its scene is simply forgotten.
let current = null;
const watchers = new Set();

export const getEquippedSkin = () => current;

export function setEquippedSkin(id) {
  const next = id === undefined || id === 'foreman-classic' ? null : id;
  if (next === current) return;
  current = next;
  for (const w of [...watchers]) {
    const target = w.ref.deref();
    if (!target) watchers.delete(w);
    else w.fn(target, next);
  }
}

// `fn(target, id)` runs on each change while `target` is alive; the returned function stops it.
export function watchEquippedSkin(target, fn) {
  const w = { ref: new WeakRef(target), fn };
  watchers.add(w);
  return () => watchers.delete(w);
}

// The decorations placed on Home Farm (save.cosmetics.placed: [{ item, slot, x, y, rotation }]), the same way.
let placed = [];
const placedWatchers = new Set();

export const getPlacedDecor = () => placed;

export function setPlacedDecor(list) {
  const next = Array.isArray(list) ? list : [];
  if (JSON.stringify(next) === JSON.stringify(placed)) return;
  placed = next;
  for (const w of [...placedWatchers]) {
    const target = w.ref.deref();
    if (!target) placedWatchers.delete(w);
    else w.fn(target, next);
  }
}

export function watchPlacedDecor(target, fn) {
  const w = { ref: new WeakRef(target), fn };
  placedWatchers.add(w);
  return () => placedWatchers.delete(w);
}
