// DRAFT: developer-tool copy for /dev/playback, not reviewed. Keep it short and plain.
import { HANDOFF_ENGINE_HASH } from "@/lib/sim/types";

export const PLAYBACK_DEV_STRINGS = {
  title: "Playback (dev)",
  intro: "Replays a stored engine run frame by frame. No 3D: the field below is the replay state.",
  fixtureLabel: `fixture: real engine envelope ${HANDOFF_ENGINE_HASH}`,
  envelope: "Envelope",
  controls: "Playback controls",
  stepBack: "Step back",
  play: "Play",
  pause: "Pause",
  stepForward: "Step forward",
  skipToEnd: "Skip to end",
  frame: "Frame",
  speed: "Speed",
  state: "Replay state",
  frameIndex: "Frame index",
  startState: "start (before frame 0)",
  tick: "Tick",
  drone: "Drone x, y",
  action: "Action",
  noAction: "none",
  status: "Status",
  stored: "Frames stored",
  truncated: "truncated",
  runtimeError: "Runtime error",
  field: "Field: x across, y down; each tile shows its crop and plantedAt",
  droneHere: "drone",
  watches: "Watches",
  noWatches: "No watched values yet.",
} as const;

/** `1-ok-mix · ok · 16 frames`, the envelope picker's option text. */
export function envelopeOptionText(name: string, status: string, frames: number): string {
  return `${name} · ${status} · ${frames} frames`;
}

/** `5,000 of 5,754` when the run was cut, else `16`. */
export function storedFramesText(stored: number, produced: number): string {
  return stored === produced ? stored.toLocaleString("en-US") : `${stored.toLocaleString("en-US")} of ${produced.toLocaleString("en-US")}`;
}

/** `1x`, `0.5x`. */
export function speedText(speed: number): string {
  return `${speed}x`;
}
