/**
 * The one palette source (docs/lanes.md). Values live in tokens.json; this module
 * only gives them types. Most are copied from AGENTS.md (§2, §6.1, §6.4; changing
 * one needs founder approval). The `shadow` and `focus` sections, and the JetBrains
 * Mono weight 400, are the lane's own picks, marked provisional in the data until
 * the founder reviews them at the first-pass preview.
 *
 * scripts/ui/tokens.mjs (npm run ui:tokens) generates the Tailwind @theme,
 * lib/design/theme.generated.css, from the same JSON; tests/ui/tokens-drift.test.ts
 * fails when the two disagree.
 */
import tokens from "./tokens.json";

export type DioramaColor = keyof typeof tokens.diorama;
export type UiColor = keyof typeof tokens.ui;

export const diorama: Readonly<Record<DioramaColor, string>> = tokens.diorama;
export const ui: Readonly<Record<UiColor, string>> = tokens.ui;
export const contrast: Readonly<Record<string, number>> = tokens.contrast;
export const type = tokens.type;
export const layout = tokens.layout;
export const feel = tokens.feel;
/** Provisional (tokens.json shadow.status). */
export const shadow = tokens.shadow;
/** Provisional (tokens.json focus.status). */
export const focus = tokens.focus;

export default tokens;
