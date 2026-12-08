/**
 * The one palette source (docs/lanes.md). Values live in tokens.json, copied
 * verbatim from AGENTS.md; this module only gives them types. The Tailwind
 * @theme is generated from the same JSON (npm run ui:tokens) and a drift test
 * keeps the two in step. Changing a value needs founder approval.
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

export default tokens;
