/**
 * Which run kit the page reads (brief-ui-w5-kitprep Update 5 item 1): the page's provider says, never the
 * address. On a client navigation the new page renders before window.location changes, so a check on the
 * address would hand /map the FIXTURE save for a moment. LiveRunKitProvider wraps the player routes that read
 * the kit (app/map/layout.tsx, app/island/layout.tsx); FixtureRunKitProvider wraps the dev pages
 * (app/dev/layout.tsx); the nearer provider wins.
 *
 * The value is the kit's getter, not the kit: both kits exist only in the browser, so a screen calls it in
 * effects, event handlers and useSyncExternalStore's client reads, never in the server render. There is no
 * default: a screen outside both providers throws MissingRunKitProviderError.
 */
import { createContext, useContext } from "react";
import type { RunKit } from "./runKit";

export type RunKitGetter = () => RunKit;

export const RunKitContext = createContext<RunKitGetter | null>(null);

/** A screen that reads the run kit rendered outside LiveRunKitProvider and FixtureRunKitProvider. */
export class MissingRunKitProviderError extends Error {
  constructor() {
    super("No run kit provider above this screen: wrap a player route in LiveRunKitProvider, or a dev page in FixtureRunKitProvider.");
    this.name = "MissingRunKitProviderError";
  }
}

/** The page's kit getter. Throws MissingRunKitProviderError outside both providers. */
export function useRunKitGetter(): RunKitGetter {
  const getKit = useContext(RunKitContext);
  if (getKit === null) throw new MissingRunKitProviderError();
  return getKit;
}
