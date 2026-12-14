/**
 * DRAFT copy for the shared UI primitives (brief-common rule 8): every string a
 * player can read lives here, none of it founder-approved yet.
 */
export const UI_COPY = {
  /** Spoken by screen readers when a loading indicator has no label of its own. */
  loading: "Loading",
  /** The badge on any UI driven by a fixture instead of a real run; shown upper-case. */
  fixtureRun: "Fixture run",
  notice: {
    title: "Aetherscript needs a wider window",
    body: "Widen this window to at least 1,024 pixels, or open the game on a laptop or desktop computer.",
  },
} as const;
