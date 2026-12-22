/**
 * Each island's intro: Bossy greets the player the first time they open the island (founder answer line 176,
 * superseding the title's 3-screen welcome of lines 167 and 168). The words are per island; only Home Farm has
 * them so far. "Seen" is kept per island under its own key, beside the save.
 */
import { readBasicsState, type BasicsStatus } from "./basics/progress";

/** APPROVED (founder answer line 177, as written): Home Farm's intro, one screen per line. */
export const ISLAND_INTROS: Readonly<Partial<Record<string, readonly string[]>>> = {
  "home-farm": [
    "Hi, I'm Bossy! Welcome to Home Farm.",
    "These fields are empty. I can move, plant and harvest, but only when someone tells me how.",
    "You tell me with code: a list of instructions, 1 on each line. In code, my name is drone.",
    "Press Run and I follow your lines in order, from the top down. Ready? Let's plant your first field.",
  ],
};

/**
 * The shorter hello for a player who finished the Basics tutorial (words.json homeFarmGreeting.proposedAfterTutorial;
 * a test pins it to that file). A player who skipped the tutorial, or never opened it, gets the four lines above.
 */
export const HOME_FARM_AFTER_BASICS: readonly string[] = [
  "Welcome to Home Farm! These fields are empty. I can move, plant and harvest, but only when someone tells me how.",
  "In code, my name is drone. Press Run and I follow your lines in order, from the top down. Ready? Let's plant your first field.",
];

/** The lines an island greets with: Home Farm's shorter hello after a finished Basics tutorial, else its four lines. */
export function introLinesFor(islandId: string, basicsStatus: BasicsStatus = readBasicsState().status): readonly string[] | undefined {
  if (islandId === "home-farm" && basicsStatus === "done") return HOME_FARM_AFTER_BASICS;
  return ISLAND_INTROS[islandId];
}

/** APPROVED (founder answer line 168): the buttons, kept for the island intro. "Bossy" names the speaker. */
export const INTRO_COPY = { speaker: "Bossy", next: "Next", start: "Start", skip: "Skip" } as const;

export const INTRO_SEEN_KEY = "farmbots.intro.v1";

/** The parts of the save and registry the intro reads. */
export interface IntroProgressInput {
  readonly save: { readonly steps: { readonly records: Readonly<Record<string, unknown>> }; readonly progress: { readonly objectives: Readonly<Record<string, unknown>> } };
  readonly registry: { readonly islandOf: ReadonlyMap<string, string>; readonly gateOf: ReadonlyMap<string, string> };
}

/**
 * True when the save already has progress on the island: a lesson step record of one of its concepts, or a challenge
 * of it tried or passed. Such a player has been here before (an older save, or another device's export), so the
 * intro does not greet them as new: that would look like their progress had reset (founder answer line 178).
 */
export function hasIslandProgress({ save, registry }: IntroProgressInput, islandId: string): boolean {
  const onIsland = (id: string): boolean => registry.islandOf.get(id) === islandId;
  // A step id starts with its concept code; the concept belongs to its gate challenge's island.
  const conceptOnIsland = (stepId: string): boolean => onIsland(registry.gateOf.get(stepId.split("/")[0]) ?? "");
  return Object.keys(save.progress.objectives).some(onIsland) || Object.keys(save.steps.records).some(conceptOnIsland);
}

function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The islands whose intro the player has seen; anything unreadable reads as none. */
export function introsSeen(storage: Pick<Storage, "getItem"> | null = browserStorage()): readonly string[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(INTRO_SEEN_KEY) ?? "null");
    if (typeof parsed !== "object" || parsed === null) return [];
    const { v, seen } = parsed as { v?: unknown; seen?: unknown };
    return v === 1 && Array.isArray(seen) ? seen.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function introSeen(islandId: string, storage: Pick<Storage, "getItem"> | null = browserStorage()): boolean {
  return introsSeen(storage).includes(islandId);
}

export function markIntroSeen(islandId: string, storage: Pick<Storage, "getItem" | "setItem"> | null = browserStorage()): void {
  const seen = introsSeen(storage);
  if (seen.includes(islandId)) return;
  try {
    storage?.setItem(INTRO_SEEN_KEY, JSON.stringify({ v: 1, seen: [...seen, islandId] }));
  } catch {
    // Storage blocked: the intro may show again on the next visit.
  }
}
