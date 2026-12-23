"use client";
/**
 * The surprise crate's screen part (founder pick "Every 10 lessons"). The crate itself is in the map's 3D world
 * (components/world/mapfly/crateScene.ts): it falls onto Home Farm's island when the player stands there on the map, waits with a soft
 * glow, and opens at a click; this file holds what is flat: the click spot over the crate, and the small wooden sign with the two lines
 * and the buttons. Never inside a lesson or a challenge. The crate stays until it is opened, also after a reload (lib/game/crates.ts
 * keeps the count in the save). Motion turned down: the crate is simply there. Nothing plays a sound.
 */
import Link from "next/link";
import { useEffect, useState, type ReactElement } from "react";
import { cratesState, openCrate } from "@/lib/game/crates";
import { useMapView } from "@/lib/stores/mapView";
import { kitFontVariable } from "@/lib/ui/kitFont";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import { CRATE_COPY, decorationName } from "./copy";
import styles from "./crate.module.css";

/** The lid and the rise take about 3 s in the 3D world; the sign comes when the decoration stands in its light. */
const SIGN_AFTER_MS = 3200;
/** The crate lands a moment after the map stands on Home Farm. */
const LAND_AFTER_MS = 900;

export function CrateMoment(): ReactElement | null {
  const progress = useSaveProgress();
  const getKit = useRunKitGetter();
  const reduced = useMotionPolicy() === "reduce";
  const crate = useMapView((state) => state.crate);
  const at = useMapView((state) => state.at);
  const phase = useMapView((state) => state.phase);
  const [item, setItem] = useState<string | null>(null);
  const [sign, setSign] = useState(false);
  const pending = progress === null ? null : cratesState(progress.save, progress.registry).pending;
  const here = at === "home-farm" && phase === "here";
  useEffect(() => {
    if (!here || pending === null || crate.stage !== "none" || item !== null) return undefined;
    const timer = setTimeout(() => useMapView.getState().crateLand(), reduced ? 0 : LAND_AFTER_MS);
    return () => clearTimeout(timer);
  }, [here, pending, crate.stage, item, reduced]);
  useEffect(() => {
    if (crate.stage !== "opening") return undefined;
    const timer = setTimeout(() => setSign(true), reduced ? 0 : SIGN_AFTER_MS);
    return () => clearTimeout(timer);
  }, [crate.stage, reduced]);
  // The crate leaves with the map's page.
  useEffect(() => () => useMapView.getState().crateGo(), []);
  const open = (): void => {
    const kit = getKit();
    let got: string | null = null;
    kit.saveStore.update((save) => {
      const result = openCrate(save, kit.registry, Date.now());
      if (!result.ok) return save;
      got = result.value.item;
      return result.value.save;
    });
    if (got === null) return;
    setItem(got);
    useMapView.getState().crateOpen(got);
  };
  const close = (): void => {
    setSign(false);
    setItem(null);
    useMapView.getState().crateGo();
  };
  if (crate.stage === "wait" && crate.spot !== null) {
    return (
      <div className={`${kitFontVariable} ${styles.layer}`} data-crate="closed">
        <button type="button" className={styles.spot} style={{ left: crate.spot.x, top: crate.spot.y }} onClick={open} aria-label={`${CRATE_COPY.landed} ${CRATE_COPY.open}`} />
      </div>
    );
  }
  if (sign && item !== null) {
    return (
      <div className={`${kitFontVariable} ${styles.layer}`} role="region" aria-label={CRATE_COPY.landed} data-crate="open">
        <div className={styles.sign}>
          <p className={styles.line}>{CRATE_COPY.landed}</p>
          <p className={`${styles.line} ${styles["line-big"]}`} data-crate-inside="">{CRATE_COPY.inside(decorationName(item))}</p>
          <div className={styles.buttons}>
            <Link href={`/shop?place=${item}`} className={styles.put} onClick={close}>{CRATE_COPY.put}</Link>
            <button type="button" className={styles.later} onClick={close}>{CRATE_COPY.later}</button>
          </div>
        </div>
      </div>
    );
  }
  return null;
}
