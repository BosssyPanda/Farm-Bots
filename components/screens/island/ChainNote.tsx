"use client";
/** The closed page's words for an island the chain has not opened: what is missing and what the player has. Reads the save. */
import type { ReactElement } from "react";
import { chainNeed } from "@/lib/game/islands";
import { chainSentence } from "@/lib/ui/chainWords";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import styles from "../plain/plain.module.css";
import { ISLAND_COPY } from "./copy";

export function ChainNote({ islandId, previousName }: { readonly islandId: string; readonly previousName: string }): ReactElement {
  const progress = useSaveProgress();
  const need = progress === null ? null : chainNeed(progress.save, progress.registry, islandId);
  return <span className={styles.pill}>{need === null ? ISLAND_COPY.comingSoon : chainSentence(need, previousName)}</span>;
}
