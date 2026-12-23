// Bossy's 16 skins (universe brief 5.2; ids fixed with the shop in orders/shop-ids.md). Loaded only when a skin is worn or shown:
// bossy.mjs imports this file on demand, so a player in Foreman Classic never downloads the models.
import { SKIN_BUILDERS } from './models.mjs';

export const SKIN_IDS = ['foreman-classic', 'straw-hat', 'overalls', 'rain-slicker', 'harvest-cloak', 'mechanic', 'dock-captain', 'lighthouse-keeper', 'miller', 'scholar', 'hedge-gardener', 'archivist', 'star-gazer', 'sky-pirate', 'cloud-surfer', 'golden-foreman'];

const made = new Map();
// The four parts and the rotors of a skin, in metres, for Bossy.setModel. Foreman Classic is null (his own model).
export function skinParts(id) {
  if (id === null || id === 'foreman-classic') return null;
  if (!SKIN_BUILDERS[id]) throw new Error(`unknown skin "${id}"`);
  if (!made.has(id)) made.set(id, SKIN_BUILDERS[id]());
  return made.get(id);
}

// Puts a skin on a Bossy made by createBossy: same body, same moves. null / "foreman-classic" puts the classic model back.
export function dressBossy(bossy, id) {
  const parts = skinParts(id);
  bossy.setModel(parts ?? undefined);
  return bossy;
}
