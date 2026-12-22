/**
 * Every unknown address (also /island/anything): the same frame as the error page, in the plain pages' look.
 * The words are the owner's (2026-12-22): "This island is not on the map." and "Back to the map".
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import Link from "next/link";
import { BossyPhoto, Sky } from "@/components/screens/plain/PlainParts";
import styles from "@/components/screens/plain/plain.module.css";
import { kitFontVariable } from "@/lib/ui/kitFont";

export const metadata: Metadata = { title: "Aetherscript" };

export default function NotFound(): ReactElement {
  return (
    <div className={`${kitFontVariable} ${styles.page}`}>
      <Sky narrow />
      <main id="main" className={styles.stage}>
        <div className={`${styles.board} ${styles.stageBoard}`}>
          <div className={`${styles.sheet} ${styles.sheetCentre}`}>
            <h1 className={styles.h1}>This island is not on the map.</h1>
            <Link href="/map" className={`${styles.btn} ${styles.secondary}`}>
              Back to the map
            </Link>
          </div>
          <BossyPhoto className={styles.photo} />
        </div>
      </main>
    </div>
  );
}
