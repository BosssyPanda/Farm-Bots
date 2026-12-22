/** Types for stage.mjs (the Call Rail's cube and tag). Keep in step with the implementation. */
export const TAG_CHARS: string;
export const TAG_MAX_CHARS: number;
/** The text a tag can draw: the engine's literal without a long's `L` suffix, only font characters, at most TAG_MAX_CHARS. */
export function tagText(literal: string): string;
export type TagBox = [number, number, number, number, number, number, string, boolean?];
/** The tag's boxes (a dark plate and the glyphs on its front), centred on the origin, in metres. */
export function tagBoxes(text: string, tone: 'call' | 'gold' | 'red'): TagBox[];
