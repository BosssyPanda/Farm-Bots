/**
 * /island/<id> for a coming-soon island (brief-ui-w3b addendum 1): the island's name, its goal in Bossy's words,
 * "Coming soon" and a link back to the map, on a paper clipboard beside the island's own picture (the plain pages'
 * look, owner's pick 2026-12-22). No concepts, no cockpit and no 3D scene: a still picture of the island. The
 * island's lessons and challenges stay locked with it. Static: no motion.
 */
import Link from "next/link";
import type { ReactElement, ReactNode } from "react";
import type { IslandEntry } from "@/components/world/islands/registry";
import { BossyPhoto } from "../plain/PlainParts";
import { PlainShell } from "../plain/PlainShell";
import styles from "../plain/plain.module.css";
import { ISLAND_COPY, quotedGoal } from "./copy";

const HEADING_ID = "fb-coming-soon";

export function ComingSoonView({ island, note }: { readonly island: IslandEntry; /** The chain's words in place of "Coming soon" (components/screens/island/ChainNote.tsx). */ readonly note?: ReactNode }): ReactElement {
  return (
    <PlainShell island={island.id}>
      <div className={styles.stage}>
        <section aria-labelledby={HEADING_ID} data-island={island.id} className={`${styles.board} ${styles.stageBoard}`}>
          <div className={`${styles.sheet} ${styles.sheetCentre}`}>
            <h1 id={HEADING_ID} className={styles.h1}>
              {island.name}
            </h1>
            <p className={styles.quote}>{quotedGoal(island.goal)}</p>
            {note === undefined ? <span className={styles.pill}>{ISLAND_COPY.comingSoon}</span> : note}
            <Link href="/map" className={`${styles.btn} ${styles.secondary}`}>
              <i className={`${styles.chev} ${styles.chevBack}`} aria-hidden="true" />
              {ISLAND_COPY.backLabel}
            </Link>
          </div>
          <BossyPhoto className={styles.photo} />
        </section>
      </div>
    </PlainShell>
  );
}
