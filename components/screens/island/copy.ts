import type { ConceptStatus } from "@/lib/ui/saveProgress";

/** DRAFT copy for the island view (brief-common rule 8): not founder-approved yet. */
export const ISLAND_COPY = {
  back: "Map",
  backLabel: "Back to the map",
  /** Founder ruling 2026-12-12 ("Locked, 'coming soon'"): the island's whole view until its look is approved live. */
  comingSoon: "Coming soon",
  /** The dev route's label (brief-ui-w3b addendum 2): the full island screen, never shown to the founder. */
  devPage: "Dev page: full island screen",
  concepts: "Concepts",
  /** PROPOSAL (not founder-approved yet): the gold stamp and the small marks before it, in the concept list. */
  goldStamp: "Mastered",
  creditMarks: (earned: number): string => `${earned} of 3 clean passes`,
  closeConcepts: "Close concepts",
  status: {
    "not-started": "Not started",
    "in-progress": "In progress",
    done: "Done",
    mastered: "Mastered",
  } satisfies Readonly<Record<ConceptStatus, string>>,
} as const;

/** "Home Farm · Aetherscript": the browser tab title (founder answer line 171). */
export function islandPageTitle(name: string): string {
  return `${name} · Aetherscript`;
}

/** "Home Farm | Farm Bots dev": the dev route's tab title, named like /dev/ui's. */
export function devIslandPageTitle(name: string): string {
  return `${name} | Farm Bots dev`;
}

/** The island's goal is Bossy speaking, so it shows in quotes. */
export function quotedGoal(goal: string): string {
  return `“${goal}”`;
}
