/*
 * The words for an island the chain has not opened yet. PROPOSAL (not founder-approved yet): the sentence is the
 * one the coordinator proposed on 23 Dec 2026; the tag is the short form on the map's sign.
 */
import type { ChainNeed } from "@/lib/game/islands";

/** "Opens after 9 of 12 lesson challenges on Home Farm. You have 4." */
export function chainSentence(need: ChainNeed, previousName: string): string {
  return `Opens after ${need.required} of ${need.total} lesson challenges on ${previousName}. You have ${need.have}.`;
}

/** The save notice that marks an island's opening as shown (the id pattern allows letters, digits, . _ and -). */
export const arrivalNotice = (islandId: string): string => `island-opened.${islandId}`;

/** "4 of 9 passed": the map sign's tag. */
export function chainTag(need: ChainNeed): string {
  return `${need.have} of ${need.required} passed`;
}
