"use client";

import { useEffect, type ReactElement } from "react";
import styles from "@/components/world/scene/scene.module.css";
import { WORLD_STRINGS as S } from "@/components/world/worldStrings";
import { useMapView } from "@/lib/stores/mapView";

/**
 * The World Map without WebGL, or while the context is lost: the sky gradient only, named like the canvas it stands in for.
 * Only the 3D director calls `arrived()`, so with no director the map would stay "opening" for good: no sign, no Play, nothing for a
 * screen reader. While this sky is shown there is nothing to fly, so a landing is reported at once and the signs, the
 * wheel and Play work on the plain sky (brief-final H1/D4). Added by helper PAGES.
 */
export function MapSky(): ReactElement {
  const at = useMapView((state) => state.at);
  const phase = useMapView((state) => state.phase);
  const arrived = useMapView((state) => state.arrived);
  useEffect(() => {
    if (at !== null && (phase === "opening" || phase === "flying")) arrived();
  }, [at, phase, arrived]);
  return <div className={styles.skyFallback} role="img" aria-label={S.mapLabel} />;
}
