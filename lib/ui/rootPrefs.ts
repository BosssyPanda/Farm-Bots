/**
 * Keeps <html> in step with the settings store while a new screen is mounted: the text size as
 * its font-size (every rem scales with it) and as --text-scale (the kit's px sizes multiply by it), and the resolved
 * motion policy as data-motion, the same things the root layout's pre-paint script sets from the saved preferences. It reads
 * the store and the OS setting directly, not a React render, so the first commit after
 * hydration never flashes the defaults. The returned cleanup removes both, so v1's page at /
 * never sees them.
 */
import { getSettings, subscribeSettings } from "@/lib/stores/settings";
import { reducedMotionQuery, resolveMotionPolicy } from "./motionPolicy";
import { ROOT_MOTION_ATTRIBUTE, rootFontSize, rootTextScale } from "./prefsSchema";

export function applyRootPrefs(root: HTMLElement = document.documentElement): () => void {
  const query = reducedMotionQuery();
  const apply = (): void => {
    const { textScale, motion } = getSettings();
    root.style.setProperty("font-size", rootFontSize(textScale));
    root.style.setProperty("--text-scale", rootTextScale(textScale));
    root.setAttribute(ROOT_MOTION_ATTRIBUTE, resolveMotionPolicy(motion, query?.matches ?? false));
  };
  apply();
  const unsubscribe = subscribeSettings((state, previous) => {
    if (state.textScale !== previous.textScale || state.motion !== previous.motion) apply();
  });
  query?.addEventListener("change", apply);
  return () => {
    unsubscribe();
    query?.removeEventListener("change", apply);
    root.style.removeProperty("font-size");
    root.style.removeProperty("--text-scale");
    root.removeAttribute(ROOT_MOTION_ATTRIBUTE);
  };
}
