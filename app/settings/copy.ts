import type { AudioBusName, MotionOverride } from "@/lib/stores/settings";

/** DRAFT copy for the settings screen (brief-common rule 8): not founder-approved yet. */
export const SETTINGS_COPY = {
  pageTitle: "Settings · Aetherscript",
  heading: "Settings",
  /** APPROVED (founder pick 2026-12-22, "The open Menu", design.md change 5; the words are the founder's): the button on Settings when it was opened from an island; it returns to that island. */
  backToGame: "Back to the game",
  /** The four preference groups persist in this browser (lib/ui/prefsStorage.ts). */
  savedNote: "Settings are saved in this browser.",
  /** prefsStatus "unreadable": said before the player's next change, which replaces the unreadable value. */
  unreadableNote: "Your saved settings could not be read. Your next change will replace them.",
  /** prefsStatus "unavailable": the browser refuses storage (lead ruling, wave 3d). */
  unavailableNote: "This browser does not allow saving settings, so changes last until you reload.",
  motion: {
    label: "Motion",
    hint: "System follows your computer's reduce-motion setting.",
    options: { system: "System", reduce: "Reduce", full: "Full" } satisfies Readonly<Record<MotionOverride, string>>,
  },
  textSize: "Text size",
  sound: "Sound",
  mute: "Mute all sound",
  /** DRAFT (not founder-approved yet): the game music switch, founder request 2026-12-14. */
  music: "Play music",
  /** APPROVED (founder, 13 Dec, WCAG 2.1.4): the last row of Settings; on by default. Also the group's title. */
  singleKeys: "Single-key shortcuts",
  /** PROPOSAL (not founder-approved yet): the "Progress as a file" section. */
  file: {
    title: "Your progress",
    note: "Save your progress to a file, and load it on another computer.",
    save: "Save to a file",
    load: "Load from a file",
    saveFailed: "The file could not be made, so nothing was saved.",
    saved: "Your progress was saved to a file.",
    askReplace: "Loading this file replaces the progress on this computer. Load it?",
    confirm: "Yes, load it",
    cancel: "No, keep mine",
    refused: "That is not a save file from this game, so nothing changed.",
    loaded: "Your progress is loaded.",
    loadFailed: "The browser would not store the loaded progress, so nothing changed.",
  },
  buses: { music: "Music", sfx: "Effects", voice: "Voice", ambient: "Ambient" } satisfies Readonly<Record<AudioBusName, string>>,
} as const;

/** "120%": how a slider shows and speaks a percent value. */
export function percentText(value: number): string {
  return `${value}%`;
}
