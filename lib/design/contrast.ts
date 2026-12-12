/**
 * WCAG 2.x contrast ratio (https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio)
 * computed from sRGB hex colours. The contrast test and the /dev/ui palette
 * table both use it, so the numbers the founder sees are the tested numbers.
 */
import tokens from "./tokens.json";
import { deriveTheme } from "./theme.mjs";
import type { UiColor } from "./tokens";

export type Rgb = readonly [number, number, number];

const HEX_COLOR = /^#([0-9a-f]{6})$/i;
const CHANNEL_MAX = 255;
/** sRGB transfer-function breakpoint and constants (IEC 61966-2-1, as used by WCAG). */
const SRGB_LINEAR_LIMIT = 0.04045;
const SRGB_LINEAR_SLOPE = 12.92;
const SRGB_GAMMA_OFFSET = 0.055;
const SRGB_GAMMA_SCALE = 1.055;
const SRGB_GAMMA = 2.4;
const LUMA = { r: 0.2126, g: 0.7152, b: 0.0722 } as const;
/** WCAG flare term added to both luminances. */
const FLARE = 0.05;
/** tokens.json states ruled minimums to two decimals. */
const RULED_PRECISION = 100;

/** WCAG AA minimums. WCAG compares unrounded ratios: 4.499 fails 4.5. */
export const WCAG_AA_TEXT = 4.5;
export const WCAG_AA_NON_TEXT = 3;

export function parseHexColor(hex: string): Rgb {
  const match = HEX_COLOR.exec(hex);
  if (!match) throw new Error(`Not a #RRGGBB colour: "${hex}"`);
  const value = match[1];
  const channel = (at: number): number => parseInt(value.slice(at, at + 2), 16);
  return [channel(0), channel(2), channel(4)];
}

function toLinear(channel: number): number {
  const c = channel / CHANNEL_MAX;
  return c <= SRGB_LINEAR_LIMIT
    ? c / SRGB_LINEAR_SLOPE
    : Math.pow((c + SRGB_GAMMA_OFFSET) / SRGB_GAMMA_SCALE, SRGB_GAMMA);
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexColor(hex);
  return LUMA.r * toLinear(r) + LUMA.g * toLinear(g) + LUMA.b * toLinear(b);
}

export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  return (Math.max(a, b) + FLARE) / (Math.min(a, b) + FLARE);
}

/**
 * Rounds to two decimals. tokens.json states each ruled minimum as the measured
 * ratio at that precision (muted/surface measures 6.5950 and is ruled 6.6), so
 * ruled minimums are compared rounded; the WCAG floor is compared unrounded.
 */
export function roundRatio(ratio: number): number {
  return Math.round(ratio * RULED_PRECISION) / RULED_PRECISION;
}

export interface ContrastPair {
  /** The tokens.json key, e.g. "ink/surface". */
  readonly id: string;
  readonly foreground: UiColor;
  readonly background: UiColor;
  /** Minimum ratio from AGENTS.md 6.4 (a founder ruling). */
  readonly required: number;
  readonly ratio: number;
}

function isUiColor(name: string): name is UiColor {
  return Object.prototype.hasOwnProperty.call(tokens.ui, name);
}

/** The ruled contrast pairs from tokens.json, each with its computed ratio. */
export function listContrastPairs(): readonly ContrastPair[] {
  return Object.entries(tokens.contrast).map(([id, required]) => {
    const [foreground, background] = id.split("/");
    if (!foreground || !background || !isUiColor(foreground) || !isUiColor(background)) {
      throw new Error(`tokens.json contrast key "${id}" must be "<ui colour>/<ui colour>"`);
    }
    const ratio = contrastRatio(tokens.ui[foreground], tokens.ui[background]);
    return { id, foreground, background, required, ratio };
  });
}

export function meetsRuling(pair: ContrastPair): boolean {
  return roundRatio(pair.ratio) >= pair.required && pair.ratio >= WCAG_AA_TEXT;
}

export interface UsagePair {
  /** Theme colour names: a ui colour or a derived tint (`ok-tint`). */
  readonly foreground: string;
  readonly background: string;
  readonly use: string;
  /** WCAG_AA_TEXT for text, WCAG_AA_NON_TEXT for indicators and rings. */
  readonly minimum: number;
  readonly ratio: number;
}

type Usage = readonly [foreground: string, background: string, use: string, minimum: number];

/** Every pairing the components draw, beyond the five ruled pairs. */
const USAGE: readonly Usage[] = [
  ["ink", "bg", "page text", WCAG_AA_TEXT],
  ["ink", "surface-2", "panel text", WCAG_AA_TEXT],
  ["ink", "surface-3", "secondary button, selected segment, slider value", WCAG_AA_TEXT],
  ["ink-dim", "surface-2", "ghost button, tab labels, panel captions", WCAG_AA_TEXT],
  ["ink-dim", "surface-3", "neutral badge, tooltip text, keys", WCAG_AA_TEXT],
  ["ink-dim", "surface", "segment labels in their sunk well", WCAG_AA_TEXT],
  ["muted", "surface-2", "hints and disabled labels on panels", WCAG_AA_TEXT],
  ["muted", "surface-3", "disabled labels on raised controls", WCAG_AA_TEXT],
  ["accent-ink", "err", "danger button label", WCAG_AA_TEXT],
  ["ok-text", "ok-tint", "ok badge", WCAG_AA_TEXT],
  ["err-text", "err-tint", "error badge", WCAG_AA_TEXT],
  ["focus", "focus-tint", "FIXTURE RUN badge", WCAG_AA_TEXT],
  ["err-text", "surface-2", "error text on panels", WCAG_AA_TEXT],
  ["focus", "bg", "focus ring against its dark halo", WCAG_AA_NON_TEXT],
  ["accent", "surface-2", "selected tab bar, toggle on, slider fill", WCAG_AA_NON_TEXT],
  ["accent", "surface-3", "selected segment bar, slider fill on its rail", WCAG_AA_NON_TEXT],
  ["focus", "surface-2", "narrow-window notice icon", WCAG_AA_NON_TEXT],
  ["ink", "accent", "toggle thumb on the accent track", WCAG_AA_NON_TEXT],
  ["bg", "diorama-sky-top", "title text and the focus halo on the light sky (top)", WCAG_AA_TEXT],
  ["bg", "diorama-sky-horizon", "title text and the focus halo on the light sky (horizon)", WCAG_AA_TEXT],
  ["ok", "surface-3", "progress ring arc on a map label", WCAG_AA_NON_TEXT],
  ["ok", "surface", "progress ring arc in the top bar", WCAG_AA_NON_TEXT],
];

function themeHexes(): ReadonlyMap<string, string> {
  const theme = deriveTheme(tokens);
  return new Map([...theme.colors, ...theme.tints].map((color) => [color.name, color.hex]));
}

/** The component pairings with their computed ratios; throws on an unknown colour name. */
export function listUsagePairs(): readonly UsagePair[] {
  const hexes = themeHexes();
  const hexOf = (name: string): string => {
    const hex = hexes.get(name);
    if (!hex) throw new Error(`"${name}" is not a theme colour`);
    return hex;
  };
  return USAGE.map(([foreground, background, use, minimum]) => ({
    foreground,
    background,
    use,
    minimum,
    ratio: contrastRatio(hexOf(foreground), hexOf(background)),
  }));
}
