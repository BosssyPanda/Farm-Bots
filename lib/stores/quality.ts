/**
 * Quality store (AGENTS.md §6.2): the render tier, lite | medium | high. A visit starts on high, exactly the
 * picture the islands were approved in. The frame watch (components/world/host/qualityWatch.ts) only ever
 * steps the detected tier down, one step at a time, and nothing steps it up again until the page is reloaded;
 * the store lives in memory, so the step is kept while the player goes from island to island. Settings can
 * override it (no screen does yet).
 */
import { create } from "zustand";

export const QUALITY_TIERS = ["lite", "medium", "high"] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

/** Every visit starts here: today's full picture. */
export const START_TIER: QualityTier = "high";

export interface QualityState {
  readonly detected: QualityTier;
  /** The Settings choice; null follows the detected tier. */
  readonly override: QualityTier | null;
  readonly setDetected: (tier: QualityTier) => void;
  /** One step down (high to medium to lite); returns the new tier, or null when it is already lite. */
  readonly lowerDetected: () => QualityTier | null;
  readonly setOverride: (tier: QualityTier | null) => void;
}

function checkTier(tier: QualityTier): QualityTier {
  if (!QUALITY_TIERS.includes(tier)) throw new RangeError(`quality tier "${tier}" is not one of ${QUALITY_TIERS.join(", ")}`);
  return tier;
}

export function setDetectedTier(tier: QualityTier): void {
  useQualityStore.setState({ detected: checkTier(tier) });
}

/** The tier one step below, or null for lite. */
export function lowerTier(tier: QualityTier): QualityTier | null {
  const at = QUALITY_TIERS.indexOf(checkTier(tier));
  return at <= 0 ? null : (QUALITY_TIERS[at - 1] ?? null);
}

export function lowerDetectedTier(): QualityTier | null {
  const next = lowerTier(useQualityStore.getState().detected);
  if (next !== null) useQualityStore.setState({ detected: next });
  return next;
}

export function setQualityOverride(tier: QualityTier | null): void {
  useQualityStore.setState({ override: tier === null ? null : checkTier(tier) });
}

export const useQualityStore = create<QualityState>()(() => ({
  detected: START_TIER,
  override: null,
  setDetected: setDetectedTier,
  lowerDetected: lowerDetectedTier,
  setOverride: setQualityOverride,
}));

export const selectDetectedTier = (state: QualityState): QualityTier => state.detected;
export const selectQualityOverride = (state: QualityState): QualityTier | null => state.override;
export const selectEffectiveTier = (state: QualityState): QualityTier => state.override ?? state.detected;
