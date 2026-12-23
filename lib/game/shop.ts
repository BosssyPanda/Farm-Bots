/*
 * The shop's rules on the save (universe brief v2 section 5; owner pick "Catalogue", 2026-12-23). Pure: the save in, the save out.
 * Coins buy style only: no refunds and no selling. A skin is bought once and worn at once; a decoration can be bought in many
 * copies and each copy is put on the farm in a free place. Goods of an island that is still closed cannot be bought. The prices and the
 * islands that sell each good are content/economy/shop.ts; the coin and slot rules are lib/game/cosmetics.ts.
 */
import { DECORATIONS, SKINS, decorationById, skinById, thingById, type ShopIsland } from "@/content/economy/shop";
import { buyDecoration, buySkin, equip, move, place, remove } from "@/lib/game/cosmetics";
import { slotsAvailable } from "@/lib/save/schema";
import { type Result, type Save, fail } from "@/lib/save/types";

export type GoodKind = "skin" | "decoration";

export { DECORATIONS, SKINS };

/** True when the island that sells a good is open for this player. */
export function islandOpen(save: Save, island: ShopIsland): boolean {
  return island === "home-farm" || save.unlocks.islands.includes(island);
}

export function priceOf(kind: GoodKind, id: string): number | null {
  const good = kind === "skin" ? skinById(id) : decorationById(id);
  return good === undefined ? null : good.price;
}

/** How many more coins a good needs; 0 when the player can pay. */
export function coinsShort(save: Save, price: number): number {
  return Math.max(0, price - save.coins.count);
}

export function ownsSkin(save: Save, id: string): boolean {
  return id === "foreman-classic" || save.cosmetics.skins.includes(id);
}

/** The skin Bossy wears: the equipped one, or the foreman's own look. */
export function wornSkin(save: Save): string {
  return save.cosmetics.equipped ?? "foreman-classic";
}

/** Copies of a decoration the player owns that are not on the farm yet; there is 1 of every gift. */
export function unplacedCopies(save: Save, id: string): number {
  const owned = save.cosmetics.setRewards.includes(id) ? 1 : Object.prototype.hasOwnProperty.call(save.cosmetics.decorations, id) ? save.cosmetics.decorations[id] : 0;
  return owned - save.cosmetics.placed.filter((piece) => piece.item === id).length;
}

/**
 * Buys a good. A skin is worn at once. Fails, changing nothing, when the island that sells it is closed, the coins do not
 * reach, or a skin is owned already (so a second press never buys twice).
 */
/** A place on the farm as the shop reads it: its number and its size in blocks. */
export interface PlaceSize {
  readonly slot: number;
  readonly w: number;
  readonly d: number;
  /** Not seen from the placing camera: never offered. */
  readonly hidden?: boolean;
}

/** True when a thing of this footprint fits on a place, a quarter turn allowed. */
export function fitsPlace(footprint: { readonly w: number; readonly d: number }, place: PlaceSize): boolean {
  return (footprint.w <= place.w && footprint.d <= place.d) || (footprint.d <= place.w && footprint.w <= place.d);
}

/** The free places this decoration can go on: open, empty and big enough. Decides what "no free place" means. */
export function freeSlotsFor(save: Save, itemId: string, places: readonly PlaceSize[]): number[] {
  const item = thingById(itemId);
  if (item === undefined) return [];
  const free = new Set(freeSlots(save));
  return places.filter((place) => place.hidden !== true && free.has(place.slot) && fitsPlace(item.footprint, place)).map((place) => place.slot);
}

/**
 * Buys a good. With `places` given, a decoration is refused BEFORE any coin is spent when it could not be put down anywhere (no free
 * place it fits on) unless the player already holds a copy of it that is not placed yet.
 */
export function buyGood(save: Save, kind: GoodKind, id: string, now: number, places?: readonly PlaceSize[]): Result<Save> {
  if (kind === "decoration" && places !== undefined && unplacedCopies(save, id) <= 0 && freeSlotsFor(save, id, places).length === 0) {
    return fail("rejected", "There is no free place for that.");
  }
  return buyGoodUnchecked(save, kind, id, now);
}

function buyGoodUnchecked(save: Save, kind: GoodKind, id: string, now: number): Result<Save> {
  const good = kind === "skin" ? skinById(id) : decorationById(id);
  if (good === undefined) return fail("rejected", "That is not for sale.");
  if (!islandOpen(save, good.island)) return fail("rejected", "That island is not open yet.");
  if (kind === "decoration") return buyDecoration(save, id, good.price, now);
  const bought = buySkin(save, id, good.price, now);
  return bought.ok ? equip(bought.value, id, now) : bought;
}

export function wear(save: Save, id: string | null, now: number): Result<Save> {
  return equip(save, id === "foreman-classic" ? null : id, now);
}

/** The free places the farm has open, by number. */
export function freeSlots(save: Save): number[] {
  const taken = new Set(save.cosmetics.placed.map((piece) => piece.slot));
  const slots: number[] = [];
  for (let slot = 0; slot < slotsAvailable(save.unlocks.islands.length); slot += 1) if (!taken.has(slot)) slots.push(slot);
  return slots;
}

/**
 * Where a place is on the farm, in whole blocks from the centre: 6 across, rows of 4 blocks. A stand-in until the world's own
 * list of places (components/world/blocky/decor PLACES) is there; the save holds only the slot and these numbers.
 */
export function slotSpot(slot: number): { readonly x: number; readonly y: number } {
  return { x: (slot % 6) * 4 - 10, y: Math.floor(slot / 6) * 4 - 6 };
}

/** Puts a copy in a place. `spot` is the place's west and north edge in blocks (the world's PLACES); without it the stand-in spot is used. */
export function putOnFarm(save: Save, id: string, slot: number, now: number, spot: { readonly x: number; readonly y: number } = slotSpot(slot)): Result<Save> {
  return place(save, { item: id, slot, x: spot.x, y: spot.y, rotation: 0 }, now);
}

/** One quarter turn for the item in a slot. */
export function turnPlaced(save: Save, slot: number, now: number): Result<Save> {
  const piece = save.cosmetics.placed.find((entry) => entry.slot === slot);
  if (piece === undefined) return fail("rejected", "Nothing is placed in that slot.");
  return move(save, slot, { x: piece.x, y: piece.y, rotation: (piece.rotation + 1) % 4 }, now);
}

/** Takes the item back: the copy stays the player's. */
export function takeAway(save: Save, slot: number, now: number): Result<Save> {
  return remove(save, slot, now);
}
