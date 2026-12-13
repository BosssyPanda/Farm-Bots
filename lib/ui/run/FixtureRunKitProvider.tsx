"use client";
/**
 * The dev pages' run kit (brief-ui-w5-kitprep Update 5 item 1): the FIXTURE kit, so /dev pages keep their
 * FIXTURE outcomes and memory save. Its own module, imported only by app/dev/layout.tsx, so the player
 * routes' bundles never load the FIXTURE kit or its replies.
 */
import type { ReactElement, ReactNode } from "react";
import { getFixtureKit } from "./kit";
import { RunKitContext } from "./runKitContext";

export function FixtureRunKitProvider({ children }: { readonly children: ReactNode }): ReactElement {
  return <RunKitContext.Provider value={getFixtureKit}>{children}</RunKitContext.Provider>;
}
