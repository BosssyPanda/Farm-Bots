"use client";
/**
 * The surprise crate (founder pick "Every 10 lessons"): on the next visit of the map or of Home Farm a wooden crate of blocks falls
 * onto the island and waits; a click opens it, the decoration rises out of it, then the two lines and "Later". It stays until the
 * player opens it, also after a reload (lib/game/crates.ts keeps the count in the save). Motion turned down: the crate is simply
 * there. Nothing plays a sound. The decoration is a plain stand-in until ART's models land (sprint/skins-decor), and "Put it on your
 * farm" waits for the shop's placing view (sprint/shop), so only "Later" shows.
 */
import { usePathname } from "next/navigation";
import { useState, type ReactElement } from "react";
import { cratesState, openCrate } from "@/lib/game/crates";
import { kitFontVariable } from "@/lib/ui/kitFont";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import { CRATE_COPY, decorationName } from "./copy";
import styles from "./crate.module.css";

const WHERE: ReadonlyArray<string> = ["/map", "/island/home-farm"];

export function CrateMoment(): ReactElement | null {
  const path = usePathname();
  const progress = useSaveProgress();
  const getKit = useRunKitGetter();
  const [opened, setOpened] = useState<{ readonly item: string } | null>(null);
  const [later, setLater] = useState(false);
  if (!WHERE.includes(path) || later) return null;
  const pending = progress === null ? null : cratesState(progress.save, progress.registry).pending;
  if (opened === null && pending === null) return null;
  const open = (): void => {
    const kit = getKit();
    let item: string | null = null;
    kit.saveStore.update((save) => {
      const result = openCrate(save, kit.registry, Date.now());
      if (!result.ok) return save;
      item = result.value.item;
      return result.value.save;
    });
    if (item !== null) setOpened({ item });
  };
  return (
    <div className={`${kitFontVariable} ${styles.layer}`} role="region" aria-label={CRATE_COPY.landed} data-crate={opened === null ? "closed" : "open"}>
      {opened === null ? (
        <button type="button" className={styles.crate} onClick={open} aria-label={`${CRATE_COPY.landed} ${CRATE_COPY.open}`}>
          <span className={styles.lid} />
          <span className={styles.slats} />
          <span className={styles.dust} aria-hidden="true"><i /><i /><i /><i /></span>
        </button>
      ) : (
        <div className={styles.card}>
          <span className={styles.gift} aria-hidden="true" />
          <p className={styles.line}>{CRATE_COPY.landed}</p>
          <p className={styles.line} data-crate-inside="">{CRATE_COPY.inside(decorationName(opened.item))}</p>
          <button type="button" className={styles.later} onClick={() => setLater(true)}>{CRATE_COPY.later}</button>
        </div>
      )}
    </div>
  );
}
