/*
 * Skins, decorations and placement (universe brief v2 sections 5.2, 5.3 and 5.9). Coins buy only style. A
 * decoration can be bought in many copies, each copy at its price; each placed copy is one record with its own
 * slot. The five set rewards are one of a kind, not sold, placeable once. Slots: 12 from the start, plus 6 for
 * each island opened after the first, 60 at most. Prices are passed by the caller until the price table
 * exists (item U9); whether an item's island is open is the caller's rule too.
 */

import { MAX_DECORATION_COPIES, PLACE_COORD_MAX, SLOTS_MAX } from "@/content/economy/params";
import {
  ITEM_ID_PATTERN,
  MAX_DECORATION_ITEMS,
  MAX_SET_REWARDS,
  MAX_SKINS,
  type PlacedItem,
  type Result,
  type Save,
  fail,
  ok,
} from "@/lib/save/types";
import { slotsAvailable } from "@/lib/save/schema";

const validId = (id: string): boolean => ITEM_ID_PATTERN.test(id) && id !== "__proto__";
const validPrice = (price: number): boolean => Number.isSafeInteger(price) && price >= 0;

function spend(save: Save, price: number): Save["coins"] | null {
  return save.coins.count >= price ? { ...save.coins, count: save.coins.count - price } : null;
}

export function buySkin(save: Save, skinId: string, price: number, now: number): Result<Save> {
  if (!validId(skinId) || !validPrice(price)) {
    return fail("rejected", "That is not a skin and a price.");
  }
  if (save.cosmetics.skins.includes(skinId)) {
    return fail("rejected", "That skin is owned already.");
  }
  if (save.cosmetics.skins.length >= MAX_SKINS) {
    return fail("rejected", "The save holds too many skins.");
  }
  const coins = spend(save, price);
  if (coins === null) {
    return fail("rejected", "Not enough coins.");
  }
  return ok({ ...save, updatedAt: now, coins, cosmetics: { ...save.cosmetics, skins: [...save.cosmetics.skins, skinId] } });
}

/** Buys one more copy of a decoration, at its price. */
export function buyDecoration(save: Save, itemId: string, price: number, now: number): Result<Save> {
  if (!validId(itemId) || !validPrice(price)) {
    return fail("rejected", "That is not a decoration and a price.");
  }
  if (save.cosmetics.setRewards.includes(itemId)) {
    return fail("rejected", "That item is a one-of-a-kind reward, not sold.");
  }
  const owned = Object.prototype.hasOwnProperty.call(save.cosmetics.decorations, itemId) ? save.cosmetics.decorations[itemId] : 0;
  if (owned === 0 && Object.keys(save.cosmetics.decorations).length >= MAX_DECORATION_ITEMS) {
    return fail("rejected", "The save holds too many kinds of decoration.");
  }
  if (owned >= MAX_DECORATION_COPIES) {
    return fail("rejected", `${MAX_DECORATION_COPIES} copies is the most there are slots for.`);
  }
  const coins = spend(save, price);
  if (coins === null) {
    return fail("rejected", "Not enough coins.");
  }
  return ok({ ...save, updatedAt: now, coins, cosmetics: { ...save.cosmetics, decorations: { ...save.cosmetics.decorations, [itemId]: owned + 1 } } });
}

/** Gives a one-of-a-kind set reward, once. Granting it again changes nothing. */
export function grantSetReward(save: Save, rewardId: string, now: number): Result<Save> {
  if (!validId(rewardId)) {
    return fail("rejected", "That is not a reward id.");
  }
  if (save.cosmetics.setRewards.includes(rewardId)) {
    return ok(save);
  }
  if (Object.prototype.hasOwnProperty.call(save.cosmetics.decorations, rewardId)) {
    return fail("rejected", "That id is a decoration for sale.");
  }
  if (save.cosmetics.setRewards.length >= MAX_SET_REWARDS) {
    return fail("rejected", "The save holds too many rewards.");
  }
  return ok({ ...save, updatedAt: now, cosmetics: { ...save.cosmetics, setRewards: [...save.cosmetics.setRewards, rewardId] } });
}

/** Wears an owned skin, or null for the default look. */
export function equip(save: Save, skinId: string | null, now: number): Result<Save> {
  if (skinId !== null && !save.cosmetics.skins.includes(skinId)) {
    return fail("rejected", "That skin is not owned.");
  }
  if (save.cosmetics.equipped === skinId) {
    return ok(save);
  }
  return ok({ ...save, updatedAt: now, cosmetics: { ...save.cosmetics, equipped: skinId } });
}

function copiesOwned(save: Save, itemId: string): number {
  if (save.cosmetics.setRewards.includes(itemId)) {
    return 1;
  }
  return Object.prototype.hasOwnProperty.call(save.cosmetics.decorations, itemId) ? save.cosmetics.decorations[itemId] : 0;
}

function pieceProblem(piece: PlacedItem): string | null {
  const inRange = (value: number): boolean => Number.isInteger(value) && Math.abs(value) <= PLACE_COORD_MAX;
  if (!Number.isInteger(piece.slot) || piece.slot < 0 || piece.slot >= SLOTS_MAX) {
    return `A slot is a whole number from 0 to ${SLOTS_MAX - 1}.`;
  }
  if (!inRange(piece.x) || !inRange(piece.y)) {
    return `A position is a whole number of blocks within ${PLACE_COORD_MAX} of the centre.`;
  }
  if (!Number.isInteger(piece.rotation) || piece.rotation < 0 || piece.rotation > 3) {
    return "A rotation is 0 to 3 quarter turns.";
  }
  return null;
}

/** Places one owned copy in a free slot that the player's islands have opened. */
export function place(save: Save, piece: PlacedItem, now: number): Result<Save> {
  if (!validId(piece.item)) {
    return fail("rejected", "That is not an item id.");
  }
  const problem = pieceProblem(piece);
  if (problem !== null) {
    return fail("rejected", problem);
  }
  const available = slotsAvailable(save.unlocks.islands.length);
  if (piece.slot >= available) {
    return fail("rejected", `Only ${available} slots are open; more open with new islands.`);
  }
  if (save.cosmetics.placed.some((other) => other.slot === piece.slot)) {
    return fail("rejected", "That slot is taken.");
  }
  if (save.cosmetics.placed.filter((other) => other.item === piece.item).length >= copiesOwned(save, piece.item)) {
    return fail("rejected", "Every copy of that item is placed already, or it is not owned.");
  }
  const placed: PlacedItem = { item: piece.item, slot: piece.slot, x: piece.x, y: piece.y, rotation: piece.rotation };
  return ok({ ...save, updatedAt: now, cosmetics: { ...save.cosmetics, placed: [...save.cosmetics.placed, placed] } });
}

/** Moves or turns the item in a slot (the slot stays). */
export function move(save: Save, slot: number, to: { readonly x: number; readonly y: number; readonly rotation: number }, now: number): Result<Save> {
  const index = save.cosmetics.placed.findIndex((entry) => entry.slot === slot);
  if (index < 0) {
    return fail("rejected", "Nothing is placed in that slot.");
  }
  const current = save.cosmetics.placed[index];
  const moved: PlacedItem = { item: current.item, slot, x: to.x, y: to.y, rotation: to.rotation };
  const problem = pieceProblem(moved);
  if (problem !== null) {
    return fail("rejected", problem);
  }
  const placed = save.cosmetics.placed.map((entry, at) => (at === index ? moved : entry));
  return ok({ ...save, updatedAt: now, cosmetics: { ...save.cosmetics, placed } });
}

/** Takes the item in a slot back (the copy stays owned). */
export function remove(save: Save, slot: number, now: number): Result<Save> {
  if (!save.cosmetics.placed.some((entry) => entry.slot === slot)) {
    return fail("rejected", "Nothing is placed in that slot.");
  }
  return ok({ ...save, updatedAt: now, cosmetics: { ...save.cosmetics, placed: save.cosmetics.placed.filter((entry) => entry.slot !== slot) } });
}
