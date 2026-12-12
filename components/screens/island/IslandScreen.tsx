/**
 * The full island screen (brief-ui-w2 step 6; brief-ui-w3b step 5): the island bar and the
 * Concepts column as panels in the AppShell's left slot, over [world]'s stage. No scene of its
 * own. /island/<id> shows it for a playable island and /dev/island/<id> for any island.
 * Progress and concept titles are FIXTURES (lib/ui/progress.ts, lib/ui/concepts.ts), so the
 * column shows the FIXTURE chip.
 */
import type { ReactElement, ReactNode } from "react";
import type { IslandEntry } from "@/components/world/islands/registry";
import type { ShellArrangement } from "@/lib/design/theme.mjs";
import { conceptTitle } from "@/lib/ui/concepts";
import { conceptStatus, islandProgress } from "@/lib/ui/progress";
import { AppShell } from "../AppShell";
import { ConceptsPanel, type ConceptRow } from "./ConceptsPanel";
import { IslandBar } from "./IslandBar";

export interface IslandScreenProps {
  readonly island: IslandEntry;
  /** Extra chips for the top bar, e.g. the dev route's label. */
  readonly barContent?: ReactNode;
  /** Dev route only (?arrangement=). */
  readonly arrangement?: ShellArrangement;
}

export function IslandScreen({ island, barContent, arrangement }: IslandScreenProps): ReactElement {
  const progress = islandProgress(island.id);
  const rows: readonly ConceptRow[] = progress.concepts.map((concept) => ({
    code: concept.code,
    title: conceptTitle(concept.code),
    status: conceptStatus(concept),
  }));
  const panels = (
    <>
      <IslandBar name={island.name} goal={island.goal} done={progress.conceptsDone} total={progress.conceptsTotal} />
      <ConceptsPanel rows={rows} />
    </>
  );
  return <AppShell world barContent={barContent} left={panels} arrangement={arrangement} />;
}
