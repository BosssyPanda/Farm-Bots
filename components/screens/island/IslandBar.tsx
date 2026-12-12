/**
 * The island view's first panel in the AppShell's left slot (brief-ui-w3b step 5; it was the
 * top bar's slot): back to the map, the island's progress ring, its name (the page's h1) and its
 * goal in Bossy's words, on the Concepts column's surface. Static: no motion of its own.
 */
import type { ReactElement } from "react";
import { PressableLink } from "@/components/ui/PressableLink";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { conceptsDoneText } from "@/components/screens/copy";
import { cx } from "@/lib/ui/cx";
import shell from "../shell.module.css";
import { ISLAND_COPY, quotedGoal } from "./copy";

export interface IslandBarProps {
  readonly name: string;
  readonly goal: string;
  /** Concepts done, from the save; null while it is not read or would not load: then no count is claimed. */
  readonly done: number | null;
  readonly total: number;
}

const BAR = "flex min-w-0 items-center gap-4 border-r border-b border-surface-3 bg-surface p-5";

export function IslandBar({ name, goal, done, total }: IslandBarProps): ReactElement {
  return (
    <div data-panel="island-bar" className={cx(shell.panel, BAR)}>
      <PressableLink href="/map" variant="ghost" size="sm" icon="chevron" iconClassName="rotate-180" aria-label={ISLAND_COPY.backLabel}>
        {ISLAND_COPY.back}
      </PressableLink>
      <ProgressRing done={done} total={total} className="shrink-0" />
      {done !== null && <span className="sr-only">{conceptsDoneText(done, total)}</span>}
      <div className="flex min-w-0 flex-col">
        <h1 className="font-display text-display-sm text-ink">{name}</h1>
        <p className="font-ui text-ui-sm text-ink-dim">{quotedGoal(goal)}</p>
      </div>
    </div>
  );
}
