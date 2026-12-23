/** DRAFT copy for the skill map (brief-common rule 8): not founder-approved yet. The signs' words are the owner's own picture's. */
export const SKILL_COPY = {
  pageTitle: "Skill map · Aetherscript",
  pageHeading: "Skill map",
  title: "Skill map",
  worldMap: "World map",
  nav: "Skill map",
  growing: "Growing the tree…",
  openLesson: "Open lesson",
  goForGold: "Go for gold",
  closedState: "Not yet",
  closedFallback: "This island is still closed.",
  passedOf: (passed: number, total: number): string => `${passed} of ${total} topics passed`,
  gold: (gold: number): string => `${gold} gold`,
  total: (total: number): string => `${total} topics`,
  branchProgress: (passed: number, total: number): string => `${passed} of ${total} passed`,
} as const;

/** The first step of a topic's lesson on its island page (the kit's ?step= link). */
export function lessonHref(island: string, code: string): string {
  return `/island/${island}?step=${code}/watch`;
}

/**
 * "Go for gold" for a topic that is passed but not mastered. The gold stamp's own screen is built on the stamp branch (sprint/stamp-crate);
 * until it exists this is null and the button does not show. Switch it on by returning that screen's link here.
 */
export function goForGoldHref(island: string, code: string): string | null {
  void island;
  void code;
  return null;
}
