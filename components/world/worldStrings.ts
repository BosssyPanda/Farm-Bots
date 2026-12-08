// DRAFT: copy for the Home Farm scene and /dev/world, not reviewed. Keep it short and plain.
import { HANDOFF_ENGINE_HASH } from "@/lib/sim/types";
import { MAX_PINNED_TILES } from "@/lib/stores/selection";

export const WORLD_STRINGS = {
  sceneLabel: "Home Farm. Arrow keys move the tile cursor, Enter pins a tile, F focuses Bossy, Home resets the camera.",
  loading: "Loading the 3D view…",
  contextLost: "The 3D view stopped because the browser lost its graphics context. Reload the page to bring it back.",
  pinLimit: `Pin limit reached: ${MAX_PINNED_TILES} tiles at most.`,
  originMarker: "0,0",
  devTitle: "World (dev): Home Farm",
  fixtureLabel: `fixture: real engine envelope ${HANDOFF_ENGINE_HASH}`,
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
} as const;

/** The Java call that reads the tile, as the tooltip shows it: `farm.tileAt(3, 2)`. */
export function tileCallText(x: number, y: number): string {
  return `farm.tileAt(${x}, ${y})`;
}

/** `WHEAT · 75%`; a tile without a crop is just `NONE`. */
export function tileStateText(crop: string, growthPercent: number | null): string {
  return growthPercent === null ? crop : `${crop} · ${growthPercent}%`;
}

export function pinnedTileText(x: number, y: number): string {
  return `(${x}, ${y})`;
}
