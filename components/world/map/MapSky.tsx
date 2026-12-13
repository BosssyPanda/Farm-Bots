import type { ReactElement } from "react";
import styles from "@/components/world/scene/scene.module.css";
import { WORLD_STRINGS as S } from "@/components/world/worldStrings";

/** The World Map without WebGL: the sky gradient only, named like the canvas it stands in for. */
export function MapSky(): ReactElement {
  return <div className={styles.skyFallback} role="img" aria-label={S.mapLabel} />;
}
