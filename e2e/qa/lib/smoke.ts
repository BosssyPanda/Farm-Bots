/**
 * Pure parts of e2e/qa/smoke.pw.ts, the one smoke check every route gets
 * (founder ruling 2026-12-08, breadth-first: keyboard, contrast, reduced motion
 * and basic performance are kept; pixel regression is deferred). No browser and
 * no file access here, so each judgement is unit-tested in tests/qa/smoke.test.ts.
 */

/** A focus indicator must be at least this thick (AGENTS.md 6.4: a 2 px #FFD27A ring with a dark halo). */
export const MIN_FOCUS_INDICATOR_PX = 2;
/** The notice [ui] shows instead of the game below 1024 px (AGENTS.md 2, devices ruling 2026-12-07). */
export const NARROW_NOTICE_SELECTOR = '[data-fb-notice="narrow-viewport"]';

const ROUTE_PATH = /^\/(?:[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*)?$/;
const ROOT_SLUG = "root";
const PX_LENGTH = /^(-?\d*\.?\d+)px$/;
const HEX_WITH_ALPHA = /^#(?:[0-9a-f]{3}([0-9a-f])|[0-9a-f]{6}([0-9a-f]{2}))$/;
const HEX_DIGIT_MAX = 15;
const HEX_PAIR_MAX = 255;
const HIDDEN_OUTLINE_STYLES = ["none", "hidden"];
const PERCENT = 100;

/** The file-name part for a route: "/" is "root", "/dev/ui" is "dev-ui". */
export function slugFromPath(routePath: string): string {
  if (!ROUTE_PATH.test(routePath)) {
    throw new Error(`not a route path: "${routePath}" (it starts with "/" and has no trailing "/", query or hash)`);
  }
  if (routePath === "/") return ROOT_SLUG;
  const slug = routePath
    .slice(1)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug === "") throw new Error(`route path "${routePath}" has no letter or digit to name a file after`);
  return slug;
}

export interface ScrollBox {
  scrollWidth: number;
  clientWidth: number;
}

export interface OverflowJudgement {
  overflowPx: number;
  pass: boolean;
}

/** No horizontal overflow: the scrolling element is not wider than its viewport. */
export function judgeOverflow(box: ScrollBox): OverflowJudgement {
  const valid = (n: number): boolean => Number.isFinite(n) && n >= 0;
  if (!valid(box.scrollWidth) || !valid(box.clientWidth)) {
    throw new RangeError(`invalid scroll box: scrollWidth ${box.scrollWidth}, clientWidth ${box.clientWidth}`);
  }
  return { overflowPx: Math.max(0, box.scrollWidth - box.clientWidth), pass: box.scrollWidth <= box.clientWidth };
}

/** Computed-style strings of the focused element, as getComputedStyle returns them. */
export interface FocusStyle {
  outlineStyle: string;
  outlineWidth: string;
  outlineColor: string;
  boxShadow: string;
}

export interface FocusJudgement {
  /** Outline thickness that can be seen: 0 when the outline is hidden or transparent. */
  outlinePx: number;
  /** Widest ring a visible box-shadow layer draws, by its spread radius. */
  boxShadowPx: number;
  visible: boolean;
}

function toAlpha(value: string, color: string): number {
  const percent = value.endsWith("%");
  const n = Number(percent ? value.slice(0, -1) : value);
  if (!Number.isFinite(n)) throw new Error(`cannot read the alpha of colour "${color}"`);
  return percent ? n / PERCENT : n;
}

/** Alpha (0-1) of a computed colour; a colour without an alpha part is opaque. */
function colorAlpha(color: string): number {
  const value = color.trim().toLowerCase();
  if (value === "transparent") return 0;
  const hex = HEX_WITH_ALPHA.exec(value);
  if (hex) return hex[1] ? parseInt(hex[1], 16) / HEX_DIGIT_MAX : parseInt(hex[2], 16) / HEX_PAIR_MAX;
  const args = /^[a-z-]+\((.*)\)$/.exec(value)?.[1];
  if (args === undefined) return 1;
  if (args.includes("/")) return toAlpha(args.slice(args.lastIndexOf("/") + 1).trim(), color);
  const commaParts = args.split(",");
  return commaParts.length === 4 ? toAlpha(commaParts[3].trim(), color) : 1;
}

function readPx(value: string, property: string): number {
  if (value.trim() === "0") return 0;
  const match = PX_LENGTH.exec(value.trim());
  if (!match) throw new Error(`${property} "${value}" is not a px length`);
  return Number(match[1]);
}

/** Ring width of one computed box-shadow layer: its spread, or 0 when the layer is transparent. */
function shadowLayerRing(layer: string): number {
  const colorFunction = /[a-z-]+\([^)]*\)/.exec(layer)?.[0];
  const rest = colorFunction ? layer.replace(colorFunction, " ") : layer;
  const tokens = rest.trim().split(/\s+/).filter((token) => token !== "" && token !== "inset");
  const lengths = tokens.filter((token) => /^-?\d/.test(token)).map((token) => readPx(token, "box-shadow length"));
  const keywords = tokens.filter((token) => !/^-?\d/.test(token));
  if (lengths.length < 2 || keywords.length > (colorFunction ? 0 : 1)) {
    throw new Error(`cannot read the box-shadow layer "${layer}"`);
  }
  const color = colorFunction ?? keywords[0] ?? "currentcolor";
  return colorAlpha(color) > 0 ? Math.max(0, lengths[3] ?? 0) : 0;
}

/** A focus indicator is visible when its outline or a box-shadow ring is at least 2 px and not transparent. */
export function judgeFocusIndicator(style: FocusStyle): FocusJudgement {
  const outlineShown = !HIDDEN_OUTLINE_STYLES.includes(style.outlineStyle) && colorAlpha(style.outlineColor) > 0;
  const outlinePx = outlineShown ? readPx(style.outlineWidth, "outline-width") : 0;
  const layers = style.boxShadow.trim() === "none" ? [] : style.boxShadow.split(/,(?![^(]*\))/);
  const boxShadowPx = Math.max(0, ...layers.map((layer) => shadowLayerRing(layer.trim())));
  return {
    outlinePx,
    boxShadowPx,
    visible: outlinePx >= MIN_FOCUS_INDICATOR_PX || boxShadowPx >= MIN_FOCUS_INDICATOR_PX,
  };
}

/** One entry of document.getAnimations(), read in the page. */
export interface AnimationInfo {
  name: string;
  playState: string;
  /** The effect's computed iteration count is Infinity. */
  infinite: boolean;
}

/** Names of the animations that run and never end: none may run under reduced motion. */
export function runningInfiniteAnimations(animations: readonly AnimationInfo[]): string[] {
  return animations.filter((a) => a.playState === "running" && a.infinite).map((a) => a.name);
}
