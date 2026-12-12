/**
 * The visible FIXTURE label on every screen that the progress and island-list
 * fixtures drive (brief-common rule 7), and the line beside it where progress
 * shows: FIXTURE progress lives in the kit's memory store (founder ruling: saves
 * in memory), so it lasts for this tab only. Static: no motion.
 */
import type { ReactElement } from "react";
import { Badge } from "@/components/ui/Badge";
import { cx } from "@/lib/ui/cx";
import { SHELL_COPY } from "./copy";

export function FixtureChip({ className }: { readonly className?: string }): ReactElement {
  return (
    <Badge tone="fixture" icon="warning" caps={false} className={className}>
      {SHELL_COPY.fixtureChip}
    </Badge>
  );
}

export function FixtureTabLine({ className }: { readonly className?: string }): ReactElement {
  return <p className={cx("font-ui text-ui-xs text-ink-dim", className)}>{SHELL_COPY.fixtureTabOnly}</p>;
}
