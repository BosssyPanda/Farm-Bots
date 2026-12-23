/** Types for guideShot.mjs. */
/** A PNG data URL of a crop (ripe) or a machine of the player's own farm, size x size pixels, made once and kept. */
export function guideShot(id: string, size?: number): Promise<string>;
export function disposeGuideShot(): void;
