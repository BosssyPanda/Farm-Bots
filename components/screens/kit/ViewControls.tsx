import type { ReactElement } from "react";
import { KIT_COPY } from "./copy";
import styles from "./kit.module.css";

const s = styles;

export interface ViewControlsProps {
  readonly onTour: () => void;
  readonly onReset: () => void;
}

/** Tour and Reset view: the text buttons at the bottom left. */
export function ViewControls({ onTour, onReset }: ViewControlsProps): ReactElement {
  return (
    <div className={s["bl-actions"]} role="group" aria-label={KIT_COPY.viewGroup}>
      <button type="button" className={s["text-btn"]} onClick={onTour} data-kit-part="tour">{KIT_COPY.tour}</button>
      <button type="button" className={s["text-btn"]} aria-keyshortcuts="R" onClick={onReset} data-kit-part="reset">{KIT_COPY.resetView}</button>
    </div>
  );
}

/** The paper help label under the buttons. */
export function HelpLabel(): ReactElement {
  return <p className={s.help} data-kit-part="help">{KIT_COPY.help}</p>;
}
