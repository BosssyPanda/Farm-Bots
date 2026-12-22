/**
 * The player's preferences, as rules with no React or store attached (AGENTS.md 6.3-6.4;
 * brief-ui-w3b step 7): the motion override, the text size, one volume per audio bus and mute.
 * lib/stores/settings.ts holds them in memory, lib/ui/prefsStorage.ts persists them, and the
 * root layout's pre-paint script applies them before the first paint. Pure, so the server-side
 * root layout can build that script from the same rules.
 */

export const MOTION_OVERRIDES = ["system", "reduce", "full"] as const;
export type MotionOverride = (typeof MOTION_OVERRIDES)[number];

export const AUDIO_BUSES = ["music", "sfx", "voice", "ambient"] as const;
export type AudioBusName = (typeof AUDIO_BUSES)[number];
export type BusVolumes = Readonly<Record<AudioBusName, number>>;

/** Text size in percent of the browser's base size: 100-150 % in 10 % steps (AGENTS.md 6.4). */
export const TEXT_SCALES = [100, 110, 120, 130, 140, 150] as const;
export type TextScale = (typeof TEXT_SCALES)[number];

/** The groups that persist; nothing else the settings store holds is saved. */
export interface PlayerPrefs {
  readonly motion: MotionOverride;
  /** 0 (silent) to 1 (full), per bus. */
  readonly volumes: BusVolumes;
  readonly muted: boolean;
  readonly textScale: TextScale;
  /** Single-letter and single-digit shortcuts on (the default; WCAG 2.1.4). Preferences saved before it existed read as on. */
  readonly singleKeys: boolean;
}

/** The OS setting that System follows. */
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** On <html> while a new screen is mounted: the resolved motion policy, "reduce" or "full". */
export const ROOT_MOTION_ATTRIBUTE = "data-motion";

/** <html>'s font-size for a text size, so every rem scales with it. */
export function rootFontSize(textScale: TextScale): string {
  return `${textScale}%`;
}

/** The unitless text scale the kit's px sizes multiply by (kit.module.css --text-scale): 1 for 100%, 1.5 for 150%. */
export function rootTextScale(textScale: TextScale): string {
  return String(textScale / 100);
}

export function isMotionOverride(value: unknown): value is MotionOverride {
  return MOTION_OVERRIDES.some((motion) => motion === value);
}

export function isTextScale(value: unknown): value is TextScale {
  return TEXT_SCALES.some((scale) => scale === value);
}

export function isVolume(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}
