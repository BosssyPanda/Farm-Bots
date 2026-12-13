/**
 * The full island screen (brief-ui-w2 step 6; brief-ui-w3b step 5; brief-ui-w3d step 3): the island
 * bar and the Concepts column as panels in the AppShell's left slot, over [world]'s stage. No scene of
 * its own. /island/<id> shows it for a playable island and /dev/island/<id> for any island. The
 * concept list and titles are FIXTURES (lib/ui/concepts.ts) rendered on the server; the count and
 * the statuses come from the save in the browser (IslandPanelsFromSave), the FIXTURE kit's memory
 * store, so the column shows the FIXTURE chip and the top bar the save store's notices.
 */
import type { ReactElement, ReactNode } from "react";
import type { IslandEntry } from "@/components/world/islands/registry";
import type { ShellArrangement } from "@/lib/design/theme.mjs";
import { conceptTitle, islandConceptCodes } from "@/lib/ui/concepts";
import { AppShell } from "../AppShell";
import { SaveNotices } from "../save/SaveNotices";
import { IslandPanelsFromSave, type ConceptFacts } from "./IslandPanelsFromSave";

export interface IslandScreenProps {
  /** The registry entry's id, name and goal: all the screen reads. */
  readonly island: Pick<IslandEntry, "id" | "name" | "goal">;
  /** Extra chips for the top bar, e.g. the dev route's label. */
  readonly barContent?: ReactNode;
  /** Dev route only (?arrangement=). */
  readonly arrangement?: ShellArrangement;
}

export function IslandScreen({ island, barContent, arrangement }: IslandScreenProps): ReactElement {
  const concepts: readonly ConceptFacts[] = islandConceptCodes(island.id).map((code) => ({ code, title: conceptTitle(code) }));
  const bar = (
    <>
      {barContent}
      <SaveNotices />
    </>
  );
  const panels = <IslandPanelsFromSave name={island.name} goal={island.goal} concepts={concepts} />;
  return <AppShell world barContent={bar} left={panels} arrangement={arrangement} />;
}
