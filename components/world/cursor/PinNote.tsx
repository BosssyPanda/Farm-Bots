"use client";

import type { ReactElement } from "react";
import styles from "@/components/world/scene/scene.module.css";
import { WORLD_STRINGS as S } from "@/components/world/worldStrings";

/** One refused pin; `id` makes a repeated refusal restart the note's timer. */
export interface RefusedPin {
  readonly id: number;
}

/** The short note a 4th pin gets (selection.pinTile returned limit-reached). A polite live region. */
export function PinNote({ refused }: { readonly refused: RefusedPin | null }): ReactElement {
  return (
    <p role="status" className={refused === null ? styles.srOnly : styles.pinNote}>
      {refused === null ? null : S.pinLimit}
    </p>
  );
}
