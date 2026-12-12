/**
 * The world-field schema of content/islands/<id>/world.json (brief step 1): every number finite,
 * `v === 1`, strict keys, approach points finite. A typed facade over worldFields.mjs, the plain
 * JavaScript module the registry generator shares with the app.
 */
export { IslandWorldError, WORLD_FIELDS_VERSION, parseIslandWorld } from "./worldFields.mjs";
export type { IslandWorld } from "./registry";
