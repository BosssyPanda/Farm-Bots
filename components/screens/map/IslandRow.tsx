"use client";
/**
 * The row of 9 number signs under the island's sign: 1 press flies straight to that island. The current island is
 * yellow, a finished one has the green tick, a closed one the lock; the name shows on hover and on keyboard focus.
 * It stays usable during a flight (the store keeps the latest wish).
 */
import type { ReactElement } from "react";
import { Icon } from "@/components/icons/Icon";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { cx } from "@/lib/ui/cx";
import { MAP_COPY, islandLinkName } from "./copy";
import styles from "./signs.module.css";
import { isClosed, type MapIsland } from "./mapTypes";

export interface IslandRowProps {
  readonly islands: readonly MapIsland[];
  /** The island on show, or the one the flight goes to. */
  readonly current: IslandId | null;
  readonly suggested: IslandId | null;
  readonly onGo: (id: IslandId) => void;
  readonly buttonRef: (id: IslandId, node: HTMLButtonElement | null) => void;
}

export function IslandRow({ islands, current, suggested, onGo, buttonRef }: IslandRowProps): ReactElement {
  return (
    <nav aria-label={MAP_COPY.islandsLabel} className={styles.row}>
      <ol className={styles.rowList}>
        {islands.map((island, index) => {
          const closed = isClosed(island);
          const finished = !closed && island.done !== null && island.done === island.total;
          const isCurrent = island.id === current;
          const name = islandLinkName({ ...island, suggested: island.id === suggested && !closed, comingSoon: island.availability === "coming-soon" });
          return (
            <li key={island.id} data-island={island.id} className={styles.rowItem}>
              <button
                ref={(node) => buttonRef(island.id, node)}
                type="button"
                aria-label={`${index + 1}, ${name}`}
                aria-current={isCurrent ? "true" : undefined}
                data-current={isCurrent ? "true" : undefined}
                data-state={closed ? "closed" : finished ? "done" : "open"}
                className={styles.number}
                onClick={() => onGo(island.id)}
              >
                <span aria-hidden="true">{index + 1}</span>
                {closed && <Icon name="lock" size={14} className={cx(styles.badge, styles.badgeLock)} />}
                {finished && <Icon name="check" size={14} className={cx(styles.badge, styles.badgeTick)} />}
                <span aria-hidden="true" className={styles.tag}>
                  {island.name}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
