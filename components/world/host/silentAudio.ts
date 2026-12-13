/**
 * The world's sound calls until D5 routes the sample's synth through the game's audio bus (lib/audio/, [ui]'s
 * files). Deliberately silent and named so: no AudioContext opens and nothing plays on the block island yet.
 */
import type { GameAudio } from "@/components/world/blocky/shared/audio.mjs";

export const SILENT_AUDIO: Pick<GameAudio, "play" | "windmillTick"> = Object.freeze({
  play: () => undefined,
  windmillTick: () => undefined,
});
