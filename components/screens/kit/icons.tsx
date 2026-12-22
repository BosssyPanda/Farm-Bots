/** The sample's inline SVGs (look-samples commit 6362a5d, index.html), copied as React components. */
import type { ReactElement } from "react";
import styles from "./kit.module.css";

interface IconProps {
  readonly size?: number;
  readonly className?: string;
}

const ico = styles.ico;

export function IslandIcon(): ReactElement {
  return (
    <svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
      <rect x="17" y="7" width="3" height="5" fill="#8A5A36" />
      <rect x="14" y="1.5" width="9" height="6.5" fill="#4FA64E" />
      <rect x="14" y="1.5" width="9" height="2" fill="#7CCB78" />
      <rect x="3" y="11" width="22" height="5" fill="#6CC56A" />
      <rect x="3" y="11" width="22" height="2" fill="#93DC8F" />
      <rect x="5" y="16" width="18" height="4" fill="#A87546" />
      <rect x="8" y="20" width="12" height="3" fill="#8A5A36" />
      <rect x="11" y="23" width="6" height="3" fill="#6E4527" />
    </svg>
  );
}

export function TargetIcon({ size = 18 }: IconProps): ReactElement {
  return (
    <svg className={ico} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="#E0653C" strokeWidth="2" />
      <circle cx="12" cy="12" r="4.6" fill="none" stroke="#E0653C" strokeWidth="2" />
      <circle cx="12" cy="12" r="1.7" fill="#E0653C" />
    </svg>
  );
}

export function BulbIcon({ size = 18 }: IconProps): ReactElement {
  return (
    <svg className={ico} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" fill="#FFD27A" stroke="#B8741A" strokeWidth="2" strokeLinejoin="round" />
      <path d="M9.6 19.4h4.8M10.6 22h2.8" fill="none" stroke="#F7EFE2" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function HexIcon(): ReactElement {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
      <path d="M16 2.5l12 6.9v13.2L16 29.5 4 22.6V9.4z" fill="#FFD27A" stroke="#B8741A" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M16 6.8l8.4 4.8" fill="none" stroke="#FFF1CC" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function CoinIcon({ size = 18 }: IconProps): ReactElement {
  return (
    <svg className={ico} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#FFD27A" stroke="#B8741A" strokeWidth="2" />
      <circle cx="12" cy="12" r="5.4" fill="none" stroke="#E2A23A" strokeWidth="2" />
      <path d="M12 9.2v5.6" fill="none" stroke="#B8741A" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function WheatIcon({ size = 18 }: IconProps): ReactElement {
  return (
    <svg className={ico} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M12 22V10" fill="none" stroke="#C98A1B" strokeWidth="2" strokeLinecap="round" />
      <g fill="#FFD27A" stroke="#B8741A" strokeWidth="1.5" strokeLinejoin="round">
        <ellipse cx="12" cy="4.6" rx="2.2" ry="3" />
        <ellipse cx="7.8" cy="9.2" rx="2.2" ry="3.2" transform="rotate(-35 7.8 9.2)" />
        <ellipse cx="16.2" cy="9.2" rx="2.2" ry="3.2" transform="rotate(35 16.2 9.2)" />
        <ellipse cx="8" cy="15" rx="2.2" ry="3.2" transform="rotate(-35 8 15)" />
        <ellipse cx="16" cy="15" rx="2.2" ry="3.2" transform="rotate(35 16 15)" />
      </g>
    </svg>
  );
}

export function SunIcon({ size = 18 }: IconProps): ReactElement {
  return (
    <svg className={ico} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <circle cx="12" cy="12" r="4.6" fill="#FFD27A" stroke="#FFD27A" strokeWidth="2" />
      <path d="M12 2.2v2.2M12 19.6v2.2M2.2 12h2.2M19.6 12h2.2M5.1 5.1l1.6 1.6M17.3 17.3l1.6 1.6M5.1 18.9l1.6-1.6M17.3 6.7l1.6-1.6" fill="none" stroke="#FFD27A" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function SoundIcon({ size = 18 }: IconProps): ReactElement {
  return (
    <svg className={ico} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9.5v5h3.5L12.5 19V5L7.5 9.5H4z" fill="currentColor" />
      <g className={styles["snd-waves"]}>
        <path d="M16 9a4.2 4.2 0 0 1 0 6" />
        <path d="M18.6 6.4a8 8 0 0 1 0 11.2" />
      </g>
      <g className={styles["snd-x"]}>
        <path d="M16 9.5l5 5M21 9.5l-5 5" />
      </g>
    </svg>
  );
}

/** Points right when the card is open (fold it away), left on the folded tab (pull it out). */
export function ChevronIcon({ direction }: { readonly direction: "right" | "left" }): ReactElement {
  return (
    <svg className={ico} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d={direction === "right" ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7"} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PlayIcon(): ReactElement {
  return (
    <svg className={styles["run-play"]} viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M7 5l12 7-12 7z" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

export function StarIcon(): ReactElement {
  return (
    <svg className={ico} viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.2l-5.7 3.1 1.1-6.3-4.6-4.5 6.4-.9z" fill="#FFD27A" stroke="#B8741A" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

/** A small padlock: the mark on the tab of a file the player can read but not change. */
export function LockIcon({ size = 12 }: IconProps): ReactElement {
  return (
    <svg viewBox="0 0 12 12" width={size} height={size} aria-hidden="true" focusable="false">
      <path d="M3.5 5.5V4a2.5 2.5 0 0 1 5 0v1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="2" y="5.5" width="8" height="5.5" fill="currentColor" />
    </svg>
  );
}
