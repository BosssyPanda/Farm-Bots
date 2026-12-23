/**
 * The "How it works" pages of the player's own farm, as the screen reads them (owner pick, 23 Dec 2026: a second tab on the clipboard
 * with every crop and machine that is open, its picture, its rule in 1 line and a small program). Pure. The real pages are FARM's
 * content (lib/content/farmGuide.ts, branch sprint/farm-engine); until it is merged the screen holds the 2 sample pages in
 * `SAMPLE_PAGES`, marked as samples in their id list, and `pagesFor` takes the content's pages when `pages` is given.
 */
export interface GuideWord {
  readonly word: string;
  /** 1 plain line, in the style of the "New code" cards. */
  readonly says: string;
}

export interface GuidePage {
  /** A crop id (WHEAT), a machine id (packing-press), or "field" / "soil" for the 2 first pages. */
  readonly id: string;
  readonly name: string;
  /** The rule in 1 line (the approved words). */
  readonly rule: string;
  /** "Pays 4 coins · grows in 6 steps"; null on the first pages. */
  readonly numbers: string | null;
  /** "Corn opens with the lesson Remainders."; null when it is open from the start. */
  readonly opens: string | null;
  /** The small program, as it stands in the file. */
  readonly program: string;
  readonly words: readonly GuideWord[];
}

/** The ids of the 2 first pages, which are always there and come first. */
export const FIRST_PAGES = ["field", "soil"] as const;

/** SAMPLE pages (2 of the 21), written for the screen to be built against; FARM's content replaces them. */
export const SAMPLE_PAGES: readonly GuidePage[] = [
  {
    id: "field",
    name: "Your field",
    rule: "Crops grow only while Bossy works. A move takes 1 step, planting and harvesting take 2, and drone.rest() waits 1 step.",
    numbers: null,
    opens: null,
    program: "drone.plant(Crop.WHEAT);\ndrone.rest();\ndrone.rest();\ndrone.rest();\ndrone.rest();\ndrone.harvest();",
    words: [{ word: "drone.rest()", says: "Waits 1 step. Nothing else happens." }],
  },
  {
    id: "WHEAT",
    name: "Wheat",
    rule: "Wheat is ripe 4 steps after it is planted, and pays every time you harvest it.",
    numbers: "Pays 2 coins · grows in 4 steps",
    opens: null,
    program: "drone.plant(Crop.WHEAT);\ndrone.moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.rest();\ndrone.rest();\ndrone.rest();\ndrone.moveWest();\ndrone.harvest();\ndrone.moveEast();\ndrone.harvest();",
    words: [{ word: "Crop.WHEAT", says: "The crop wheat." }],
  },
];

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

/** The pages to show: the 2 first pages, then every open crop and machine that has a page, in the order of `all`. */
export function pagesFor(all: readonly GuidePage[], openIds: readonly string[]): readonly GuidePage[] {
  const open = new Set<string>([...FIRST_PAGES, ...openIds]);
  return all.filter((page) => open.has(page.id)).sort((a, b) => rank(a, all) - rank(b, all));
}
const rank = (page: GuidePage, all: readonly GuidePage[]): number => {
  const first = (FIRST_PAGES as readonly string[]).indexOf(page.id);
  return first >= 0 ? first - 100 : all.indexOf(page);
};

/** How many crops and machines (not the 2 first pages) have not opened yet. */
export function stillClosed(all: readonly GuidePage[], openIds: readonly string[]): number {
  return all.filter((page) => !(FIRST_PAGES as readonly string[]).includes(page.id) && !openIds.includes(page.id)).length;
}
