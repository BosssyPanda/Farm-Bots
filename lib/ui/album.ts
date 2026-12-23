/**
 * The album "Collections" as a shelf in the barn (the owner's pick of 23 Dec 2026, "Shelf in the barn"): 5 pages, each a shelf, and the
 * state of every thing on them read from the save: found (real model, full colour) or not yet (a dark shape). Pure functions over the
 * save and the registry. What the album does NOT hold today (told in the report): the date a crop, machine, skin or decoration was
 * first found (album.seen holds ids only; only badges carry a date), the badge ids and rules of the plan (levels, first 100 coins, crates).
 * What the save does hold is used as it is: unlocks.ids (crop:, machine:), cosmetics (skins, decorations), progress (mastered concepts),
 * streak.best and album.badges; a full shelf is recorded in album.sets (the page id) with its gift in cosmetics.setRewards.
 */
import { DECORATIONS, SKINS } from "@/content/economy/shop";
import { completeSet } from "@/lib/game/album";
import { grantSetReward } from "@/lib/game/cosmetics";
import { CROP_NAMES, MACHINES as FARM_MACHINES } from "@/lib/game/flyInWords";
import type { Save } from "@/lib/save/types";
import { ISLAND_IDS } from "@/components/world/islands/registry";
import { islandConceptCodes } from "./concepts";
import opens from "./albumOpens.json";

export const ALBUM_PAGES = ["crops", "machines", "skins", "decorations", "badges"] as const;
export type AlbumPage = (typeof ALBUM_PAGES)[number];

export interface AlbumItem {
  readonly id: string;
  readonly page: AlbumPage;
  /** What it is called once found (and before, when the shop already shows the name). */
  readonly name: string;
  readonly found: boolean;
  /** Whether the name shows while not found: the shop names its skins and decorations. */
  readonly named: boolean;
  /** "Opens with the challenge Valve Check", "In the shop": shown on pointing at a thing not found. */
  readonly opens: string;
  /** Epoch ms of the day it was found, when the save knows it (badges only). */
  readonly at: number | null;
}

export interface AlbumShelf {
  readonly page: AlbumPage;
  readonly title: string;
  readonly items: readonly AlbumItem[];
  readonly found: number;
  readonly full: boolean;
  /** The gift a full shelf gives (a decoration id, not sold) and whether it was opened already. */
  readonly gift: { readonly id: string; readonly name: string; readonly opened: boolean };
}

export const PAGE_TITLES: Readonly<Record<AlbumPage, string>> = { crops: "Crops", machines: "Machines", skins: "Skins", decorations: "Decorations", badges: "Badges" };

const GIFTS: Readonly<Record<AlbumPage, { id: string; name: string }>> = {
  crops: { id: "golden-scarecrow", name: "Golden Scarecrow" },
  machines: { id: "brass-windsock", name: "Brass Windsock" },
  skins: { id: "wardrobe-mirror", name: "Wardrobe Mirror" },
  decorations: { id: "stone-path", name: "Stone Path" },
  badges: { id: "archipelago-flag", name: "Archipelago Flag" },
};

const OPENS = opens as Readonly<Record<string, string>>;
const challenge = (unlock: string): string => `Opens with the challenge ${OPENS[unlock] ?? "on its island"}`;

const CROPS = ["wheat", "corn", "carrot", "pumpkin", "sunflower", "berry", "petal", "melon", "clover", "gourd"] as const;
/** [the model's id (components/world/blocky/farm), the unlock id the save holds]; the names are the farm's own (lib/game/flyInWords.ts). */
const MACHINES: ReadonlyArray<readonly [string, string]> = [
  ["seed-hopper", "seed-hopper"],
  ["sprinkler", "sprinkler-post"],
  ["row-cart", "row-cart"],
  ["packing-press", "packing-press"],
  ["bin-silo", "bin-silo"],
  ["price-board", "price-ledger"],
  ["sorting-shelf", "sorting-shelf"],
  ["crate-stacker", "crate-stacker"],
  ["tractor-bench", "assembly-bench"],
];
/** Days in a row that earn a medal. */
export const STREAK_MEDALS = [3, 7, 30, 100] as const;

export const ISLAND_NAMES: Readonly<Record<string, string>> = {
  "home-farm": "Home Farm",
  "market-town": "Market Town",
  "clockwork-workshop": "Clockwork Workshop",
  "harbor-warehouse": "Harbor Warehouse",
  "archive-tower": "Archive Tower",
  "signal-lighthouse": "Signal Lighthouse",
  "windmill-works": "Windmill Works",
  "hedge-maze": "Hedge Maze",
  observatory: "Observatory",
};

function item(page: AlbumPage, id: string, name: string, found: boolean, named: boolean, opensText: string, at: number | null = null): AlbumItem {
  return { id, page, name, found, named, opens: opensText, at };
}

/** The 5 shelves for a save (null: nothing found yet; Wheat, the Foreman Classic skin and nothing else are always there). */
export function albumShelves(save: Save | null): readonly AlbumShelf[] {
  const masteredAll = (island: string): boolean => save !== null && islandMastered(save, island);
  const unlocked = new Set(save?.unlocks.ids ?? []);
  const skins = new Set(["foreman-classic", ...(save?.cosmetics.skins ?? [])]);
  const decorations = save?.cosmetics.decorations ?? {};
  const earned = new Map((save?.album.badges ?? []).map((badge) => [badge.id, badge.at]));
  const harvested = save?.coins.firstHarvest ?? {};
  const crops = CROPS.map((id) => item("crops", id, CROP_NAMES[id] ?? id, id === "wheat" || unlocked.has(`crop:${id}`), false, challenge(`crop:${id}`), harvested[id] ?? harvested[id.toUpperCase()] ?? null));
  const machines = MACHINES.map(([id, unlock]) => item("machines", id, FARM_MACHINES[id]?.name ?? id, unlocked.has(`machine:${unlock}`), false, challenge(`machine:${unlock}`)));
  const skinItems = SKINS.map((skin) => item("skins", skin.id, skin.name, skins.has(skin.id), true, "In the shop"));
  const decorItems = DECORATIONS.map((decoration) => item("decorations", decoration.id, decoration.name, (decorations[decoration.id] ?? 0) > 0, true, "In the shop"));
  const medals: AlbumItem[] = ISLAND_IDS.map((island) => {
    const id = `island-${island}`;
    return item("badges", id, `${ISLAND_NAMES[island] ?? island} medal`, earned.has(id) || masteredAll(island), true, `Master every topic on ${ISLAND_NAMES[island] ?? island}`, earned.get(id) ?? null);
  });
  const best = save?.streak.best ?? 0;
  const streaks = STREAK_MEDALS.map((days) => {
    const id = `streak-${days}`;
    return item("badges", id, `${days} days in a row`, earned.has(id) || best >= days, true, `Play ${days} days in a row`, earned.get(id) ?? null);
  });
  const known = new Set([...medals, ...streaks].map((badge) => badge.id));
  const extra = (save?.album.badges ?? []).filter((badge) => !known.has(badge.id)).map((badge) => item("badges", badge.id, badge.id.replace(/[-_]/g, " "), true, true, "", badge.at));
  const byPage: Record<AlbumPage, readonly AlbumItem[]> = { crops, machines, skins: skinItems, decorations: decorItems, badges: [...medals, ...streaks, ...extra] };
  return ALBUM_PAGES.map((page) => {
    const items = byPage[page];
    const found = items.filter((entry) => entry.found).length;
    const gift = GIFTS[page];
    const opened = save !== null && save.album.sets.includes(page) && save.cosmetics.setRewards.includes(gift.id);
    return { page, title: PAGE_TITLES[page], items, found, full: found === items.length, gift: { ...gift, opened } };
  });
}

/** True when every topic of the island has been mastered (the island's medal). */
export function islandMastered(save: Save, island: string): boolean {
  const codes = islandConceptCodes(island as never);
  return codes.length > 0 && codes.every((code) => save.progress.concepts[code]?.mastered === true);
}

/** "Crops 5 of 10" for the tab (badges: "7 found"). */
export function tabCount(shelf: AlbumShelf): string {
  return shelf.page === "badges" ? `${shelf.found} found` : `${shelf.found} of ${shelf.items.length}`;
}

/**
 * Opens a full shelf's gift, once: the page is recorded in album.sets and the gift goes to cosmetics.setRewards (lib/game/album.ts and
 * cosmetics.ts, the rules that exist). The same save when the shelf is not full or the gift was opened already.
 */
export function openGift(save: Save, page: AlbumPage, shelves: readonly AlbumShelf[], now: number): Save {
  const shelf = shelves.find((entry) => entry.page === page);
  if (shelf === undefined || !shelf.full || shelf.gift.opened) return save;
  const done = completeSet(save, page, now);
  if (!done.ok) return save;
  const given = grantSetReward(done.value, shelf.gift.id, now);
  return given.ok ? given.value : save;
}
