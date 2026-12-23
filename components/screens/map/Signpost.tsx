"use client";
/**
 * The wooden signpost at the map's left edge (owner, 23 Dec 2026, look 1): 1 arrow board for each place beside the islands that the player
 * can go to by now (lib/ui/signpost.ts). A new board slides in and glows until its first press. Without a board there is no post.
 */
import Link from "next/link";
import { useSyncExternalStore, type CSSProperties, type ReactElement } from "react";
import { VISITED_KEY, openPlaces, readVisited, type PlaceId } from "@/lib/ui/signpost";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import styles from "./signpost.module.css";

const TILTS = [-1.8, 1.3, -1, 1.7, -1.4];
const SHIFTS = [0, 10, 2, 12, 4];

const ICONS: Readonly<Record<PlaceId, ReactElement>> = {
  farm: (
    <>
      <rect x="2" y="2" width="22" height="22" rx="3" fill="#5b3a22" />
      <path d="M5 5h7v7H5zM14 14h7v7h-7z" fill="#7bbf4a" />
      <path d="M14 5h7v7h-7zM5 14h7v7H5z" fill="#f2c14e" />
    </>
  ),
  shop: (
    <>
      <path d="M2 19h22v-3H2z" fill="#e0a32e" />
      <path d="M7 16V9q6-4 12 0v7z" fill="#ffd27a" />
      <path d="M7 14h12v2H7z" fill="#d94f35" />
    </>
  ),
  skills: (
    <>
      <path d="M11 14h4v10h-4z" fill="#5b3a22" />
      <path d="M4 4h18v11H4z" fill="#6fae3d" />
      <path d="M8 7h4v4H8zM15 9h4v4h-4z" fill="#ff9fc0" />
    </>
  ),
  album: (
    <>
      <path d="M3 11h20v2.5H3zM3 22h20v2.5H3z" fill="#5b3a22" />
      <path d="M5 5h5v6H5z" fill="#ff8a3c" />
      <path d="M12 3h4v8h-4z" fill="#ffd27a" />
      <path d="M18 6h4v5h-4z" fill="#7bbf4a" />
      <path d="M6 16h5v6H6z" fill="#8fd0e6" />
      <path d="M14 15h7v7h-7z" fill="#2b1d14" />
    </>
  ),
  words: (
    <>
      <rect x="2" y="3" width="22" height="20" rx="3" fill="#faf4e6" />
      <path d="M10 7q-3 0-3 3t-2 3q2 0 2 3t3 3M16 7q3 0 3 3t2 3q-2 0-2 3t-3 3" fill="none" stroke="#2b1d14" strokeWidth="2.2" />
    </>
  ),
};

const SHAPE = "M5 3H164Q168 3 170 6L191 21Q194 24 191 27L170 42Q168 45 164 45H5Q3 45 3 43V5Q3 3 5 3Z";

const listeners = new Set<() => void>();
const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};
const visitedText = (): string | null => {
  try {
    return window.localStorage.getItem(VISITED_KEY);
  } catch {
    return null;
  }
};
function markVisited(id: PlaceId): void {
  try {
    const seen = readVisited(visitedText());
    if (!seen.includes(id)) window.localStorage.setItem(VISITED_KEY, JSON.stringify([...seen, id]));
  } catch {
    // Storage blocked: the board glows again next time.
  }
  for (const listener of listeners) listener();
}

export function Signpost(): ReactElement | null {
  const progress = useSaveProgress();
  const visited = readVisited(useSyncExternalStore(subscribe, visitedText, () => null));
  if (progress === null) return null;
  const places = openPlaces(progress.save);
  if (places.length === 0) return null;
  return (
    <nav className={styles.post} aria-label="Places" style={{ "--boards": places.length } as CSSProperties} data-signpost>
      <svg width="0" height="0" aria-hidden="true" focusable="false" className={styles.defs}>
        <defs>
          <linearGradient id="fb-signpost-wood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9c6840" />
            <stop offset="0.31" stopColor="#95623a" />
            <stop offset="0.32" stopColor="#6b4528" />
            <stop offset="0.35" stopColor="#6b4528" />
            <stop offset="0.36" stopColor="#8d5c36" />
            <stop offset="0.65" stopColor="#8d5c36" />
            <stop offset="0.66" stopColor="#6b4528" />
            <stop offset="0.69" stopColor="#6b4528" />
            <stop offset="0.7" stopColor="#855631" />
            <stop offset="1" stopColor="#7c4f2c" />
          </linearGradient>
        </defs>
      </svg>
      <span className={styles.pole} aria-hidden="true" />
      <span className={styles.cap} aria-hidden="true" />
      <ul className={styles.boards}>
        {places.map((place, index) => {
          const fresh = !visited.includes(place.id);
          return (
            <li key={place.id} className={styles.row} style={{ "--shift": `${SHIFTS[index % SHIFTS.length]}px`, "--tilt": `${TILTS[index % TILTS.length]}deg`, "--at": index } as CSSProperties}>
              <Link href={place.href} className={styles.board} data-new={fresh ? "true" : undefined} data-place={place.id} onClick={() => markVisited(place.id)}>
                <svg viewBox="0 0 196 48" width="196" height="48" aria-hidden="true" focusable="false" className={styles.shape}>
                  {fresh && <path d={SHAPE} className={styles.glow} />}
                  <path d={SHAPE} fill="url(#fb-signpost-wood)" stroke="#2b1d14" strokeWidth="3" strokeLinejoin="round" />
                  <circle cx="12" cy="24" r="2.6" fill="#2b1d14" />
                  <g transform="translate(22 11)">{ICONS[place.id]}</g>
                </svg>
                <span className={styles.name}>{place.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
