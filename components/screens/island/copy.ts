import type { ConceptStatus } from "@/lib/ui/progress";

/** DRAFT copy for the island view (brief-common rule 8): not founder-approved yet. */
export const ISLAND_COPY = {
  back: "Map",
  backLabel: "Back to the map",
  concepts: "Concepts",
  closeConcepts: "Close concepts",
  status: {
    "not-started": "Not started",
    "in-progress": "In progress",
    done: "Done",
    mastered: "Mastered",
  } satisfies Readonly<Record<ConceptStatus, string>>,
} as const;

/** "Home Farm · Farm Bots": the browser tab title. */
export function islandPageTitle(name: string): string {
  return `${name} · Farm Bots`;
}

/** The island's goal is Bossy speaking, so it shows in quotes. */
export function quotedGoal(goal: string): string {
  return `“${goal}”`;
}
