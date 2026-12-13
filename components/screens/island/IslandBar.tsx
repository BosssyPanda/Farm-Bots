/**
 * The island view's part of the top bar: back to the map, the island's progress
 * ring, its name (the page's h1) and its goal in Bossy's words. Static: no motion
 * of its own.
 */
import type { ReactElement } from "react";
import { PressableLink } from "@/components/ui/PressableLink";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { conceptsDoneText } from "@/components/screens/copy";
import { ISLAND_COPY, quotedGoal } from "./copy";

export interface IslandBarProps {
  readonly name: string;
  readonly goal: string;
  readonly done: number;
  readonly total: number;
}

export function IslandBar({ name, goal, done, total }: IslandBarProps): ReactElement {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-4">
      <PressableLink href="/map" variant="ghost" size="sm" icon="chevron" iconClassName="rotate-180" aria-label={ISLAND_COPY.backLabel}>
        {ISLAND_COPY.back}
      </PressableLink>
      <ProgressRing done={done} total={total} className="shrink-0" />
      <span className="sr-only">{conceptsDoneText(done, total)}</span>
      <div className="flex min-w-0 flex-col">
        <h1 className="font-display text-display-sm text-ink">{name}</h1>
        <p className="font-ui text-ui-sm text-ink-dim">{quotedGoal(goal)}</p>
      </div>
    </div>
  );
}
