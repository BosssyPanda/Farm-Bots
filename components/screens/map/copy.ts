import { conceptsDoneText } from "@/components/screens/copy";

/** DRAFT copy for the World Map (brief-common rule 8): not founder-approved yet. */
export const MAP_COPY = {
  pageTitle: "World map · Aetherscript",
  heading: "World map",
  islandsLabel: "Islands",
  nextTag: "Next",
  hlTag: "HL",
  /** Founder ruling 2026-12-12 ("Locked, 'coming soon'"): every island until its look is approved live. */
  comingSoonTag: "Coming soon",
  /** PROPOSAL (23 Dec 2026): the small sign beside Play at Home Farm once First Sprout is passed. */
  myFarm: "My farm",
} as const;

export interface IslandLabelFacts {
  readonly name: string;
  /** null while the save is not read or would not load: the name then claims no count. */
  readonly done: number | null;
  readonly total: number;
  readonly suggested: boolean;
  readonly hlOnly: boolean;
  readonly locked: boolean;
  /** The chain's sentence for a locked island (what it still needs); read after the name. */
  readonly chainSentence?: string | null;
  /** Not enterable yet; it outranks Next and locked, which it never shows. */
  readonly comingSoon: boolean;
}

/**
 * A label's accessible name: first the words the label shows, in display order (WCAG 2.5.3
 * Label in Name: the name, then "Coming soon" or "Next", then "HL"), then the words only the
 * name carries. For example "Hedge Maze, Coming soon, HL, 0 of 2 concepts done, higher level".
 */
export function islandLinkName({ name, done, total, suggested, hlOnly, locked, comingSoon, chainSentence }: IslandLabelFacts): string {
  const next = suggested && !comingSoon;
  const status = comingSoon ? [MAP_COPY.comingSoonTag] : next ? [MAP_COPY.nextTag] : [];
  const shown = [name, ...status, ...(hlOnly ? [MAP_COPY.hlTag] : [])];
  const told = [
    ...(done === null ? [] : [conceptsDoneText(done, total)]),
    ...(next ? ["suggested next"] : []),
    ...(hlOnly ? ["higher level"] : []),
    ...(locked && !comingSoon ? ["locked", ...(chainSentence == null ? [] : [chainSentence])] : []),
  ];
  return [...shown, ...told].join(", ");
}
