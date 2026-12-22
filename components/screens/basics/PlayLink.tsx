"use client";
/**
 * Play on the title: the tutorial for a player who has not finished or skipped it and has no game progress,
 * else the world map (lib/ui/basics/progress.ts playTarget). The server render and hydration say the map; the
 * link settles on the player's own answer once it is in the browser.
 */
import { useSyncExternalStore, type ReactElement, type ReactNode } from "react";
import { PressableLink } from "@/components/ui/PressableLink";
import { MAP_HREF, playTarget } from "@/lib/ui/basics/progress";
import { PLAY_ENTRY, playHref } from "../kit/playEntry";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/** Where Play goes for this player (the title's wooden Play plank reads it too). */
export function usePlayHref(): string {
  const target = useSyncExternalStore(subscribe, () => playTarget(), () => MAP_HREF);
  // Past the tutorial, Play goes where the title's Play always went (the founder's one setting, playEntry.ts).
  return target === MAP_HREF ? playHref(PLAY_ENTRY) : target;
}

export function PlayLink({ children }: { readonly children: ReactNode }): ReactElement {
  const href = usePlayHref();
  return (
    <PressableLink href={href} variant="primary" size="lg">
      {children}
    </PressableLink>
  );
}
