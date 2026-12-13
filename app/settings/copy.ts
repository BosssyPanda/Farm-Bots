import type { AudioBusName, MotionOverride } from "@/lib/stores/settings";

/** DRAFT copy for the settings screen (brief-common rule 8): not founder-approved yet. */
export const SETTINGS_COPY = {
  pageTitle: "Settings · Farm Bots",
  heading: "Settings",
  /** True until saves arrive: the settings store lives in memory (lib/stores/settings.ts). */
  resetNote: "Settings reset when you reload the page, until saves arrive.",
  motion: {
    label: "Motion",
    hint: "System follows your computer's reduce-motion setting.",
    options: { system: "System", reduce: "Reduce", full: "Full" } satisfies Readonly<Record<MotionOverride, string>>,
  },
  textSize: "Text size",
  sound: "Sound",
  mute: "Mute all sound",
  buses: { music: "Music", sfx: "Effects", voice: "Voice", ambient: "Ambient" } satisfies Readonly<Record<AudioBusName, string>>,
} as const;

/** "120%": how a slider shows and speaks a percent value. */
export function percentText(value: number): string {
  return `${value}%`;
}
