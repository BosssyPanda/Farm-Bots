/**
 * The island kit page (brief-ui-w5-kitprep item 4): the AppShell's world with no top bar, and the Foreman's
 * kit over it. The kit draws its own HUD, so it reports what it covers of the world itself (worldInsets
 * "screen"). The clipboard holds the island's first objective. A server component; the kit is a client child,
 * given only plain data.
 */
import type { ReactElement } from "react";
import { AppShell } from "@/components/screens/AppShell";
import type { IslandEntry } from "@/components/world/islands/registry";
import type { ShellArrangement } from "@/lib/design/theme.mjs";
import { objectivesFor } from "@/lib/ui/content";
import { kitFontVariable } from "@/lib/ui/kitFont";
import { KitIslandScreen } from "./KitIslandScreen";

export interface KitIslandPageProps {
  readonly island: IslandEntry;
  /** Dev pages only; the kit has no panels, so it changes nothing on screen. */
  readonly arrangement?: ShellArrangement;
}

export function KitIslandPage({ island, arrangement }: KitIslandPageProps): ReactElement {
  const [first] = objectivesFor(island.id);
  if (first === undefined) throw new Error(`island "${island.id}" has no objectives for the kit to hold`);
  return (
    <AppShell world topBar={false} worldInsets="screen" arrangement={arrangement}>
      <div className={kitFontVariable}>
        <KitIslandScreen island={{ id: island.id, name: island.name, order: island.order }} objectiveId={first.id} />
      </div>
    </AppShell>
  );
}
