/**
 * The visible FIXTURE label on every screen that the progress and island-list
 * fixtures drive (brief-common rule 7). Static: no motion.
 */
import type { ReactElement } from "react";
import { Badge } from "@/components/ui/Badge";
import { SHELL_COPY } from "./copy";

export function FixtureChip({ className }: { readonly className?: string }): ReactElement {
  return (
    <Badge tone="fixture" icon="warning" caps={false} className={className}>
      {SHELL_COPY.fixtureChip}
    </Badge>
  );
}
