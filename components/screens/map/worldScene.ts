/**
 * The map screen's one import of [world]'s scene (contract in brief-ui-w2:
 * `LazyWorldMapScene`, next/dynamic, client only). Keeping the boundary in one
 * file lets tests/ui mock it whether or not [world]'s module exists yet.
 */
export { LazyWorldMapScene } from "@/components/world/map/LazyWorldMapScene";
