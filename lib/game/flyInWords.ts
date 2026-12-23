/*
 * The words of "Bossy flies in" (order fly-in): all 10 crops, 9 machines, 3 field steps, the farm itself and 9 titles, plain and
 * short; a machine says what it does in at most 8 words. Proposals for the owner to read. Loaded only when something opens.
 */
import { CROP_VALUE, FARM_FIELD_SIZES, LEVEL_TITLES, LEVELS_PER_TITLE } from "@/content/economy/params";
import type { FlyInItem } from "./flyInPending";

export interface FlyInWords {
  readonly headline: string;
  readonly detail: string;
  /** The short form, for a thing that is not the large one on the sign. */
  readonly short: string;
}

export const CROP_NAMES: Readonly<Record<string, string>> = {
  wheat: "Wheat", corn: "Corn", carrot: "Carrot", pumpkin: "Pumpkin", sunflower: "Sunflower", berry: "Berry", petal: "Petal flower", melon: "Melon", clover: "Clover", gourd: "Merging gourd",
};

export const MACHINES: Readonly<Record<string, { readonly name: string; readonly does: string }>> = {
  "seed-hopper": { name: "Seed Hopper", does: "The hopper plants seeds for you." },
  sprinkler: { name: "Sprinkler Post", does: "The post waters the tiles around it." },
  "row-cart": { name: "Row Cart", does: "The cart picks a whole row for you." },
  "packing-press": { name: "Packing Press", does: "The press packs 6 crops into one pack." },
  "bin-silo": { name: "Bin Silo", does: "The silo keeps crops and pays for them." },
  "price-board": { name: "Price Board", does: "The board shows prices; fewer probes pay more." },
  "sorting-shelf": { name: "Sorting Shelf", does: "The shelf puts melons in size order." },
  "crate-stacker": { name: "Crate Stacker", does: "The stacker loads crates onto the truck." },
  "tractor-bench": { name: "Tractor Bench", does: "The bench sends a tractor down each row." },
};

export function wordsOf(entry: FlyInItem): FlyInWords {
  if (entry.kind === "farm") return { headline: "Your own farm is open", detail: "A field of your own, with crops and coins.", short: "Your own farm" };
  if (entry.kind === "crop") {
    const name = CROP_NAMES[entry.id] ?? entry.id;
    const coins = CROP_VALUE[entry.id.toUpperCase()] ?? 1;
    return { headline: `${name} is open now`, detail: `A new crop for your farm: ${coins} ${coins === 1 ? "coin" : "coins"} a harvest.`, short: name };
  }
  if (entry.kind === "machine") {
    const machine = MACHINES[entry.id];
    const name = machine?.name ?? entry.id;
    return { headline: `${name} is open now`, detail: machine?.does ?? "A new machine for your farm.", short: name };
  }
  if (entry.kind === "field") {
    const [w, h] = entry.id.split("x").map(Number);
    const tiles = (w ?? 0) * (h ?? 0);
    return { headline: "Your field is bigger now", detail: `${w} by ${h} tiles: ${tiles} tiles to work.`, short: `Field ${w} by ${h}` };
  }
  const index = Number(entry.id);
  const title = LEVEL_TITLES[index] ?? "";
  const level = index * LEVELS_PER_TITLE + 1;
  return { headline: `Level ${level} · ${title}`, detail: "A new title for you.", short: `Level ${level} · ${title}` };
}

/** What the sign says: the large first thing, its line, and the other things (at most 3) as the short words of small yellow planks. */
export interface FlyInSign {
  readonly headline: string;
  readonly detail: string;
  readonly also: ReadonlyArray<string>;
}

export function signOf(items: ReadonlyArray<FlyInItem>): FlyInSign | null {
  const [first, ...rest] = items;
  if (first === undefined) return null;
  const main = wordsOf(first);
  return { headline: main.headline, detail: main.detail, also: rest.slice(0, 3).map((entry) => wordsOf(entry).short) };
}

export const FIELD_STEPS = FARM_FIELD_SIZES.slice(1).map((size) => `${size.width} by ${size.height}`);
