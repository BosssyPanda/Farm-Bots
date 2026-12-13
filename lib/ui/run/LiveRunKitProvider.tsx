"use client";
/**
 * The player routes' run kit (brief-ui-w5-kitprep Update 5 item 1): the live kit, runs through /api/run and the
 * save in browser storage. app/map/layout.tsx and app/island/layout.tsx wrap their pages in it (not the root
 * layout: /title and /settings read no kit and keep their bundle budget); the dev pages use FixtureRunKitProvider.
 */
import type { ReactElement, ReactNode } from "react";
import { getLiveKit } from "./liveKit";
import { RunKitContext } from "./runKitContext";

export function LiveRunKitProvider({ children }: { readonly children: ReactNode }): ReactElement {
  return <RunKitContext.Provider value={getLiveKit}>{children}</RunKitContext.Provider>;
}
