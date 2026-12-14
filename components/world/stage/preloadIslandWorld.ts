/**
 * Starts the island world's code early (coordinator's cold-load check of /island/home-farm). The world loads
 * through a chain of on-demand imports: the stage, then its canvas, then the block island, each fetched only when
 * the one before has rendered, so a cold visit pays three network waits in a row before the island can build.
 * Calling this when the island page's own code runs fetches all three at once; the lazy imports then find them
 * already loaded. Same files, same look, only earlier. Safe to call more than once and on the server (no-op).
 */
let started = false;

export function preloadIslandWorld(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  Promise.all([
    import("@/components/world/stage/WorldStage"),
    import("@/components/world/stage/StageCanvas"),
    import("@/components/world/host/BlockyIsland"),
  ]).catch(() => {
    // A failed early fetch changes nothing: the lazy imports fetch again when the world renders.
    started = false;
  });
}

/** Forgets that the preload ran (tests). */
export function resetIslandWorldPreload(): void {
  started = false;
}
