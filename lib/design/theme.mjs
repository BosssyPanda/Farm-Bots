/**
 * Derives the Tailwind v4 theme from lib/design/tokens.json (M2.4). Pure: no I/O.
 * scripts/ui/tokens.mjs writes renderThemeCss(deriveTheme(tokens)) to
 * lib/design/theme.generated.css; the /dev/ui gallery and the tests read
 * deriveTheme() directly, so they show exactly what the stylesheet contains.
 *
 * Every tokens.json value is used unchanged: the AGENTS.md rulings, and the lane's
 * provisional shadow, focus and app-shell picks. What this file adds (names, line
 * heights, tracking, badge tints, lips, the bevel, sunk and glow effects, the inset
 * focus ring) is derived by the named rules below and never changes a token.
 */

const ROOT_FONT_PX = 16;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** Radius names for tokens.layout.radiiPx, smallest first. */
const RADIUS_NAMES = ["sm", "md", "lg", "xl", "pill"];
/** Type step names per role, for sizes sorted largest first. */
const TYPE_STEPS = { display: ["xl", "lg", "md", "sm"], ui: ["lg", "md", "sm", "xs"], code: ["md", "sm"] };
/** Line height = size x ratio, snapped to the nearest multiple of the spacing step. */
const LINE_HEIGHT_RATIO = { display: 1.1, ui: 1.4, code: 1.5 };
/** Display tracking tightens with size: 0 at 16 px, -0.02em at 40 px. */
const DISPLAY_TRACKING_EM_PER_PX = -0.02 / 24;
const TRACKING_NEUTRAL_PX = 16;
/** Small UI text opens up slightly on the dark ground: +0.005em per px below 14 px. */
const UI_TRACKING_EM_PER_PX = 0.005;
const UI_TRACKING_FROM_PX = 14;
const TRACKING_DECIMALS = 1000;
/** Font weight names for the weights tokens.json loads. */
const WEIGHT_NAMES = { 400: "regular", 600: "semibold" };
/** next/font variables (lib/ui/fonts.ts) and generic fallbacks per family. */
const FONT_SOURCES = {
  Fraunces: { variable: "--font-fraunces", generic: ["ui-serif", "Georgia", "serif"] },
  "Instrument Sans": { variable: "--font-instrument-sans", generic: ["ui-sans-serif", "system-ui", "sans-serif"] },
  "JetBrains Mono": { variable: "--font-mono", generic: ["ui-monospace", "Menlo", "Consolas", "monospace"] },
};
/** tokens.json shadow keys, lowest elevation first, with what each one is for. */
const ELEVATIONS = [
  { name: "raised", use: "the fixed base of buttons, keys, toggles" },
  { name: "panel", use: "panels and cards" },
  { name: "overlay", use: "tooltips, popovers, the notice" },
];
/**
 * Opaque status tints for badges: 16% of a status colour over surface-2, mixed in
 * gamma-encoded sRGB like CSS color-mix(in srgb). Each pairs with one text colour.
 */
const TINT_WEIGHT = 0.16;
const TINT_BASE = "surface-2";
const TINT_TEXT = { ok: "ok-text", err: "err-text", focus: "focus" };
/**
 * Lips: the darker edge under a pressable face (the face sinks onto it when
 * pressed). 35% of accent-ink over the face colour, mixed like the tints.
 */
const LIP_SHADE = 0.35;
const LIP_FACES = ["accent", "err"];
/** The app shell's panel arrangements (tokens.json layout.shell.arrangement picks one). */
export const SHELL_ARRANGEMENTS = Object.freeze(["docked", "floating"]);
/** The shell's layers, bottom to top: their z-indexes must rise in this order. */
export const SHELL_LAYERS = Object.freeze(["world", "panels", "chrome", "overlay"]);

/** @param {string} hex */
function assertHex(hex, where) {
  if (typeof hex !== "string" || !HEX_COLOR.test(hex)) throw new Error(`${where}: "${hex}" is not #RRGGBB`);
  return hex;
}

/** "#E0653C" -> "224 101 60". */
function rgbTriplet(hex) {
  const value = hex.slice(1);
  return [0, 2, 4].map((at) => parseInt(value.slice(at, at + 2), 16)).join(" ");
}

function assertText(value, where) {
  if (typeof value !== "string" || value.trim() === "") throw new Error(`${where}: expected a CSS value, got ${JSON.stringify(value)}`);
  return value;
}

function assertPx(value, where) {
  if (!Number.isInteger(value) || value < 0) throw new Error(`${where}: expected whole px, got ${JSON.stringify(value)}`);
  return value;
}

function kebab(name) {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function rem(px) {
  return `${px / ROOT_FONT_PX}rem`;
}

function deriveColors(tokens) {
  const ui = Object.entries(tokens.ui).map(([name, hex]) => ({ name, hex: assertHex(hex, `ui.${name}`) }));
  const diorama = Object.entries(tokens.diorama).map(([name, hex]) => ({
    name: `diorama-${kebab(name)}`,
    hex: assertHex(hex, `diorama.${name}`),
  }));
  return [...ui, ...diorama];
}

function mixHex(top, base, weight) {
  const channel = (hex, at) => parseInt(hex.slice(1 + at, 3 + at), 16);
  const mixed = [0, 2, 4].map((at) => Math.round(channel(top, at) * weight + channel(base, at) * (1 - weight)));
  return `#${mixed.map((value) => value.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

function deriveTints(ui) {
  const base = assertHex(ui[TINT_BASE], `ui.${TINT_BASE}`);
  return Object.entries(TINT_TEXT).map(([source, text]) => ({
    name: `${source}-tint`,
    hex: mixHex(assertHex(ui[source], `ui.${source}`), base, TINT_WEIGHT),
    source,
    text,
  }));
}

function deriveLips(ui) {
  const shade = assertHex(ui["accent-ink"], "ui.accent-ink");
  return LIP_FACES.map((face) => ({
    name: `${face}-lip`,
    hex: mixHex(shade, assertHex(ui[face], `ui.${face}`), LIP_SHADE),
    face,
  }));
}

function deriveRadii(layout) {
  if (layout.radiiPx.length !== RADIUS_NAMES.length) {
    throw new Error(`layout.radiiPx needs ${RADIUS_NAMES.length} values, got ${layout.radiiPx.length}`);
  }
  return layout.radiiPx.map((px, index) => ({ name: RADIUS_NAMES[index], px }));
}

function trackingEm(role, sizePx) {
  if (role === "display") return Math.round(DISPLAY_TRACKING_EM_PER_PX * (sizePx - TRACKING_NEUTRAL_PX) * TRACKING_DECIMALS) / TRACKING_DECIMALS;
  if (role === "ui") return Math.max(0, (UI_TRACKING_FROM_PX - sizePx) * UI_TRACKING_EM_PER_PX);
  return 0;
}

function deriveTypeScale(type, stepPx) {
  return Object.entries(TYPE_STEPS).flatMap(([role, steps]) => {
    const spec = type[role];
    if (!spec) throw new Error(`type.${role} is missing`);
    const sizes = [...spec.sizesPx].sort((a, b) => b - a);
    if (sizes.length !== steps.length) throw new Error(`type.${role}.sizesPx needs ${steps.length} sizes`);
    return sizes.map((sizePx, index) => ({
      name: `${role}-${steps[index]}`,
      role,
      family: spec.family,
      sizePx,
      lineHeightPx: Math.round((sizePx * LINE_HEIGHT_RATIO[role]) / stepPx) * stepPx,
      trackingEm: trackingEm(role, sizePx),
      // Display text is set in its only loaded weight; UI and code inherit theirs.
      weight: role === "display" ? spec.weights[0] : null,
    }));
  });
}

function deriveFonts(type) {
  return Object.entries(type).map(([role, spec]) => {
    const source = FONT_SOURCES[spec.family];
    if (!source) throw new Error(`type.${role}.family "${spec.family}" has no next/font source in lib/ui/fonts.ts`);
    const stack = [`var(${source.variable}, ${source.generic[0]})`, ...source.generic].join(", ");
    return { role, family: spec.family, variable: source.variable, weights: spec.weights, stack };
  });
}

function deriveWeights(type) {
  const weights = [...new Set(Object.values(type).flatMap((spec) => spec.weights))].sort((a, b) => a - b);
  return weights.map((value) => {
    const name = WEIGHT_NAMES[value];
    if (!name) throw new Error(`font weight ${value} has no name in lib/design/theme.mjs`);
    return { name, value };
  });
}

function deriveShadows(tokens) {
  if (!tokens.shadow) throw new Error("shadow is missing");
  const elevation = ELEVATIONS.map(({ name, use }) => ({ name, use, value: assertText(tokens.shadow[name], `shadow.${name}`) }));
  const raised = elevation[0].value;
  const lit = rgbTriplet(assertHex(tokens.ui.ink, "ui.ink"));
  const sun = rgbTriplet(assertHex(tokens.feel.hoverGlow, "feel.hoverGlow"));
  return {
    elevation,
    effects: [
      { name: "bevel", use: "lit top edge of a pressable face", value: `inset 0 1px 0 0 rgb(${lit} / 0.16)` },
      { name: "sunk", use: "pressed face: the raised shadow turned inward", value: `inset ${raised}` },
      { name: "glow", use: "hover glow (feel.hoverGlow)", value: `0 0 0 1px rgb(${sun} / 0.5), 0 0 16px 2px rgb(${sun} / 0.28)` },
    ],
  };
}

function deriveFocusRing(focus) {
  if (!focus) throw new Error("focus is missing");
  const width = assertPx(focus.ringPx, "focus.ringPx");
  const offset = assertPx(focus.offsetPx, "focus.offsetPx");
  const halo = assertPx(focus.haloPx, "focus.haloPx");
  // One bg-coloured box-shadow fills the gap inside the ring, runs under it, and extends `halo` px past it.
  // The inset ring mirrors it inside the box: halo at the edge, then the ring, then the gap.
  const haloColor = assertHex(focus.haloColor, "focus.haloColor");
  return { width, offset, haloPx: offset + width + halo, insetOffset: -(halo + width), haloColor };
}

function assertZ(value, where) {
  if (!Number.isInteger(value) || value < 0) throw new Error(`${where}: expected a whole z-index from 0, got ${JSON.stringify(value)}`);
  return value;
}

/**
 * The app shell's numbers (tokens.json layout.shell, provisional): the arrangement, the
 * chrome height and the floating panels' inset and gap (in rem, so they follow the text
 * size like every other length), and one z-index per layer, rising world to overlay.
 * @param {import("./theme.d.mts").DesignTokens["layout"]} layout
 * @returns {import("./theme.d.mts").DerivedShell}
 */
export function deriveShell(layout) {
  const shell = layout.shell;
  if (!shell) throw new Error("layout.shell is missing");
  if (!SHELL_ARRANGEMENTS.includes(shell.arrangement)) {
    throw new Error(`layout.shell.arrangement: ${JSON.stringify(shell.arrangement)} is not one of ${SHELL_ARRANGEMENTS.join(", ")}`);
  }
  const zIndex = Object.fromEntries(SHELL_LAYERS.map((layer) => [layer, assertZ(shell.zIndex?.[layer], `layout.shell.zIndex.${layer}`)]));
  const order = SHELL_LAYERS.map((layer) => zIndex[layer]);
  if (order.some((z, index) => index > 0 && z <= order[index - 1])) {
    throw new Error(`layout.shell.zIndex must rise ${SHELL_LAYERS.join(" < ")}, got ${order.join(", ")}`);
  }
  const length = (key) => {
    const px = assertPx(shell[key], `layout.shell.${key}`);
    return { px, value: rem(px) };
  };
  return {
    arrangement: shell.arrangement,
    chromeHeight: length("chromeHeightPx"),
    panelInset: length("panelInsetPx"),
    panelGap: length("panelGapPx"),
    zIndex,
  };
}

/**
 * @param {import("./theme.d.mts").DesignTokens} tokens
 * @returns {import("./theme.d.mts").DerivedTheme}
 */
export function deriveTheme(tokens) {
  const stepPx = tokens.layout.spacingStepPx;
  return {
    colors: deriveColors(tokens),
    tints: deriveTints(tokens.ui),
    lips: deriveLips(tokens.ui),
    spacing: { px: stepPx, value: rem(stepPx) },
    radii: deriveRadii(tokens.layout),
    shadows: deriveShadows(tokens),
    typeScale: deriveTypeScale(tokens.type, stepPx),
    fonts: deriveFonts(tokens.type),
    weights: deriveWeights(tokens.type),
    breakpoints: [
      { name: "laptop", px: tokens.layout.breakpointsPx.noticeBelow },
      { name: "wide", px: tokens.layout.breakpointsPx.fullCockpitFrom },
    ],
    focusRing: deriveFocusRing(tokens.focus),
    shell: deriveShell(tokens.layout),
  };
}

/** Namespaces this design system owns; Tailwind's stock values in them are removed. */
const OWNED_NAMESPACES = ["color", "font", "font-weight", "text", "radius", "shadow", "inset-shadow", "drop-shadow", "text-shadow", "breakpoint"];

function typeLines(step) {
  const lines = [
    `  --text-${step.name}: ${rem(step.sizePx)}; /* ${step.sizePx} px */`,
    `  --text-${step.name}--line-height: calc(${step.lineHeightPx} / ${step.sizePx});`,
    `  --text-${step.name}--letter-spacing: ${step.trackingEm}em;`,
  ];
  if (step.weight !== null) lines.push(`  --text-${step.name}--font-weight: ${step.weight};`);
  return lines;
}

function focusRingUtility(ring) {
  return [
    "/* The focus ring (AGENTS.md 6.4; offset and halo provisional, tokens.json focus): the focus colour with a dark halo on both sides. */",
    "@utility focus-ring {",
    `  outline: ${ring.width}px solid var(--color-focus);`,
    `  outline-offset: ${ring.offset}px;`,
    `  box-shadow: 0 0 0 ${ring.haloPx}px ${ring.haloColor};`,
    "}",
    "",
    "/* The same ring drawn inside the box, for scroll panels flush with an edge that would clip the outer one. */",
    "@utility focus-ring-inset {",
    `  outline: ${ring.width}px solid var(--color-focus);`,
    `  outline-offset: ${ring.insetOffset}px;`,
    `  box-shadow: inset 0 0 0 ${ring.haloPx}px ${ring.haloColor};`,
    "}",
  ];
}

/** Custom properties for the app shell; --fb- keeps them clear of Tailwind's theme namespaces. */
function shellVariables(shell) {
  return [
    "/* The app shell (tokens.json layout.shell; provisional: the founder rules on mockups). */",
    ":root {",
    `  --fb-chrome-height: ${shell.chromeHeight.value}; /* ${shell.chromeHeight.px} px */`,
    `  --fb-panel-inset: ${shell.panelInset.value}; /* ${shell.panelInset.px} px */`,
    `  --fb-panel-gap: ${shell.panelGap.value}; /* ${shell.panelGap.px} px */`,
    ...SHELL_LAYERS.map((layer) => `  --fb-z-${layer}: ${shell.zIndex[layer]};`),
    "}",
  ];
}

/** @param {import("./theme.d.mts").DerivedTheme} theme */
export function renderThemeCss(theme) {
  return [
    "/*",
    " * GENERATED by scripts/ui/tokens.mjs from lib/design/tokens.json. Do not edit:",
    " * change tokens.json (AGENTS.md rulings plus provisional lane picks) and run `npm run ui:tokens`.",
    " * tests/ui/tokens-drift.test.ts fails when this file and tokens.json disagree.",
    " */",
    "@theme static {",
    ...OWNED_NAMESPACES.map((namespace) => `  --${namespace}-*: initial;`),
    "",
    ...theme.colors.map((color) => `  --color-${color.name}: ${color.hex};`),
    ...theme.tints.map((tint) => `  --color-${tint.name}: ${tint.hex}; /* ${Math.round(TINT_WEIGHT * 100)}% ${tint.source} over ${TINT_BASE}, for ${tint.text} text */`),
    ...theme.lips.map((lip) => `  --color-${lip.name}: ${lip.hex}; /* ${Math.round(LIP_SHADE * 100)}% accent-ink over ${lip.face}: the edge under a pressed face */`),
    "",
    `  --spacing: ${theme.spacing.value}; /* ${theme.spacing.px} px */`,
    ...theme.radii.map((radius) => `  --radius-${radius.name}: ${radius.px}px;`),
    ...[...theme.shadows.elevation, ...theme.shadows.effects].map((shadow) => `  --shadow-${shadow.name}: ${shadow.value};`),
    "",
    ...theme.typeScale.flatMap(typeLines),
    ...theme.weights.map((weight) => `  --font-weight-${weight.name}: ${weight.value};`),
    ...theme.breakpoints.map((point) => `  --breakpoint-${point.name}: ${point.px}px;`),
    "}",
    "",
    "/* Font stacks are inlined into utilities, never emitted: v1 owns --font-display until cutover. */",
    "@theme inline reference {",
    ...theme.fonts.map((font) => `  --font-${font.role}: ${font.stack};`),
    "}",
    "",
    ...shellVariables(theme.shell),
    "",
    ...focusRingUtility(theme.focusRing),
    "",
  ].join("\n");
}
