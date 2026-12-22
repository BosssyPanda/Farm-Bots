import { isIslandId } from "@/components/world/islands/registry";
import type { IslandId } from "@/fixtures/engine/first-pass/types";

/** The island the player came from (?island=, sent by the Menu on an island): one of the 9 known island ids, else null (any other value is ignored, never followed). */
export function settingsBackTo(query: Readonly<Record<string, string | string[] | undefined>> | undefined): IslandId | null {
  const value = query?.island;
  return typeof value === "string" && isIslandId(value) ? value : null;
}
