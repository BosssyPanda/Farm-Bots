"use client";

import { useEffect, useState } from "react";
import type { WorldCache } from "./worldCache";

export type WorldLeaseState<W> =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly world: W }
  | { readonly status: "error"; readonly error: Error };

interface Settled<W> {
  readonly islandId: string;
  readonly state: WorldLeaseState<W>;
}

const LOADING = { status: "loading" } as const;

/**
 * Holds the island's built world while mounted: one lease per mounted user, released on unmount or when the
 * island changes. Under React StrictMode the double mount re-acquires inside the cache's deferred window, so
 * the world is built once and freed once. A result that belongs to an island no longer asked for is never
 * shown: switching islands reads "loading" until the new world is ready.
 */
export function useWorldLease<W>(cache: WorldCache<W>, islandId: string | null): WorldLeaseState<W> {
  const [settled, setSettled] = useState<Settled<W> | null>(null);

  useEffect(() => {
    if (islandId === null) return undefined;
    const lease = cache.acquire(islandId);
    let live = true;
    lease.world.then(
      (world) => {
        if (live) setSettled({ islandId, state: { status: "ready", world } });
      },
      (error: unknown) => {
        if (live) setSettled({ islandId, state: { status: "error", error: error instanceof Error ? error : new Error(String(error)) } });
      },
    );
    return () => {
      live = false;
      lease.release();
    };
  }, [cache, islandId]);

  // A world another lease already holds is ready at once (the map's flights hand an island from one lease to the next without a blank frame).
  const held = islandId === null ? null : cache.peek(islandId);
  if (held !== null) return { status: "ready", world: held };
  return islandId !== null && settled !== null && settled.islandId === islandId ? settled.state : LOADING;
}
