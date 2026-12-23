/*
 * What is waiting to be announced by "Bossy flies in" (order fly-in): the things a save holds that the player has not been told
 * about yet. Read from the save alone, so it is the same after a reload, and each thing is announced once (its notice id is
 * written when the sign is closed). Small on purpose: this file is in the island page's first load; the words are in flyInWords.ts.
 */
import { FARM_FIELD_SIZES, LEVELS_PER_TITLE } from "@/content/economy/params";
import type { Save } from "@/lib/save/types";
import { levelOf } from "./level";

export type FlyInKind = "farm" | "crop" | "machine" | "field" | "title";

export interface FlyInItem {
  readonly kind: FlyInKind;
  /** crop id (corn), machine id (row-cart), field size (8x6), title index (2), or "own". */
  readonly id: string;
  /** The save notice that says it was shown (lib/game/notices.ts). */
  readonly notice: string;
}

/** The order on the sign: the farm itself, crops, machines, field sizes, then the title; the first is the large one. */
const ORDER: ReadonlyArray<FlyInKind> = ["farm", "crop", "machine", "field", "title"];

export const FLY_IN_FARM_OBJECTIVE = "first-sprout";

const item = (kind: FlyInKind, id: string): FlyInItem => ({ kind, id, notice: `flyin-${kind}-${id}` });

/** The title (0 to 9) a level belongs to. */
export const titleIndexOf = (level: number): number => Math.floor((Math.max(1, level) - 1) / LEVELS_PER_TITLE);

export function pendingFlyIns(save: Save): FlyInItem[] {
  const seen = new Set(save.notices.shown);
  const found: FlyInItem[] = [];
  if (save.progress.objectives[FLY_IN_FARM_OBJECTIVE]?.status === "passed") found.push(item("farm", "own"));
  for (const id of save.unlocks.ids) {
    const crop = /^crop:([a-z-]+)$/.exec(id);
    if (crop?.[1] !== undefined) found.push(item("crop", crop[1]));
    const machine = /^machine:([a-z-]+)$/.exec(id);
    if (machine?.[1] !== undefined) found.push(item("machine", machine[1]));
  }
  const size = FARM_FIELD_SIZES[save.unlocks.fieldLevel];
  if (save.unlocks.fieldLevel > 0 && size !== undefined) found.push(item("field", `${size.width}x${size.height}`));
  const title = titleIndexOf(levelOf(save.xp.total));
  if (title > 0) found.push(item("title", String(title)));
  return found.filter((entry) => !seen.has(entry.notice)).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
}

/** Click, Enter, Space and Escape close the sign. */
export function isCloseKey(key: string): boolean {
  return key === "Enter" || key === " " || key === "Spacebar" || key === "Escape";
}
