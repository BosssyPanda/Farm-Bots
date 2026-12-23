"use client";
/**
 * The island's sign, bottom middle: a wooden board on 2 ropes with a paper panel (the number chip and its progress ring,
 * the name, the progress line) and a big painted Play plank like the game's Run plank. Pressing Play asks the map to
 * go down into the island (enter) and opens /island/<id> at once with the router; it stays a real link, so cmd-click
 * works. A closed island shows the lock and "Coming soon" and no Play plank.
 *
 * The board swings: it leaves up and away towards the side the flight goes, and the new one drops in and swings to
 * rest (spring; transform and opacity only). Reduced motion: a short fade.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as m from "motion/react-m";
import type { MouseEvent, ReactElement } from "react";
import { Icon } from "@/components/icons/Icon";
import { conceptsDoneText } from "@/components/screens/copy";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { DURATION, EASE } from "@/lib/motion";
import { useMapView, type MapWay } from "@/lib/stores/mapView";
import { MAP_COPY } from "./copy";
import styles from "./signs.module.css";
import { isClosed, type MapIsland } from "./mapTypes";

/** Rope-hung board: loose enough to swing a little past rest before it settles. */
const SWING = { type: "spring", stiffness: 130, damping: 8, mass: 1 } as const;

function swingVariants(reduced: boolean) {
  if (reduced) {
    return {
      enter: { opacity: 0 },
      rest: { opacity: 1, transition: { duration: DURATION.quick, ease: EASE.standard } },
      leave: { opacity: 0, transition: { duration: DURATION.quick, ease: EASE.exit } },
    };
  }
  return {
    enter: (way: MapWay) => ({ opacity: 0, rotate: -way * 7, x: -way * 60, y: -170 }),
    rest: { opacity: 1, rotate: 0, x: 0, y: 0, transition: { default: SWING, opacity: { duration: DURATION.standard, ease: EASE.standard } } },
    leave: (way: MapWay) => ({
      opacity: 0,
      rotate: way * 12,
      x: way * 160,
      y: -120,
      transition: { duration: DURATION.slow, ease: EASE.exit },
    }),
  };
}

/** Play: the camera goes down into the island and its page opens at once. Shared by the Play link and the Enter key. */
export function usePlayIsland(): (id: string) => void {
  const router = useRouter();
  const enter = useMapView((state) => state.enter);
  return (id) => {
    // A quick click on a sign that is leaving would open the island just left: only the sign at rest plays.
    if (useMapView.getState().phase !== "here") return;
    enter();
    router.push(`/island/${id}`);
  };
}

export interface IslandSignProps {
  readonly island: MapIsland;
  /** The island's place in the unlock order, 0 to 8. */
  readonly index: number;
  /** The save's suggested island: it carries the "Next" tag. */
  readonly suggested: boolean;
  readonly way: MapWay;
  readonly reduced: boolean;
}

export function IslandSign({ island, index, suggested, way, reduced }: IslandSignProps): ReactElement {
  const playIsland = usePlayIsland();
  const closed = isClosed(island);
  const href = `/island/${island.id}`;
  const play = (event: MouseEvent<HTMLAnchorElement>): void => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    playIsland(island.id);
  };
  const progress = island.done === null ? null : conceptsDoneText(island.done, island.total);
  return (
    <m.div
      className={styles.swing}
      custom={way}
      variants={swingVariants(reduced)}
      initial="enter"
      animate="rest"
      exit="leave"
      data-island-sign={island.id}
    >
      <div className={styles.board} data-closed={closed ? "true" : undefined}>
        <div className={styles.paper}>
          <span className={styles.chip} data-next={suggested && !closed ? "true" : undefined}>
            <span className={styles.chipNumber}>{index + 1}</span>
            {!closed && <ProgressRing done={island.done} total={island.total} className={styles.ring} />}
          </span>
          <span className={styles.words}>
            <h2 className={styles.name}>{island.name}</h2>
            {closed ? (
              <p className={styles.line}>
                <Icon name="lock" size={16} className={styles.lock} />
                {island.availability !== "coming-soon" && island.locked ? (island.chainSentence ?? "") : MAP_COPY.comingSoonTag}
              </p>
            ) : (
              <p className={styles.line}>
                {suggested && <span className={styles.next}>{MAP_COPY.nextTag}</span>}
                {progress}
              </p>
            )}
          </span>
        </div>
        {!closed && (
          <span className={styles.slots}>
          <span className={styles.slot}>
            <Link href={href} aria-label={`Play, ${island.name}`} className={styles.play} onClick={play} data-play={island.id}>
              <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false" className={styles.playArrow}>
                <path d="M7 5l12 7-12 7z" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
              </svg>
              <span aria-hidden="true">Play</span>
            </Link>
          </span>
          {island.farmOpen === true && (
            <Link href="/farm" className={styles.farmSign} data-farm-sign>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" className={styles.farmIcon}>
                <path d="M12 21V9M12 12C8 12 6 9 6 5c4 0 6 3 6 7ZM12 14c4 0 6-3 6-7-4 0-6 3-6 7Z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>{MAP_COPY.myFarm}</span>
            </Link>
          )}
          </span>
        )}
      </div>
    </m.div>
  );
}
