import { conceptsDoneText } from "@/components/screens/copy";

/** DRAFT copy for the World Map (brief-common rule 8): not founder-approved yet. */
export const MAP_COPY = {
  pageTitle: "World map · Farm Bots",
  heading: "World map",
  islandsLabel: "Islands",
  nextTag: "Next",
  hlTag: "HL",
} as const;

export interface IslandLabelFacts {
  readonly name: string;
  readonly done: number;
  readonly total: number;
  readonly suggested: boolean;
  readonly hlOnly: boolean;
  readonly locked: boolean;
}

/**
 * A label's accessible name: first the words the label shows, in display order (WCAG 2.5.3
 * Label in Name: the name, "Next", "HL"), then the words only the name carries. For example
 * "Hedge Maze, HL, 0 of 2 concepts done, higher level".
 */
export function islandLinkName({ name, done, total, suggested, hlOnly, locked }: IslandLabelFacts): string {
  const shown = [name, ...(suggested ? [MAP_COPY.nextTag] : []), ...(hlOnly ? [MAP_COPY.hlTag] : [])];
  const told = [
    conceptsDoneText(done, total),
    ...(suggested ? ["suggested next"] : []),
    ...(hlOnly ? ["higher level"] : []),
    ...(locked ? ["locked"] : []),
  ];
  return [...shown, ...told].join(", ");
}
