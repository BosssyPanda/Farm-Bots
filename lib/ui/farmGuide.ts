/**
 * The "How it works" pages of the player's own farm, as the screen reads them (owner pick, 23 Dec 2026: a second tab on the clipboard
 * with every crop and machine that is open, its picture, its rule in 1 line and a small program). Pure. The real pages are FARM's
 * content (lib/content/farmGuide.ts); this module holds the screen's reading of it.
 */
export interface GuideWord {
  readonly word: string;
  /** 1 plain line, in the style of the "New code" cards. */
  readonly say: string;
}

export interface GuideProgram {
  readonly wrapper: "strategy-body" | "none";
  readonly files: readonly { readonly name: string; readonly lines: readonly string[] }[];
}

/** The shape of FARM's pages (lib/content/farmGuide.ts on sprint/farm-engine); the screen reads only these fields. */
export interface GuidePage {
  /** The page id; a crop id (WHEAT) or a machine's, matched with `guidePage`. */
  readonly id: string;
  readonly kind: "intro" | "crop" | "machine";
  readonly name: string;
  /** "crop:corn", "machine:price-ledger"; null on the 2 first pages and wheat. */
  readonly unlockId: string | null;
  readonly opens: { readonly challenge: string; readonly island: string | null } | null;
  /** The rule in 1 line (the approved words). */
  readonly rule: string;
  /** More plain lines under the rule; the 2 first pages carry their whole text here. */
  readonly more: readonly string[];
  /** The line under the name: "Pays 4 coins · grows in 6 steps"; may be empty on the first pages. */
  readonly paysLine: string;
  /** A sentence above the program when it needs something first (only the Sorting Shelf). */
  readonly before: string | null;
  readonly program: GuideProgram | null;
  readonly words: readonly GuideWord[];
}

/** The words of the screen around the pages (PROPOSALS). */
export const GUIDE_WORDS = {
  tab: "How it works",
  codeTab: "Farm.java",
  opensWith: (what: string): string => what,
  moreOpen: (count: number): string => `${count} more ${count === 1 ? "crop or machine opens" : "crops and machines open"} with the lesson challenges.`,
  newMark: "New",
  programLabel: "A small program",
  wordsLabel: "New words",
} as const;

export const isIntro = (page: GuidePage): boolean => page.kind === "intro";

/** The save's machine unlock ids that are spelled differently from the 3D farm's machine ids (and back). */
export const MACHINE_OF_UNLOCK: Readonly<Record<string, string>> = { "sprinkler-post": "sprinkler", "price-ledger": "price-board", "assembly-bench": "tractor-bench" };
const UNLOCK_OF_MACHINE: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(MACHINE_OF_UNLOCK).map(([unlock, farm]) => [farm, unlock]));

/** The id the 3D farm knows a page by (WHEAT, packing-press), for its picture and for a click on the field; null on the 2 first pages. */
export function farmIdOf(page: GuidePage): string | null {
  if (page.kind === "intro") return null;
  const [kind, id = ""] = (page.unlockId ?? page.id).split(":");
  return kind === "crop" ? id.toUpperCase() : (MACHINE_OF_UNLOCK[id] ?? id);
}

/** The page a click on a crop or machine of the field opens, or undefined (no page for it, or it is not open). */
export function pageOfFarmId(pages: readonly GuidePage[], farmId: string): GuidePage | undefined {
  return pages.find((page) => farmIdOf(page) === farmId || (page.unlockId !== null && page.unlockId === `machine:${UNLOCK_OF_MACHINE[farmId] ?? farmId}`));
}

/** The pages a player can open: the 2 first pages, what is open from the start, and what the unlock ids open, in guide order. */
export function openPagesOf(all: readonly GuidePage[], unlockIds: readonly string[]): readonly GuidePage[] {
  return all.filter((page) => page.kind === "intro" || page.unlockId === null || unlockIds.includes(page.unlockId));
}

/** How many crops and machines (the ones with an unlock id) are still closed. */
export function stillClosed(all: readonly GuidePage[], unlockIds: readonly string[]): number {
  return all.filter((page) => page.unlockId !== null && !unlockIds.includes(page.unlockId)).length;
}
