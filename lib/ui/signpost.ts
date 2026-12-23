/**
 * The boards of the map's signpost (owner, 23 Dec 2026, "1 Signpost"): the places beside the islands a player can go to by now, in the
 * order they hang on the post. "The boards appear one by one: My farm after First Sprout, Shop with the first coins, and so on." Pure.
 */
import { farmIsOpen } from "@/lib/game/farmGate";
import type { Save } from "@/lib/save/types";

export type PlaceId = "farm" | "shop" | "skills" | "album" | "words";

export interface Place {
  readonly id: PlaceId;
  readonly name: string;
  readonly href: string;
  readonly open: (save: Save) => boolean;
}

const passedChallenges = (save: Save): number => Object.values(save.progress.objectives).filter((objective) => objective.status === "passed").length;

/** Only places whose page exists. */
export const PLACES: readonly Place[] = [
  { id: "farm", name: "My farm", href: "/farm", open: farmIsOpen },
  { id: "shop", name: "Shop", href: "/shop", open: (save) => save.coins.lifetime > 0 },
  // 1 challenge later than the farm, so a beginner never gets 2 new boards at once.
  { id: "skills", name: "Skill map", href: "/skills", open: (save) => passedChallenges(save) >= 2 },
  // From the third passed challenge on: by then there are enough words to look up.
  { id: "words", name: "Java words", href: "/words", open: (save) => passedChallenges(save) >= 3 },
  // With the second kind of crop: the first harvest already brings the shop, and a shelf with 1 thing on it has little to show.
  { id: "album", name: "Collections", href: "/album", open: (save) => Object.keys(save.coins.firstHarvest).length >= 2 },
];

export function openPlaces(save: Save): readonly Place[] {
  return PLACES.filter((place) => place.open(save));
}

/** Per browser: the places the player has gone to from the post, so a board glows only until its first press. */
export const VISITED_KEY = "farmbots.signpost.visited";

export function readVisited(text: string | null): readonly string[] {
  if (text === null) return [];
  try {
    const ids: unknown = JSON.parse(text);
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}
