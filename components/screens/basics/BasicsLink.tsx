"use client";
/**
 * The Basics button on the title and the map: the tutorial again from step 1. The press clears the tries (how the
 * tutorial ended before, finished or skipped, stays), then the link opens /basics?step=1.
 */
import type { ReactElement } from "react";
import { PressableLink, type PressableLinkProps } from "@/components/ui/PressableLink";
import { BASICS_LABEL } from "@/lib/ui/basics/size";
import { RESTART_HREF, readBasicsState, restarted, writeBasicsState } from "@/lib/ui/basics/progress";

/** The press on a Basics button: the tries start again (how the tutorial ended before stays). */
export function restartBasics(): void {
  writeBasicsState(restarted(readBasicsState()));
}

export function BasicsLink({ variant = "secondary", size = "lg" }: Pick<PressableLinkProps, "variant" | "size">): ReactElement {
  return (
    <PressableLink href={RESTART_HREF} variant={variant} size={size} onClick={restartBasics}>
      {BASICS_LABEL}
    </PressableLink>
  );
}
