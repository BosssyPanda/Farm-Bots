"use client";

// The route-level error boundary (bug S6, M1 step 8): a render that throws shows this instead of a blank page.
// It must work when the rest of the app is broken, so it imports nothing but markup and one stylesheet (no store,
// no 3D, no animation library) and its way back is a plain link: a full page load of /map. It prints nothing to
// the console: the error object is handed to the framework, which reports it.
import { BossyPhoto, Sky } from "@/components/screens/plain/PlainParts";
import styles from "@/components/screens/plain/plain.module.css";
import { kitFontVariable } from "@/lib/ui/kitFont";

export default function ErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className={`${kitFontVariable} ${styles.page}`}>
      <Sky narrow />
      <main id="main" className={styles.stage}>
        <div className={`${styles.board} ${styles.stageBoard}`}>
          <div className={`${styles.sheet} ${styles.sheetCentre}`}>
            <h1 className={styles.h1}>Something went wrong.</h1>
            <div className={styles.actions}>
              <button type="button" className={`${styles.btn} ${styles.primary} ${styles.big}`} onClick={() => reset()}>
                Try again
              </button>
              {/* A plain link on purpose: a full page load works when the app is broken. */}
              <a href="/map" className={`${styles.btn} ${styles.secondary}`}>
                Back to the map
              </a>
            </div>
          </div>
          <BossyPhoto className={styles.photo} />
        </div>
      </main>
    </div>
  );
}
