import type { ReactElement } from "react";
import type { FarmView } from "@/lib/sim/farmModel";
import type { PlotSize } from "@/lib/sim/types";
import styles from "./PlaybackDevTool.module.css";
import { PLAYBACK_DEV_STRINGS as S } from "./strings";

interface FieldGridProps {
  readonly view: FarmView;
  readonly plot: PlotSize;
}

const range = (length: number): number[] => Array.from({ length }, (_, i) => i);

/** The replay's tiles as a table: x across, y down, like the field seen from the default camera. */
export function FieldGrid({ view, plot }: FieldGridProps): ReactElement {
  return (
    <table className={styles.field}>
      <caption className={styles.caption}>{S.field}</caption>
      <thead>
        <tr>
          <td />
          {range(plot.width).map((x) => (
            <th key={x} scope="col">
              {x}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {range(plot.height).map((y) => (
          <tr key={y}>
            <th scope="row">{y}</th>
            {range(plot.width).map((x) => {
              const tile = view.tiles[y * plot.width + x];
              const hasDrone = view.drone.x === x && view.drone.y === y;
              const classes = [styles.tile, tile.crop === "NONE" ? styles.empty : "", hasDrone ? styles.drone : ""];
              return (
                <td key={x} className={classes.join(" ")}>
                  <span className={styles.crop}>{tile.crop}</span>
                  <span className={styles.planted}>{tile.plantedAt}</span>
                  {hasDrone ? <span className={styles.droneMark}>{S.droneHere}</span> : null}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
