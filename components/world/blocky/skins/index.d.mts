/** Types for skins/index.mjs. Keep in step with the implementation. */
import type { Bossy, BossyParts } from '../bossy.mjs';

export const SKIN_IDS: readonly string[];
/** The boxes of a skin (metres); null for Foreman Classic. Throws for an id that is not a skin. */
export function skinParts(id: string | null): BossyParts | null;
/** Dresses a Bossy made by createBossy in a skin; his moves keep working. */
export function dressBossy(bossy: Bossy, id: string | null): Bossy;
