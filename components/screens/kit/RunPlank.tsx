import type { CSSProperties, ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { PlayIcon } from "./icons";
import { KIT_COPY } from "./copy";
import styles from "./kit.module.css";

const s = styles;

export interface RunPlankProps {
  readonly state: "idle" | "running";
  /** Greys the plank out (idle only); a running plank is always disabled. */
  readonly disabled?: boolean;
  /** 0 to 1, drawn on the progress track while running. */
  readonly progress?: number;
  /** The phase tag above the plank while running; null or empty shows nothing. */
  readonly phase?: string | null;
  /** Slides the plank away (the results sheet takes its place). */
  readonly away?: boolean;
  readonly onRun: () => void;
}

/** Run: a painted wooden plank with a green painted arrow. */
export function RunPlank({ state, disabled = false, progress = 0, phase = null, away = false, onRun }: RunPlankProps): ReactElement {
  const running = state === "running";
  const blocked = running || disabled;
  const fill = Math.min(1, Math.max(0, progress));
  return (
    <div className={cx(s["run-dock"], away && s["is-away"])} data-running={running} inert={away}>
      <p className={s["run-phase"]} aria-live="polite" data-kit-part="runPhase">{phase}</p>
      <div className={s["run-slot"]} data-kit-part="run">
        <button type="button" className={s.run} data-state={state} aria-disabled={blocked} onClick={() => !blocked && onRun()}>
          <span className={s["run-content"]}>
            <PlayIcon />
            <span className={s["run-dot"]} aria-hidden="true" />
            <span>{running ? KIT_COPY.running : KIT_COPY.run}</span>
          </span>
          <span className={s["run-track"]} aria-hidden="true">
            <i className={s["run-bar"]} style={{ "--k": fill } as CSSProperties} />
          </span>
        </button>
      </div>
    </div>
  );
}
