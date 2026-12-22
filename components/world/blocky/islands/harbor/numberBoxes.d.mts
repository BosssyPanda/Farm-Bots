/** Types for numberBoxes.mjs (a whole number as plain boxes for a crate's plate). Keep in step with the implementation. */
export type NumberBox = [number, number, number, number, number, number, string];

/** The text a number shows, or null when the plate cannot carry it (whole numbers from -9 to 99 only). */
export function plateText(n: number): string | null;
/** Width in pixels of a text of `count` glyphs. */
export function textColumns(count: number): number;
export function numberBoxes(text: string, options?: { origin?: readonly [number, number, number]; px?: number; depth?: number; colour?: string }): NumberBox[];
