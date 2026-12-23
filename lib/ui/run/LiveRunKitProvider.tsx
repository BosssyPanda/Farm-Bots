"use client";
/**
 * The player routes' run kit (brief-ui-w5-kitprep Update 5 item 1): the live kit, runs through /api/run and the
 * save in browser storage. app/map/layout.tsx and app/island/layout.tsx wrap their pages in it (not the root
 * layout: /title and /settings read no kit and keep their bundle budget); the dev pages use FixtureRunKitProvider.
 */
import { useEffect, type ReactElement, type ReactNode } from "react";
import { loadSlipRules } from "@/lib/client/slipRules";
import { getLiveKit } from "./liveKit";
import { RunKitContext } from "./runKitContext";

export function LiveRunKitProvider({ children }: { readonly children: ReactNode }): ReactElement {
  // The precise reasons for a run that was not right come in a file of their own, fetched once the page stands. Without them the
  // paper says its more general words, so a failed fetch costs a player nothing else.
  useEffect(() => {
    loadSlipRules().catch(() => undefined);
  }, []);
  return <RunKitContext.Provider value={getLiveKit}>{children}</RunKitContext.Provider>;
}
