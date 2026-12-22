"use client";
/**
 * Play on the title: the tutorial for a player who has not finished or skipped it and has no game progress,
 * else the world map (lib/ui/basics/progress.ts playTarget). The server render and hydration say the map; the
 * link settles on the player's own answer once it is in the browser.
 */
import { useSyncExternalStore, type ReactElement, type ReactNode } from "react";
import { PressableLink } from "@/components/ui/PressableLink";
import { MAP_HREF, playTarget } from "@/lib/ui/basics/progress";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

export function PlayLink({ children }: { readonly children: ReactNode }): ReactElement {
  const href = useSyncExternalStore(subscribe, () => playTarget(), () => MAP_HREF);
  return (
    <PressableLink href={href} variant="primary" size="lg">
      {children}
    </PressableLink>
  );
}
