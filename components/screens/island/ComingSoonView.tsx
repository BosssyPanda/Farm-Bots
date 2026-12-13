/**
 * /island/<id> for a coming-soon island (brief-ui-w3b addendum 1): the island's name, its goal in
 * Bossy's words, "Coming soon" and a link back to the map, on the notice card's existing look. No
 * concepts, no cockpit and no island scene: the stage shows the map behind it, and the island's
 * lessons and challenges stay locked with it. The name and goal come from the registry's catalog
 * FIXTURE, so the bar shows the FIXTURE chip. Static: no motion.
 */
import type { ReactElement } from "react";
import { Badge } from "@/components/ui/Badge";
import { PressableLink } from "@/components/ui/PressableLink";
import type { IslandEntry } from "@/components/world/islands/registry";
import { cx } from "@/lib/ui/cx";
import { AppShell } from "../AppShell";
import { FixtureChip } from "../FixtureChip";
import shell from "../shell.module.css";
import { ISLAND_COPY, quotedGoal } from "./copy";

const HEADING_ID = "fb-coming-soon";
/** The narrow-window notice's card (AppShell.tsx), so no new look. */
const CARD = "flex max-w-md flex-col items-center gap-4 rounded-xl bg-surface-2 px-8 py-10 text-center shadow-overlay";

export function ComingSoonView({ island }: { readonly island: IslandEntry }): ReactElement {
  return (
    <AppShell world barContent={<FixtureChip />}>
      <div className="flex flex-1 items-center justify-center p-6">
        <section aria-labelledby={HEADING_ID} data-island={island.id} className={cx(shell.interactive, CARD)}>
          <h1 id={HEADING_ID} className="font-display text-display-md text-ink">
            {island.name}
          </h1>
          <p className="font-ui text-ui-md text-ink-dim">{quotedGoal(island.goal)}</p>
          <Badge caps={false}>{ISLAND_COPY.comingSoon}</Badge>
          <PressableLink href="/map" variant="secondary" icon="chevron" iconClassName="rotate-180">
            {ISLAND_COPY.backLabel}
          </PressableLink>
        </section>
      </div>
    </AppShell>
  );
}
