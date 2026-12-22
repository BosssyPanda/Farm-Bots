"use client";
/**
 * An arrow plank at the window edge, half way up: a board cut to a point towards the neighbour, with the neighbour's
 * name on a paper tag under it. One press flies there. The point is drawn as an SVG polygon (a clip-path would cut
 * the ink edge off); the left one is the right one mirrored.
 */
import type { ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import type { MapWay } from "@/lib/stores/mapView";
import styles from "./signs.module.css";

const OUTLINE = "M3 30 L24 3 H101 V57 H24 Z";

export interface ArrowPlankProps {
  readonly way: MapWay;
  readonly name: string;
  readonly label: string;
  readonly onPress: () => void;
}

export function ArrowPlank({ way, name, label, onPress }: ArrowPlankProps): ReactElement {
  const gradient = way === 1 ? "mapPlankNext" : "mapPlankBack";
  return (
    <div className={cx(styles.arrowSlot, way === 1 ? styles.arrowNext : styles.arrowBack)}>
      <button type="button" aria-label={label} className={styles.arrow} onClick={onPress} data-way={way === 1 ? "next" : "back"}>
        <svg viewBox="0 0 104 60" width="104" height="60" aria-hidden="true" focusable="false" className={styles.arrowShape}>
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#95623A" />
              <stop offset="0.32" stopColor="#95623A" />
              <stop offset="0.32" stopColor="#6B4528" />
              <stop offset="0.35" stopColor="#6B4528" />
              <stop offset="0.35" stopColor="#8D5C36" />
              <stop offset="0.66" stopColor="#8D5C36" />
              <stop offset="0.66" stopColor="#6B4528" />
              <stop offset="0.69" stopColor="#6B4528" />
              <stop offset="0.69" stopColor="#855631" />
              <stop offset="1" stopColor="#855631" />
            </linearGradient>
          </defs>
          <path d={OUTLINE} transform="translate(0 4)" fill="#2B1D14" />
          <path d={OUTLINE} fill={`url(#${gradient})`} stroke="#2B1D14" strokeWidth="4" strokeLinejoin="round" />
          <path d="M60 15 L42 30 L60 45" fill="none" stroke="#2B1D14" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 3)" opacity="0.7" />
          <path d="M60 15 L42 30 L60 45" fill="none" stroke="#8FE07A" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className={styles.arrowName} aria-hidden="true">
          {name}
        </span>
      </button>
    </div>
  );
}
