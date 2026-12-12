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

/** "Hedge Maze, 0 of 2 concepts done, higher level": a label's accessible name. */
export function islandLinkName({ name, done, total, suggested, hlOnly, locked }: IslandLabelFacts): string {
  const parts = [name, conceptsDoneText(done, total)];
  if (suggested) parts.push("suggested next");
  if (hlOnly) parts.push("higher level");
  if (locked) parts.push("locked");
  return parts.join(", ");
}
