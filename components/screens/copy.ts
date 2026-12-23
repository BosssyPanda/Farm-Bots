/**
 * DRAFT copy for the app shell and the chrome every new screen shares
 * (brief-common rule 8): none of it is founder-approved yet.
 */
export const SHELL_COPY = {
  skipLink: "Skip to the game",
  wordmark: "Aetherscript",
  navLabel: "Main",
  nav: { map: "Map", skills: "Skill map", settings: "Settings" },
  notice: "Aetherscript needs a laptop or desktop window at least 1024 px wide.",
  fixtureChip: "FIXTURE: island list and progress",
  /** Beside the chip where progress shows: the FIXTURE save is a memory store (brief-ui-w3d step 3). */
  fixtureTabOnly: "FIXTURE progress lasts for this tab only.",
} as const;

/** "3 of 12 concepts done": the words beside a progress ring, for the map and the island view. */
export function conceptsDoneText(done: number, total: number): string {
  return `${done} of ${total} concepts done`;
}
