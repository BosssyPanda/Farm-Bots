import type { ReactElement } from "react";
import type { WatchEntry } from "@/lib/sim/farmModel";
import type { WatchValue } from "@/lib/sim/types";
import styles from "./PlaybackDevTool.module.css";
import { PLAYBACK_DEV_STRINGS as S } from "./strings";

/** Strings keep their quotes, so the String "5" and the int 5 read differently. */
function formatWatch(value: WatchValue): string {
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}

/** Watched values in first-watched order. */
export function WatchList({ watches }: { readonly watches: ReadonlyArray<WatchEntry> }): ReactElement {
  if (watches.length === 0) return <p className={styles.muted}>{S.noWatches}</p>;
  return (
    <dl className={styles.watches}>
      {watches.map(([name, value]) => (
        <div key={name} className={styles.watch}>
          <dt>{name}</dt>
          <dd>{formatWatch(value)}</dd>
        </div>
      ))}
    </dl>
  );
}
