/** Types for lib/design/theme.mjs (plain ESM so scripts/ui/tokens.mjs can run it under Node). */

export type TypeRole = "display" | "ui" | "code";

/** How the shell places its panels: flush to the window edges, or inset as cards. */
export type ShellArrangement = "docked" | "floating";
/** The shell's layers, bottom to top. */
export type ShellLayer = "world" | "panels" | "chrome" | "overlay";

/** tokens.json layout.shell: the lane's provisional app-shell numbers (the founder rules on mockups). */
export interface ShellTokens {
  readonly status: string;
  /** One of SHELL_ARRANGEMENTS; deriveShell refuses anything else. */
  readonly arrangement: string;
  readonly chromeHeightPx: number;
  readonly panelInsetPx: number;
  readonly panelGapPx: number;
  readonly zIndex: Readonly<Record<ShellLayer, number>>;
}

export interface ShellLength {
  readonly px: number;
  /** The same length in rem, so it follows the text size. */
  readonly value: string;
}

export interface DerivedShell {
  readonly arrangement: ShellArrangement;
  readonly chromeHeight: ShellLength;
  readonly panelInset: ShellLength;
  readonly panelGap: ShellLength;
  readonly zIndex: Readonly<Record<ShellLayer, number>>;
}

export interface TypeTokens {
  readonly family: string;
  readonly weights: readonly number[];
  readonly sizesPx: readonly number[];
}

export interface DesignTokens {
  readonly diorama: Readonly<Record<string, string>>;
  readonly ui: Readonly<Record<string, string>>;
  readonly contrast: Readonly<Record<string, number>>;
  readonly type: Readonly<Record<TypeRole, TypeTokens>>;
  readonly layout: {
    readonly spacingStepPx: number;
    readonly radiiPx: readonly number[];
    readonly breakpointsPx: { readonly noticeBelow: number; readonly fullCockpitFrom: number };
    readonly cockpitColumnsPx: { readonly left: readonly number[]; readonly right: readonly number[] };
    readonly focusRingPx: number;
    readonly minTargetPx: number;
    readonly shell: ShellTokens;
  };
  readonly feel: {
    readonly pressSinkPx: number;
    readonly pressSoundMs: number;
    readonly pressReturnMs: number;
    readonly hoverLiftPx: number;
    readonly hoverGlow: string;
    readonly runPulseMs: number;
    readonly runPulseColor: string;
  };
  /** The lane's provisional elevation shadows (CSS box-shadow values). */
  readonly shadow: {
    readonly status: string;
    readonly raised: string;
    readonly panel: string;
    readonly overlay: string;
  };
  /** The lane's provisional focus ring numbers around the ruled 2 px ring. */
  readonly focus: {
    readonly status: string;
    readonly ringPx: number;
    readonly offsetPx: number;
    readonly haloPx: number;
    readonly haloColor: string;
  };
}

export interface ThemeColor {
  /** Tailwind colour name: `bg-${name}`, `text-${name}`, `var(--color-${name})`. */
  readonly name: string;
  readonly hex: string;
}

export interface ThemeTint {
  /** Tailwind colour name, e.g. `bg-ok-tint`. */
  readonly name: string;
  readonly hex: string;
  /** The ui colour mixed in. */
  readonly source: string;
  /** The ui colour that text on this tint uses. */
  readonly text: string;
}

export interface ThemeLip {
  /** Tailwind colour name, e.g. `bg-accent-lip`. */
  readonly name: string;
  readonly hex: string;
  /** The face colour it sits under. */
  readonly face: string;
}

export interface ThemeShadow {
  readonly name: string;
  readonly use: string;
  readonly value: string;
}

export interface TypeStep {
  /** Tailwind text size name: `text-${name}`. */
  readonly name: string;
  readonly role: TypeRole;
  readonly family: string;
  readonly sizePx: number;
  readonly lineHeightPx: number;
  readonly trackingEm: number;
  /** Set for display steps (their only loaded weight); null where the weight is inherited. */
  readonly weight: number | null;
}

export interface ThemeFont {
  readonly role: TypeRole;
  readonly family: string;
  /** The next/font CSS variable (lib/ui/fonts.ts) the stack starts with. */
  readonly variable: string;
  readonly weights: readonly number[];
  readonly stack: string;
}

export interface DerivedTheme {
  /** ui colours (names as in tokens.json) then diorama colours (`diorama-<kebab>`), values verbatim. */
  readonly colors: readonly ThemeColor[];
  /** Derived opaque badge tints; never a ruled value. */
  readonly tints: readonly ThemeTint[];
  /** Derived edges under pressable faces; never a ruled value. */
  readonly lips: readonly ThemeLip[];
  readonly spacing: { readonly px: number; readonly value: string };
  readonly radii: readonly { readonly name: string; readonly px: number }[];
  readonly shadows: {
    /** raised, panel, overlay: surfaces at rest, as tokens.json shadow gives them. */
    readonly elevation: readonly ThemeShadow[];
    /** bevel, sunk, glow: state effects on pressable faces. */
    readonly effects: readonly ThemeShadow[];
  };
  readonly typeScale: readonly TypeStep[];
  readonly fonts: readonly ThemeFont[];
  readonly weights: readonly { readonly name: string; readonly value: number }[];
  readonly breakpoints: readonly { readonly name: string; readonly px: number }[];
  readonly focusRing: {
    readonly width: number;
    readonly offset: number;
    /** Spread of the halo box-shadow: covers the offset gap, the ring and focus.haloPx beyond. */
    readonly haloPx: number;
    /** outline-offset of the inset ring (negative): the ring sits focus.haloPx inside the edge. */
    readonly insetOffset: number;
    readonly haloColor: string;
  };
  readonly shell: DerivedShell;
}

export const SHELL_ARRANGEMENTS: readonly ShellArrangement[];
export const SHELL_LAYERS: readonly ShellLayer[];
export function deriveShell(layout: DesignTokens["layout"]): DerivedShell;
export function deriveTheme(tokens: DesignTokens): DerivedTheme;
export function renderThemeCss(theme: DerivedTheme): string;
