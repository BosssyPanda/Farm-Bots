/**
 * Quality store (AGENTS.md §6.2): the render tier, lite | medium | high. The probe and PerformanceMonitor
 * (M2 step 7) set the detected tier; Settings can override it. There is no default tier: until one of the
 * two sets it, the effective tier is null and the scene waits for it.
 */
import { create } from "zustand";

export const QUALITY_TIERS = ["lite", "medium", "high"] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

export interface QualityState {
  readonly detected: QualityTier | null;
  /** The Settings choice; null follows the detected tier. */
  readonly override: QualityTier | null;
  readonly setDetected: (tier: QualityTier) => void;
  readonly setOverride: (tier: QualityTier | null) => void;
}

function checkTier(tier: QualityTier): QualityTier {
  if (!QUALITY_TIERS.includes(tier)) throw new RangeError(`quality tier "${tier}" is not one of ${QUALITY_TIERS.join(", ")}`);
  return tier;
}

export function setDetectedTier(tier: QualityTier): void {
  useQualityStore.setState({ detected: checkTier(tier) });
}

export function setQualityOverride(tier: QualityTier | null): void {
  useQualityStore.setState({ override: tier === null ? null : checkTier(tier) });
}

export const useQualityStore = create<QualityState>()(() => ({
  detected: null,
  override: null,
  setDetected: setDetectedTier,
  setOverride: setQualityOverride,
}));

export const selectDetectedTier = (state: QualityState): QualityTier | null => state.detected;
export const selectQualityOverride = (state: QualityState): QualityTier | null => state.override;
export const selectEffectiveTier = (state: QualityState): QualityTier | null => state.override ?? state.detected;
