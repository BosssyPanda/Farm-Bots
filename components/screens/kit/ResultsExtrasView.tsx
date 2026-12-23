"use client";
/** The results paper's extras (founder pick "On the paper"), in their own chunk: ResultsSheet loads this when a pass brings extras. */
import type { ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { StarIcon } from "./icons";
import { KIT_COPY, xpGain } from "./copy";
import type { ResultsExtras } from "./ResultsSheet";
import styles from "./kit.module.css";

const s = styles;

/** The gold stamp under the green one. */
export function ExtrasTop({ extras }: { readonly extras: ResultsExtras }): ReactElement | null {
  return (
    <>
      {extras.mastered.map((topic) => (
        <p key={topic.title} className={s["gold-stamp"]} data-kit-part="mastered">
          <span className={s["gold-title"]}>{KIT_COPY.masteredStamp(topic.title)}</span>
          <span className={s["gold-xp"]}>{xpGain(topic.xp)}</span>
        </p>
      ))}
    </>
  );
}

/** The best, the stars and the closest bar, after the rows. */
export function ExtrasMiddle({ extras, shown }: { readonly extras: ResultsExtras; readonly shown: boolean }): ReactElement | null {
  return (
    <>
      {extras.best !== null && extras.best.newBest && (
        <div className={cx(s["best-row"], shown && s["is-in"])} data-kit-part="best">
          <p className={s["best-old"]}>
            <span className={s["best-tag"]}>{KIT_COPY.newBest}</span>
            {extras.best.oldBest !== null && <span>{KIT_COPY.oldBest(extras.best.oldBest)}</span>}
          </p>
        </div>
      )}
      {extras.rightRow >= 2 && (
        <p className={s["stars-row"]} data-kit-part="stars">
          <span aria-hidden="true" className={s.stars}>
            {Array.from({ length: Math.min(5, extras.rightRow) }, (_, i) => <StarIcon key={i} />)}
          </span>
          <span>{KIT_COPY.rightInRow(extras.rightRow)}</span>
        </p>
      )}
      {extras.bar !== null && (
        <div className={s["close-bar"]} data-kit-part="closest">
          <div className={s["close-track"]} aria-hidden="true"><i style={{ width: `${Math.round(Math.min(1, Math.max(0, extras.bar.fraction)) * 100)}%` }} /></div>
          <p className={s["close-text"]}>{extras.bar.text}</p>
        </div>
      )}
    </>
  );
}

/** The line under Run again, and the small "Go for gold" button after a clean pass. */
export function ExtrasNote({ extras }: { readonly extras: ResultsExtras }): ReactElement | null {
  return (
    <>
      {extras.gold !== null && (
        <div className={s["gold-go"]} data-kit-part="goForGold">
          <button type="button" className={s["gold-btn"]} aria-disabled={extras.gold.quiet} onClick={() => !extras.gold?.quiet && extras.gold?.onGo()}>{KIT_COPY.goForGold}</button>
          {extras.gold.quiet && <span className={s["again-note"]}>{KIT_COPY.tryTomorrow}</span>}
        </div>
      )}
      {/* A challenge without moves passes with 0 steps, and nobody can take fewer than that. */}
      {extras.best !== null && extras.best.steps > 1 && <p className={s["again-note"]}>{KIT_COPY.fewerThan(extras.best.steps)}</p>}
    </>
  );
}
