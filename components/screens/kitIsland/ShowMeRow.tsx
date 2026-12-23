import type { ReactElement } from "react";
import { KIT_COPY } from "@/components/screens/kit/copy";
import styles from "@/components/screens/kit/kit.module.css";
import { cx } from "@/lib/ui/cx";

/**
 * A challenge's Show me button and its note, on the clipboard under the code, as a lesson step has them (LessonStepScreen). The live
 * region stays mounted so a screen reader announces the words when the button opens.
 */
export function ShowMeRow({ open, glow = false, onShow }: { readonly open: boolean; readonly glow?: boolean; readonly onShow: () => void }): ReactElement {
  return (
    <>
      <p className={styles["sr-only"]} aria-live="polite" data-kit-part="showMeOpenAnnounce">
        {open ? KIT_COPY.showMeOpenChallenge : ""}
      </p>
      {open && (
        <div className={styles["show-me-challenge"]}>
          <div className={styles["show-me-row"]}>
            <button type="button" className={cx(styles.mini, styles["show-me"])} data-attention={glow ? "true" : undefined} onClick={onShow}>
              <span>{KIT_COPY.showMe}</span>
            </button>
            <p className={styles["step-note"]} aria-hidden="true" data-kit-part="showMeOpenNote">
              {KIT_COPY.showMeOpenChallenge}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
