/**
 * The island view's one import of [world]'s scene (contract in brief-ui-w2:
 * `LazyIslandScene`, next/dynamic, client only; no run = the island's empty
 * plot). Keeping the boundary in one file lets tests/ui mock it whether or not
 * [world]'s module exists yet.
 */
export { LazyIslandScene } from "@/components/world/islands/LazyIslandScene";
