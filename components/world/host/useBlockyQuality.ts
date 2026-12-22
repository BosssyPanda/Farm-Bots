"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { SceneActivity } from "@/components/world/scene/sceneBridge";
import { selectQualityOverride, lowerDetectedTier, selectEffectiveTier, useQualityStore, type QualityTier } from "@/lib/stores/quality";
import { usePlaybackStore } from "@/lib/stores/playback";
import { selectRunPhase, useSessionStore } from "@/lib/stores/session";
import type { BlockyRuntime } from "./blockyRuntime";
import { createBeatHandler, createFrameWatch } from "./qualityWatch";
import { getTuning, settingsFor, subscribeTuning, type RenderSettings } from "./qualitySettings";

/** The tier on show (the Settings override, else what the frame watch has reached) and what it switches. */
export function useRenderSettings(): { readonly tier: QualityTier; readonly settings: RenderSettings } {
  const tier = useQualityStore(selectEffectiveTier);
  const tuning = useSyncExternalStore(subscribeTuning, getTuning, getTuning);
  return useMemo(() => ({ tier, settings: { ...settingsFor(tier), ...tuning } }), [tier, tuning]);
}

/** The canvas's highest pixel ratio for the block island in the tier on show (the canvas applies it on its next render). */
export function useBlockyMaxDpr(): number {
  return useRenderSettings().settings.maxDpr;
}

/** Whether the world map's camera is on the move (a flight, a fade, the first reveal, the blend to or from an island's page): not calm, so the quality step never lands there. */
export function mapIsMoving(state: { readonly stage: string; readonly blend: number } | null): boolean {
  return state !== null && (state.stage !== "idle" || (state.blend > 0 && state.blend < 1));
}

/** Whether the island is calm: no run plays or waits for its reply and no win or other scripted moment is on. */
function isCalm(activity: SceneActivity, runtime: BlockyRuntime, moving: () => boolean): boolean {
  return !moving() && selectRunPhase(useSessionStore.getState()) === "idle" && !usePlaybackStore.getState().playing && !activity.read().waiting && !runtime.animating;
}

/**
 * The automatic light mode: watches the real time between frames while the island is on show and takes one
 * step down the quality tiers when they stay slow (qualityWatch.ts). Counting starts 3 s after the island has
 * arrived; the step it reaches is kept in the store, so the next island starts there and nothing goes up again.
 * With a Settings override or at lite there is nothing to take, so it does not watch.
 */
export function useFrameWatch(runtime: BlockyRuntime | null, activity: SceneActivity, mapState: () => { readonly stage: string; readonly blend: number } | null = () => null): void {
  const overridden = useQualityStore((state) => selectQualityOverride(state) !== null);
  const lite = useQualityStore((state) => selectEffectiveTier(state) === "lite");
  useEffect(() => {
    if (runtime === null || overridden || lite) return undefined;
    const watch = createFrameWatch();
    watch.restart(performance.now());
    activity.setBeat(createBeatHandler(watch, { visible: () => document.visibilityState === "visible", calm: () => isCalm(activity, runtime, () => mapIsMoving(mapState())), lower: lowerDetectedTier }));
    const onVisibility = (): void => watch.interrupt();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      activity.setBeat(null);
    };
  }, [runtime, activity, overridden, lite, mapState]);
}
