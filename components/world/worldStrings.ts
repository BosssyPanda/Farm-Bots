// DRAFT: copy for the island scenes, the world stage, the World Map canvas and /dev/world, not reviewed. Keep it short and plain.
import { HANDOFF_ENGINE_HASH } from "@/lib/sim/types";
import { MAX_PINNED_TILES } from "@/lib/stores/selection";

export const WORLD_STRINGS = {
  mapLabel: "World Map: the nine islands of the archipelago.",
  loading: "Loading the 3D view…",
  contextLost: "The 3D view stopped because the browser lost its graphics context. Reload the page to bring it back.",
  boardNotice: "3D is off here, so you see the 2D board.",
  pinLimit: `Pin limit reached: ${MAX_PINNED_TILES} tiles at most.`,
  originMarker: "0,0",
  devTitle: "World (dev)",
  fixtureLabel: `fixture: real engine envelope ${HANDOFF_ENGINE_HASH}`,
  view: "View",
  mapOption: "World Map",
  highlight: "Highlighted island",
  noHighlight: "none",
  hud: "World dev controls",
  envelope: "Envelope",
  play: "Play",
  pause: "Pause",
  toneMapping: "Tone mapping",
  agx: "AgX",
  neutral: "Neutral",
  placeholderBossy: "placeholder Bossy (v1 panda port)",
  pinned: "Pinned tiles",
  noPins: "none",
  renderer: "Renderer, main and shadow passes",
  drawCalls: "Draw calls",
  triangles: "Triangles",
  notDrawn: "not drawn yet",
  noWebGL: "3D off (?nowebgl=1)",
} as const;

/** An island scene's accessible name: the island, then its keys. */
export function islandSceneLabel(islandName: string): string {
  return `${islandName}. Arrow keys move the tile cursor, Enter pins a tile, F focuses Bossy, Home resets the camera.`;
}

export function unknownViewText(value: string): string {
  return `No island or map is called "${value}". Pick one from the list.`;
}

export function suggestedText(islandName: string): string {
  return `Suggested next: ${islandName}`;
}

/** The Java call that reads the tile, as the tooltip shows it: `farm.tileAt(3, 2)`. */
export function tileCallText(x: number, y: number): string {
  return `farm.tileAt(${x}, ${y})`;
}

/** `WHEAT · 75%`; a tile without a crop is just `NONE`. */
export function tileStateText(crop: string, growthPercent: number | null): string {
  return growthPercent === null ? crop : `${crop} · ${growthPercent}%`;
}

/** /dev/world's replay readout: frames shown so far, out of the run's stored frames. */
export function frameReadoutText(shown: number, count: number): string {
  return `Frame ${shown} of ${count}`;
}

export function pinnedTileText(x: number, y: number): string {
  return `(${x}, ${y})`;
}
